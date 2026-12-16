/**
 * Board-level planner. Off unless YARD_BOARD_PLAN=1.
 * The live prompt path does not import this module.
 * Compile and check never see the sentence; only this loop does, and only to ask the model.
 */
import { xaiFetch } from "../../ai/xai.server";
import { buildPlan } from "../report";
import { generateFromPrompt } from "../promptMain";
import type { BuildPlan, YardProject } from "../types";
import { parseModelJson } from "../parseJson";
import { addUsage, costUsd, judgeBuild, MODEL, type Completer, type Completion, type TokenUsage } from "../aiSpec/plan";
import { checkBoard, compileBoard } from "./compile";
import { normalizeBoardPlan, schemaFaults, WORKED_TABLE } from "./normalize";
import { boardPlanJsonSchema, boardPlanSchema, solveBoard, type Pose } from "./schema";

export const BOARD_REPAIRS = 2;
const BUDGET_USD = 15;
/** Structured output is slower than a short JSON object. Override with YARD_BOARD_PLAN_TIMEOUT_MS. */
export const BOARD_MODEL_TIMEOUT_MS = Number(process.env.YARD_BOARD_PLAN_TIMEOUT_MS) || 120_000;

const SYSTEM = [
  "You write one JSON board plan. You do not invent coordinates. y is up, x is width, z is depth.",
  "Each part: id, name, role, along (x|y|z, the stock length before tilt), stock {kind: board|sheet|dowel|hardware, species?, nominal?, actual:{thick,face}, length, price:{source:listing,catalogId}|{source:estimate,usd}}.",
  "Optional part.orient is flat, on-edge, or upright. Aprons, rails, box sides and walls stand on-edge so the wide face is vertical. Legs are upright. A flat board lies thin-side up.",
  "Optional part.repeat {count, axis, gap} copies a slat or a leg. Do not list twenty copies. A part may have two angled relations; they compose in the order written, both about the foot.",
  "Relations use kind, not type. between {kind, part, a, b, axis} means part spans the opening from a to b and its length must equal that opening.",
  "spaced {kind, part, axis, count, start, gap} or {start, end} places count copies. Use spaced for even gaps. Do not use between for spacing.",
  "on-top-of {kind, part, host}. flush-with {kind, part, host, face}. attached-to-face {kind, part, host, face}. centered {kind, part, host, axis}. offset {kind, part, host, axis, inches}.",
  "angled {kind, part, axis, degrees}. mitered {kind, part, end:start|end, degrees}. taper {kind, part, from, to}. face is left|right|front|back|top|bottom.",
  "Do not write both on-top-of and flush-with for the same pair. One contact is enough.",
  "Joints: {a, b, kind: screw|glue|pocket|dowel|hinge|hang}. features: {phrase, partIds, buyNames, stepTitles}. An empty feature fails.",
  "A listing catalogId must be that species. Otherwise use price source estimate.",
  "Worked example, a small table with one splayed brace:",
  JSON.stringify(WORKED_TABLE),
].join(" ");

export async function boardComplete(messages: { role: "system" | "user"; content: string }[], timeoutMs = BOARD_MODEL_TIMEOUT_MS): Promise<Completion> {
  try {
    const call = await xaiFetch("chat/completions", {
      model: MODEL,
      messages,
      max_tokens: 8000,
      temperature: 0.2,
      response_format: { type: "json_schema", json_schema: { name: "BoardPlan", strict: true, schema: boardPlanJsonSchema() } },
    }, "ai", { signal: AbortSignal.timeout(timeoutMs) });
    if (!call.ok) return { ok: false, error: call.error };
    if (!call.res.ok) return { ok: false, error: `model error ${call.res.status}`, status: call.res.status };
    const payload = (await call.res.json()) as { choices?: { message?: { content?: string } }[]; usage?: TokenUsage };
    return { ok: true, text: payload.choices?.[0]?.message?.content ?? "", usage: payload.usage };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "model error" };
  }
}

export type BoardRun = {
  served: "engine" | "board";
  reason: string;
  project: YardProject;
  buy: BuildPlan;
  summary: string;
  costUsd: number;
  calls: number;
  snapshot: { id: string; name: string; position: Pose["position"]; degrees: number; axis: string; top: Pose["top"] }[] | null;
};

type Judge = (prompt: string, summary: string) => Promise<{ real: boolean; reason: string; usage?: TokenUsage }>;

function engineRun(prompt: string, reason: string, costUsd = 0, calls = 0): BoardRun {
  const project = generateFromPrompt(prompt);
  const buy = buildPlan(project);
  return { served: "engine", reason, project, buy, summary: buy.feasibility?.summary ?? "", costUsd, calls, snapshot: null };
}

function snapshot(poses: Pose[]): BoardRun["snapshot"] {
  return poses.map((pose) => ({
    id: pose.id,
    name: pose.name,
    position: pose.position,
    degrees: pose.rotation.degrees,
    axis: pose.rotation.axis,
    top: pose.top,
  }));
}

/**
 * Ask for a board plan, solve it, and check it. Two repairs, then the existing engine.
 * A judge timeout is tried once and then the engine is served.
 */
export async function planBoard(prompt: string, opts: { complete?: Completer; judge?: Judge; budgetUsd?: number; timeoutMs?: number } = {}): Promise<BoardRun> {
  if (process.env.YARD_BOARD_PLAN !== "1") return engineRun(prompt, "YARD_BOARD_PLAN is off");
  const complete = opts.complete ?? ((messages) => boardComplete(messages, opts.timeoutMs));
  const judge = opts.judge ?? judgeBuild;
  const cap = opts.budgetUsd ?? BUDGET_USD;
  const timeoutMs = opts.timeoutMs ?? BOARD_MODEL_TIMEOUT_MS;
  const ask = async (messages: { role: "system" | "user"; content: string }[]): Promise<Completion> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<Completion>((resolve) => {
      timer = setTimeout(() => resolve({ ok: false, error: "timeout" }), timeoutMs);
    });
    try {
      return await Promise.race([
        Promise.resolve(complete(messages)).catch((err: unknown) => ({ ok: false as const, error: err instanceof Error ? err.message : "model error" })),
        timeout,
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  let usage: TokenUsage = {};
  let calls = 0;
  let failures: string[] = [];
  for (let attempt = 0; attempt <= BOARD_REPAIRS; attempt++) {
    if (costUsd(usage) >= cap) return engineRun(prompt, "spend cap", costUsd(usage), calls);
    const content = attempt === 0
      ? prompt
      : [prompt, "The last plan failed. Return one corrected JSON plan.", ...failures.slice(0, 10).map((line) => `- ${line}`)].join("\n");
    let reply = await ask([
      { role: "system", content: SYSTEM },
      { role: "user", content },
    ]);
    calls += 1;
    if (!reply.ok) {
      reply = await ask([
        { role: "system", content: SYSTEM },
        { role: "user", content },
      ]);
      calls += 1;
    }
    if (!reply.ok) return engineRun(prompt, reply.error, costUsd(usage), calls);
    usage = addUsage(usage, reply.usage);
    const json = parseModelJson(reply.text);
    if (!json) { failures = ["the reply was not JSON"]; continue; }
    const normalized = normalizeBoardPlan(json);
    const parsed = boardPlanSchema.safeParse(normalized);
    if (!parsed.success) {
      failures = schemaFaults(parsed.error.issues, normalized);
      continue;
    }
    const solved = solveBoard(parsed.data);
    if (!solved.ok) { failures = solved.errors; continue; }
    const compiled = compileBoard(solved.plan, solved.poses);
    failures = checkBoard(solved.plan, solved.poses, compiled);
    if (failures.length) continue;
    let verdict = await judge(prompt, compiled.buy.feasibility.summary);
    calls += 1;
    usage = addUsage(usage, verdict.usage);
    if (/timeout|aborted|abort/i.test(verdict.reason)) {
      verdict = await judge(prompt, compiled.buy.feasibility.summary);
      calls += 1;
      usage = addUsage(usage, verdict.usage);
    }
    if (!verdict.real || /timeout|aborted|abort/i.test(verdict.reason)) {
      return engineRun(prompt, verdict.reason || "the judge declined", costUsd(usage), calls);
    }
    return {
      served: "board",
      reason: verdict.reason,
      project: compiled.project,
      buy: compiled.buy,
      summary: compiled.buy.feasibility.summary,
      costUsd: costUsd(usage),
      calls,
      snapshot: snapshot(solved.poses),
    };
  }
  return engineRun(prompt, failures.join(" | ") || "the plan still failed", costUsd(usage), calls);
}
