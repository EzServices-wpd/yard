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
import { checkBoard, compileBoard, unbackedClaims, type CompiledBoard } from "./compile";
import { autoFix } from "./autofix";
import { normalizeBoardPlan, schemaFaults, WORKED_TABLE } from "./normalize";
import { boardPlanJsonSchema, boardPlanSchema, solveBoard, type BoardPlan, type Pose } from "./schema";

/** One plan call plus one repair. */
export const BOARD_REPAIRS = 1;
const BUDGET_USD = 15;
/** One prompt, every model and judge call included. Override with YARD_BOARD_PLAN_BUDGET_MS. */
export const boardBudgetMs = (): number => Number(process.env.YARD_BOARD_PLAN_BUDGET_MS) || 150_000;
/** One model call. Override with YARD_BOARD_PLAN_TIMEOUT_MS; by default a call may use the whole prompt budget. A call still stops when the budget runs out. */
export const boardCallCapMs = (): number => Number(process.env.YARD_BOARD_PLAN_TIMEOUT_MS) || boardBudgetMs();
export const BOARD_BUDGET_MS = boardBudgetMs();
export const BOARD_MODEL_TIMEOUT_MS = boardCallCapMs();
/** A repair always gets at least this long, even when the plan call used most of the budget. */
export const BOARD_REPAIR_MIN_MS = 60_000;
/** Reasoning tokens count against the cap, and a plan with an ops list and joints is long. */
export const BOARD_MAX_TOKENS = 6000;
/** Repair model. YARD_BOARD_PLAN_REPAIR_MODEL; the plan model by default. */
export const boardRepairModel = (): string => process.env.YARD_BOARD_PLAN_REPAIR_MODEL || MODEL;
/**
 * Repair reasoning effort. A repair already has the failure list, so it needs little thought: grok-4.5 at low effort
 * answered in 8 to 16 s where the default took 140 s or timed out. YARD_BOARD_PLAN_REPAIR_EFFORT=default turns it off.
 */
export const boardRepairEffort = (): string | undefined => {
  const value = process.env.YARD_BOARD_PLAN_REPAIR_EFFORT ?? "low";
  return value === "default" || value === "" ? undefined : value;
};
/** Independent first plans asked for at once, inside the same budget. YARD_BOARD_PLAN_PARALLEL, 1 to 3, default 2. */
export const boardPlanParallel = (): number => Number(process.env.YARD_BOARD_PLAN_PARALLEL) || 2;
/** Optional effort for the plan call itself. Unset leaves the model default. */
export const boardPlanEffort = (): string | undefined => process.env.YARD_BOARD_PLAN_EFFORT || undefined;

const SYSTEM = [
  "One JSON board plan. No coordinates. y is up, x is width, z is depth.",
  "Part: id, name, role, along x|y|z, orient flat|on-edge|upright, stock {kind board|sheet|dowel|hardware, species, nominal, actual:{thick,face}, length, price listing or estimate}. Aprons, rails, box sides and walls are on-edge. Legs are upright.",
  "repeat {count, axis, gap} copies a part. Two angled relations compose in the order written, about the foot.",
  "between {part,a,b,axis,measure} sets a rail, stretcher, apron, slat or shelf in the opening between two parts. The solver cuts it to that opening, so give its length only as an approximate hint. Place the hosts (legs, sides, walls) from the overall size. fixed:true needs fixedWhy and is only for a bought part you cannot cut (hardware); leave it off boards and sheet, they are cut to fit. A part's length must run across the opening it spans. measure clear (default) or center says how the hint was measured.",
  "spaced {part,axis,count,gap,start,end,measure} copies along one axis. start is where the row starts. clear gap is the space between faces. center gap is center to center.",
  "Also: on-top-of, flush-with, attached-to-face (sits outside the face), centered, offset {axis,inches}, angled, mitered, taper {from,to}. One contact per pair.",
  "Center a seat, lid or top on the whole group of legs or sides it rests on: join it to each of them, and the solver centers it over that group, not over one leg or side.",
  "Each axis of a part is set by one relation. To move a part, edit the relation that sets that axis (its inches, face or host); never add a second relation on the same axis.",
  "A mitered frame's pieces meet at the corners, each mitered at both ends. A French cleat is two halves, one on the wall and one on the build, joined with a hang joint.",
  "Joints {a,b,kind screw|glue|pocket|dowel|hinge|hang}. features {phrase,partIds}. A claimed cutout, hole, notch, dado or taper is an op on a part. A claimed curve, rounding, arch or scallop is an op {kind shape, profile curve|round|arch|scallop, rise} on each part it shapes. A face wider than one board is sheet goods or edge-glued boards with a glue joint. A wall-hung back or board stands upright: orient on-edge, the cleat on its back face. Wall-hung needs a French cleat, cleat strip, keyhole hanger, wall anchors or lag screws, joined and in the Buy.",
  "Listing catalogId must be that species, else estimate. Worked table:",
  JSON.stringify(WORKED_TABLE),
].join(" ");

export async function boardComplete(messages: { role: "system" | "user"; content: string }[], timeoutMs = boardCallCapMs(), options: { model?: string; effort?: string } = {}): Promise<Completion> {
  try {
    const call = await xaiFetch("chat/completions", {
      model: options.model ?? MODEL,
      messages,
      max_tokens: BOARD_MAX_TOKENS,
      temperature: 0.2,
      ...(options.effort ? { reasoning_effort: options.effort } : {}),
      response_format: { type: "json_schema", json_schema: { name: "BoardPlan", strict: true, schema: boardPlanJsonSchema() } },
    }, "ai", { signal: AbortSignal.timeout(timeoutMs) });
    if (!call.ok) return { ok: false, error: call.error };
    if (!call.res.ok) return { ok: false, error: `model error ${call.res.status}`, status: call.res.status };
    const payload = (await call.res.json()) as { choices?: { message?: { content?: string } }[]; usage?: TokenUsage & { completion_tokens_details?: { reasoning_tokens?: number }; cost_in_usd_ticks?: number } };
    // Reasoning tokens are billed as output but reported beside completion_tokens, so fold them in for the spend cap.
    const reasoning = payload.usage?.completion_tokens_details?.reasoning_tokens ?? 0;
    const usage = payload.usage ? { ...payload.usage, completion_tokens: (payload.usage.completion_tokens ?? 0) + reasoning, reasoning_tokens: reasoning } : undefined;
    return { ok: true, text: payload.choices?.[0]?.message?.content ?? "", usage };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "model error" };
  }
}

export type BoardCall = {
  kind: "plan" | "repair" | "judge";
  ms: number;
  promptTokens?: number;
  completionTokens?: number;
  /** Part of completionTokens that was reasoning. */
  reasoningTokens?: number;
};

export type BoardRun = {
  served: "engine" | "board";
  reason: string;
  project: YardProject;
  buy: BuildPlan;
  summary: string;
  costUsd: number;
  calls: number;
  snapshot: { id: string; name: string; position: Pose["position"]; degrees: number; axis: string; top: Pose["top"] }[] | null;
  /** Milliseconds and tokens for each model or judge call. */
  trace: BoardCall[];
  /** Raw model reply from every attempt, so a failed run can be replayed. */
  attempts: unknown[];
  /** Spans the solver trimmed or re-read to fit an opening. */
  notes?: string[];
  /** Sibling plan calls still running when this run returned; their cost is not in costUsd. */
  inFlight?: number;
  /** Code-made fix passes on the served plan (0 or missing: it passed as the model wrote it). */
  autoFixed?: number;
};

/** A completer may look at which call it is and how long it has. */
export type BoardCompleter = (messages: { role: "system" | "user"; content: string }[], call?: { kind: BoardCall["kind"]; timeoutMs: number }) => Promise<Completion>;

/** What the judge reads: parts, stock, joints, features and step titles, not only the price line. */
export function boardJudgeBrief(plan: BoardPlan, poses: Pose[], compiled: CompiledBoard): string {
  // The cuts each part already has (taper, miter, shaping, rip, cutout), as the cut list says them, so the judge reads what the build is.
  const cutOf = (id: string) => compiled.buy.cutList.find((cut) => (cut.partIds ?? []).includes(id))?.notes ?? "";
  const parts = poses.slice(0, 30).map((pose) => {
    const part = plan.parts.find((item) => item.id === pose.id);
    const stock = part ? [part.stock.species, part.stock.nominal, part.stock.kind, part.orient].filter(Boolean).join(" ") : "";
    const ops = (part?.ops ?? []).map((op) => (op.kind === "shape" ? `shape ${op.profile ?? "curve"}` : op.kind));
    const cut = [cutOf(pose.id), ops.length ? `ops: ${ops.join(", ")}` : ""].filter(Boolean).join(" ");
    return `${pose.name} ${pose.size.width}x${pose.size.height}x${pose.size.depth} ${stock}${cut ? ` · cuts: ${cut}` : ""}`.trim();
  });
  const joints = plan.joints.slice(0, 24).map((joint) => `${joint.a} ${joint.kind} ${joint.b}`);
  const features = plan.features.slice(0, 12).map((feature) => feature.phrase);
  const steps = compiled.buy.instructions.slice(0, 16).map((step) => step.title);
  return [
    compiled.buy.feasibility.summary,
    "Parts:",
    ...parts,
    "Joints:",
    ...joints,
    "Features:",
    ...features,
    "Steps:",
    ...steps,
  ].join("\n").slice(0, 4000);
}

type Judge = (prompt: string, summary: string) => Promise<{ real: boolean; reason: string; usage?: TokenUsage }>;

/**
 * A small build (the engine's reading of the prompt is at most 30 in across and 8 parts): its first plans get half the
 * budget, and if none of them answers in that time the rest goes to one fresh plan at low effort, so a picture frame
 * does not spend the whole budget waiting on long reasoning.
 */
export function isSmallBuild(prompt: string): boolean {
  try {
    const project = generateFromPrompt(prompt);
    const big = Math.max(project.overall.width, project.overall.height, project.overall.depth);
    return big > 0 && big <= 30 && project.panels.length <= 8;
  } catch {
    return false;
  }
}

function engineRun(prompt: string, reason: string, costUsd = 0, calls = 0): BoardRun {
  const project = generateFromPrompt(prompt);
  const buy = buildPlan(project);
  return { served: "engine", reason, project, buy, summary: buy.feasibility?.summary ?? "", costUsd, calls, snapshot: null, trace: [], attempts: [] };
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
 * Ask for a board plan, solve it, and check it. One repair, then the existing engine.
 * The whole prompt, including the judge, stays inside one time budget.
 */
export async function planBoard(prompt: string, opts: { complete?: BoardCompleter; judge?: Judge; budgetUsd?: number; timeoutMs?: number; budgetMs?: number; parallel?: number } = {}): Promise<BoardRun> {
  if (process.env.YARD_BOARD_PLAN !== "1") return engineRun(prompt, "YARD_BOARD_PLAN is off");
  const complete: BoardCompleter = opts.complete ?? ((messages, call) => boardComplete(messages, call?.timeoutMs ?? opts.timeoutMs, call?.kind === "repair" ? { model: boardRepairModel(), effort: boardRepairEffort() } : { effort: boardPlanEffort() }));
  const judge = opts.judge ?? judgeBuild;
  // An injected completer (the tests) answers one plan at a time unless it asks for more.
  const width = Math.max(1, Math.min(3, Math.round(opts.parallel ?? (opts.complete ? 1 : boardPlanParallel()))));
  const cap = opts.budgetUsd ?? BUDGET_USD;
  const budgetMs = opts.budgetMs ?? boardBudgetMs();
  const timeoutMs = opts.timeoutMs ?? (Number(process.env.YARD_BOARD_PLAN_TIMEOUT_MS) || budgetMs);
  const small = isSmallBuild(prompt);
  let fresh = false;
  const started = Date.now();
  let budgetEnd = started + budgetMs;
  const trace: BoardCall[] = [];
  const attempts: unknown[] = [];
  const left = () => budgetEnd - Date.now();
  const ask = async (messages: { role: "system" | "user"; content: string }[], kind: BoardCall["kind"]): Promise<Completion> => {
    // The budget was already stretched to give a repair its minimum slice, so a short call cap does not take it back.
    const capMs = Math.min(kind === "repair" ? Math.max(timeoutMs, BOARD_REPAIR_MIN_MS) : small ? Math.min(timeoutMs, budgetMs / 2) : timeoutMs, Math.max(0, left()));
    if (capMs < 15) return { ok: false, error: "timeout" };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<Completion>((resolve) => {
      timer = setTimeout(() => resolve({ ok: false, error: "timeout" }), capMs);
    });
    const t0 = Date.now();
    try {
      const reply = await Promise.race([
        Promise.resolve(complete(messages, { kind, timeoutMs: capMs })).catch((err: unknown) => ({ ok: false as const, error: err instanceof Error ? err.message : "model error" })),
        timeout,
      ]);
      trace.push({
        kind,
        ms: Date.now() - t0,
        ...(reply.ok ? { promptTokens: reply.usage?.prompt_tokens, completionTokens: reply.usage?.completion_tokens, reasoningTokens: (reply.usage as { reasoning_tokens?: number } | undefined)?.reasoning_tokens } : {}),
      });
      return reply;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  const finish = (reason: string, usage: TokenUsage, calls: number, extra: Partial<BoardRun> = {}): BoardRun => {
    const run = engineRun(prompt, reason, costUsd(usage), calls);
    return { ...run, ...extra, trace, attempts, calls };
  };
  let usage: TokenUsage = {};
  let calls = 0;
  let failures: string[] = [];
  let replied = false;
  let lastPlan = "";
  // Plan calls still running when a sibling plan was served; their cost is not in costUsd.
  let inFlight = 0;
  type Checked = { stage: number; failures: string[]; text: string; solved?: Extract<ReturnType<typeof solveBoard>, { ok: true }>; compiled?: CompiledBoard; autoFixed?: number };
  /** How far a reply got: 0 not JSON, 1 schema, 2 solver, 3 rulebook, 4 passed. */
  const check = (text: string): Checked => {
    const json = parseModelJson(text);
    if (!json) return { stage: 0, failures: ["the reply was not JSON"], text };
    const normalized = normalizeBoardPlan(json);
    const parsed = boardPlanSchema.safeParse(normalized);
    if (!parsed.success) return { stage: 1, failures: schemaFaults(parsed.error.issues, normalized), text };
    // Fixes a failure names exactly are made in code first; the model only sees what is left.
    const fixed = autoFix(parsed.data);
    const out = fixed.steps ? JSON.stringify(fixed.plan) : text;
    if (fixed.stage === 4) return { stage: 4, failures: [], text: out, solved: fixed.solved, compiled: fixed.compiled, autoFixed: fixed.steps };
    return { stage: fixed.stage, failures: fixed.failures, text: out, autoFixed: fixed.steps };
  };
  const further = (a: Checked, b: Checked | null) => !b || a.stage > b.stage || (a.stage === b.stage && a.failures.length < b.failures.length);
  for (let attempt = 0; attempt <= BOARD_REPAIRS; attempt++) {
    if (costUsd(usage) >= cap) return finish("spend cap", usage, calls);
    // The plan came back and failed a check: the repair and the judge after it get at least the minimum slice.
    if (attempt > 0 && replied && left() < BOARD_REPAIR_MIN_MS) budgetEnd = Date.now() + BOARD_REPAIR_MIN_MS;
    if (left() < 15) return finish("timeout", usage, calls);
    // No first plan answered: ask once more from scratch, at the repair's low effort (a small build's fast path).
    fresh = attempt > 0 && !lastPlan && !replied;
    const content = attempt === 0 || fresh
      ? prompt
      : [
        prompt,
        "The last plan failed. Return one corrected JSON plan. Keep what worked and fix each failure below.",
        "Each failure names the relation that placed the part and the value to give it. Edit that relation in place (change its inches, face or host, or drop it). Never add a second relation on an axis another relation already sets.",
        ...failures.slice(0, 8).map((line) => `- ${line}`),
        ...(lastPlan ? ["The plan that failed:", lastPlan.slice(0, 12000)] : []),
      ].join("\n");
    const messages = [
      { role: "system" as const, content: SYSTEM },
      { role: "user" as const, content },
    ];
    // Plans vary a lot from call to call, so the first plan is asked for more than once at the same time.
    const count = attempt === 0 ? width : 1;
    calls += count;
    const running = new Map<number, Promise<{ index: number; reply: Completion }>>();
    for (let index = 0; index < count; index++) running.set(index, ask(messages, attempt === 0 ? "plan" : "repair").then((reply) => ({ index, reply })));
    let passed: Checked | null = null;
    let best: Checked | null = null;
    let error = "";
    replied = false;
    while (running.size && !passed) {
      const { index, reply } = await Promise.race(running.values());
      running.delete(index);
      if (!reply.ok) { error = reply.error; continue; }
      replied = true;
      attempts.push(reply.text);
      usage = addUsage(usage, reply.usage);
      const checked = check(reply.text);
      if (checked.stage === 4) passed = checked;
      else if (further(checked, best)) best = checked;
    }
    inFlight += running.size;
    for (const late of running.values()) void late.then(({ reply }) => { if (reply.ok) attempts.push(reply.text); });
    if (!passed) {
      if (!best) {
        if (attempt === BOARD_REPAIRS || left() < 15) return finish(error || "the plan still failed", usage, calls);
        failures = [error || "no reply"];
        continue;
      }
      failures = best.failures;
      lastPlan = best.stage > 0 ? JSON.stringify(parseModelJson(best.text)) : "";
      continue;
    }
    const { solved, compiled } = passed as Required<Checked>;
    if (left() < 15) return finish("timeout", usage, calls);
    const judgeStarted = Date.now();
    let verdict: { real: boolean; reason: string; usage?: TokenUsage };
    try {
      verdict = await judge(prompt, boardJudgeBrief(solved.plan, solved.poses, compiled));
    } catch (err) {
      verdict = { real: false, reason: err instanceof Error ? err.message : "judge error" };
    }
    trace.push({ kind: "judge", ms: Date.now() - judgeStarted, promptTokens: verdict.usage?.prompt_tokens, completionTokens: verdict.usage?.completion_tokens });
    calls += 1;
    usage = addUsage(usage, verdict.usage);
    if (!verdict.real || /timeout|aborted|abort/i.test(verdict.reason)) {
      return { ...finish(verdict.reason || "the judge declined", usage, calls), ...(inFlight ? { inFlight } : {}) };
    }
    // A sentence that claims something the plan does not have is dropped, not served.
    const unbacked = unbackedClaims(verdict.reason, solved.plan, compiled);
    const reason = unbacked.length ? `${solved.plan.name}: ${compiled.buy.feasibility.summary}. Left out of the summary because the plan has no such part or cut: ${unbacked.join(", ")}` : verdict.reason;
    return {
      served: "board",
      reason,
      project: compiled.project,
      buy: compiled.buy,
      summary: compiled.buy.feasibility.summary,
      costUsd: costUsd(usage),
      calls,
      snapshot: snapshot(solved.poses),
      trace,
      attempts,
      ...((solved.notes?.length || compiled.project.notes.length) ? { notes: [...(solved.notes ?? []), ...compiled.project.notes] } : {}),
      ...(inFlight ? { inFlight } : {}),
      ...(passed.autoFixed ? { autoFixed: passed.autoFixed } : {}),
    };
  }
  return finish(failures.join(" | ") || "the plan still failed", usage, calls);
}
