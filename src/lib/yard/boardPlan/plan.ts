/**
 * Board-level planner. Off unless YARD_BOARD_PLAN=1.
 * The live prompt path does not import this module.
 * Compile and check never see the sentence; only this loop does, and only to ask the model.
 */
import { buildPlan } from "../report";
import { generateFromPrompt } from "../promptMain";
import type { BuildPlan, YardProject } from "../types";
import { parseModelJson } from "../parseJson";
import { addUsage, costUsd, judgeBuild, xaiComplete, type Completer, type TokenUsage } from "../aiSpec/plan";
import { checkBoard, compileBoard } from "./compile";
import { boardPlanSchema, solveBoard, type Pose } from "./schema";

export const BOARD_REPAIRS = 2;
const BUDGET_USD = 15;

const SYSTEM = [
  "You write one JSON board plan for a woodworking build. You do not place coordinates. A solver places every part from the relations.",
  "Parts each have id, name, role, along (x, y, or z: the stock length before any tilt), and stock.",
  "stock: kind board|sheet|dowel|hardware, optional species, optional nominal such as 2x4, actual {thick, face} in inches, length in inches,",
  "and price either {source:listing, catalogId} for a real catalog row of that species or {source:estimate, usd} with no species painted onto a different row.",
  "Relations: between, on-top-of, flush-with, attached-to-face, centered, offset, angled {axis, degrees}, mitered {end, degrees}, taper {from, to}.",
  "Joints, each naming two part ids: screw, glue, pocket, dowel, hinge, hang.",
  "features lists every phrase the person asked for. Each feature names partIds, buyNames, or stepTitles that carry it. An empty feature is a failure.",
  "Splayed legs, rockers, sloped roofs, miters, A-frames, and tapers are angled, mitered, or taper relations. Do not invent a template name.",
  "Reply with one JSON object only. No markdown.",
].join(" ");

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
export async function planBoard(prompt: string, opts: { complete?: Completer; judge?: Judge; budgetUsd?: number } = {}): Promise<BoardRun> {
  if (process.env.YARD_BOARD_PLAN !== "1") return engineRun(prompt, "YARD_BOARD_PLAN is off");
  const complete = opts.complete ?? xaiComplete;
  const judge = opts.judge ?? judgeBuild;
  const cap = opts.budgetUsd ?? BUDGET_USD;
  let usage: TokenUsage = {};
  let calls = 0;
  let previous = "";
  let failures: string[] = [];
  for (let attempt = 0; attempt <= BOARD_REPAIRS; attempt++) {
    if (costUsd(usage) >= cap) return engineRun(prompt, "spend cap", costUsd(usage), calls);
    const content = attempt === 0
      ? prompt
      : [prompt, "The last plan failed. Return one corrected JSON plan.", previous, failures.map((line) => `- ${line}`).join("\n")].filter(Boolean).join("\n");
    const reply = await complete([
      { role: "system", content: SYSTEM },
      { role: "user", content },
    ]);
    calls += 1;
    if (!reply.ok) return engineRun(prompt, reply.error, costUsd(usage), calls);
    usage = addUsage(usage, reply.usage);
    previous = reply.text;
    const json = parseModelJson(reply.text);
    if (!json) { failures = ["the reply was not JSON"]; continue; }
    const parsed = boardPlanSchema.safeParse(json);
    if (!parsed.success) {
      failures = parsed.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`);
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
