/**
 * Experimental planner. An LLM writes a parts spec. The existing engine
 * compiles, checks, prices and writes the steps. Off unless YARD_AI_SPEC=1.
 *
 * The live prompt path does not import this module. A test may pass `complete`
 * so the repair loop runs without a network call.
 */
import { xaiFetch } from "@/lib/ai/xai.server";
import { parseModelJson } from "../parseJson";
import { generateFromPrompt } from "../promptMain";
import { buildPlan } from "../report";
import type { BuildPlan, YardProject } from "../types";
import { checkCompiled, cannotBuild, concreteDefect, confidentlyCovered, hasDefinedStructure, provedClaims, typedFeatureGaps, type SpecCheck } from "./check";
import { compilePartsSpec, customBoxDeclined, overEngineCost, sheetOverbuy, type Compiled } from "./compile";
import { gradeAtLeast, gradeBuild, isExpectedRefusal, type Demands } from "./grade";
import { judgeHints, shapedNoun } from "./moves";
import { typedDemands } from "../../../../scripts/eval-gate-typed";
import { JOINERY, normalizeSpec, STOCKS, TEMPLATES, type PartsSpec } from "./schema";

export const MAX_REPAIRS = 3;
export const MODEL = "grok-4.5";

/** docs.x.ai grok-4.5, short context, December 2026. USD per token. */
export const PRICE = { input: 2 / 1e6, cached: 0.3 / 1e6, output: 6 / 1e6 };

export type TokenUsage = {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number };
};

export type Completion =
  | { ok: true; text: string; usage?: TokenUsage }
  | { ok: false; error: string; status?: number };

export type Completer = (messages: { role: "system" | "user"; content: string }[]) => Promise<Completion>;

export type PlanSuccess = {
  ok: true;
  spec: PartsSpec;
  compiled: Compiled;
  check: SpecCheck;
  repairs: number;
  usage: TokenUsage;
  costUsd: number;
  latencyMs: number;
  calls: number;
};

export type PlanFailure = {
  ok: false;
  error?: string;
  status?: number;
  /** The provider or the missing key stopped the run. No further prompts should be sent. */
  stopped?: boolean;
  declined?: boolean;
  message: string;
  spec: PartsSpec | null;
  repairs: number;
  failures: string[];
  usage: TokenUsage;
  costUsd: number;
  latencyMs: number;
  calls: number;
};

export type PlanResult = PlanSuccess | PlanFailure;

export const PLANNER_SYSTEM = [
  "You turn a furniture request into one JSON object for Yard. You choose a template and counts. You do not invent part lengths. Yard's code places every part.",
  "Templates: " + TEMPLATES.join(", ") + ".",
  "bookcase, cabinet, wall-cabinet, closet, wardrobe, desk, vanity, media and storage are carcasses. table and bench are a top on legs. custom is a box you describe with the same fields, or a 4-leg frame when legs.count is 4 and shelves, dividers, doors and drawers are all 0.",
  "Stock ids: " + STOCKS.join(", ") + ". Joinery: " + JOINERY.join(", ") + ".",
  "Fields: title, template, size {width, height, depth} in inches, stock, joinery, carcass {back, openFront}, shelves (0-12), dividers (0-8), supports (extra uprights under a wide top), drawers {count, banks}, doors (0-6), legs {count: 0 or 4, apron}, hooks (pegs on a wall board), slats (boards instead of a solid back), lid (hinged top), kneeIn (desk only, a number above 8, or omit it), decline, closest, because.",
  "Use 0 or omit a feature you do not want. Do not send false for a count.",
  "Honor the stock the person named: 2x4 is lumber-2x4-8, 1x10 pine is lumber-1x10-8, 1/2 plywood is plywood-1-2-4x8, 3/4 plywood is plywood-3-4-4x8. Outdoors use lumber-2x6-8 or lumber-4x4-8, never interior plywood.",
  "A top or shelf wider than about 36 inches needs supports: 1. A coat rack, peg rail, or key holder is a wall board with hooks. A chest lid sets lid true. Legs under a box set legs.count to 4.",
  "These are real builds, not declines: deck box, outdoor toy box, outdoor cabinet, sandbox with a lid, coffee table with storage, island with casters, 1/2 inch plywood dresser, black walnut bookshelf, queen bed with drawers, a place for my dog to sleep.",
  "A birdhouse, dog house, coop, chicken tractor, or playhouse is a gable-roof box with an entrance. Do not invent extra rooms or a pile of panels. Example for a chicken coop 4 by 6: {\"title\":\"Chicken coop\",\"template\":\"custom\",\"size\":{\"width\":72,\"height\":60,\"depth\":48},\"decline\":false}. Example for a dog house: {\"title\":\"Dog house\",\"template\":\"custom\",\"size\":{\"width\":36,\"height\":32,\"depth\":28},\"decline\":false}.",
  "A cold frame is a low box with a sloped lid and no floor. Stairs are stringers and treads with a rise of about 7 inches. A towel or blanket ladder is two rails and rungs. A stool is a seat, four legs, and stretchers. A pergola or arbor is posts and rafters, not a solid roof. A bed is rails, slats, and a headboard. Cornhole is two boards with a hole. A towel bar hangs on the wall.",
  "A hive body is four walls with no top and no bottom. Example: {\"title\":\"Hive body\",\"template\":\"custom\",\"size\":{\"width\":20,\"height\":10,\"depth\":16},\"decline\":false}. A phone stand is a sloped back and a lip, not a box. Example: {\"title\":\"Phone stand\",\"template\":\"custom\",\"size\":{\"width\":4,\"height\":6,\"depth\":5},\"decline\":false}. A lemonade or counter stand is a counter-height front and a top, not a tall shelf. Example: {\"title\":\"Lemonade stand\",\"template\":\"custom\",\"size\":{\"width\":36,\"height\":36,\"depth\":18},\"decline\":false}.",
  "Decline on the first reply only for a rocket, launcher, ferris wheel, monument, candle holder, or napkin holder. A lidded box, an outdoor box, a castered box, and a box with drawers are fine.",
  "On the first reply only: if the ask needs a fold, a tilt, a window opening, a craft-stick model, or a landmark, set decline true. On a repair, fix the spec. Do not decline.",
  "Reply with one JSON object only. No markdown.",
].join("\n");
const SYSTEM = PLANNER_SYSTEM;

/** The repair turn. It repeats the previous spec and the failures, and it does not ask the model to decline. */
export function repairTurn(prompt: string, previous: string, failures: string[]): string {
  return [
    prompt,
    "The last spec failed these checks. Return one corrected JSON spec that fixes every line.",
    "Do not decline. Do not drop a size, count, or stock the person typed.",
    previous ? `Previous spec:\n${previous}` : "",
    failures.map((line) => `- ${line}`).join("\n"),
  ].filter(Boolean).join("\n");
}

export function addUsage(a: TokenUsage, b: TokenUsage | undefined): TokenUsage {
  if (!b) return a;
  const cached = (a.prompt_tokens_details?.cached_tokens ?? 0) + (b.prompt_tokens_details?.cached_tokens ?? 0);
  return {
    prompt_tokens: (a.prompt_tokens ?? 0) + (b.prompt_tokens ?? 0),
    completion_tokens: (a.completion_tokens ?? 0) + (b.completion_tokens ?? 0),
    prompt_tokens_details: { cached_tokens: cached },
  };
}

export function costUsd(usage: TokenUsage): number {
  const cached = usage.prompt_tokens_details?.cached_tokens ?? 0;
  const input = Math.max(0, (usage.prompt_tokens ?? 0) - cached);
  const output = usage.completion_tokens ?? 0;
  return input * PRICE.input + cached * PRICE.cached + output * PRICE.output;
}

/** The model call is server-side, through xaiFetch. This long and then the engine is served. */
export const MODEL_TIMEOUT_MS = 20_000;

const RETRY_STATUS = new Set([408, 429, 500, 502, 503, 504]);

function timedOut(error: string | undefined): boolean {
  return /timeout|aborted|abort/i.test(error ?? "");
}

async function xaiCompleteOnce(messages: { role: "system" | "user"; content: string }[]): Promise<Completion> {
  const call = await xaiFetch("chat/completions", {
    model: MODEL,
    messages,
    max_tokens: 2500,
    temperature: 0.2,
    reasoning_effort: "low",
    response_format: { type: "json_object" },
  }, "ai", { signal: AbortSignal.timeout(MODEL_TIMEOUT_MS) });
  if (!call.ok) return { ok: false, error: call.error };
  if (!call.res.ok) return { ok: false, error: `xAI API error ${call.res.status}`, status: call.res.status };
  const payload = (await call.res.json()) as { choices?: { message?: { content?: string } }[]; usage?: TokenUsage };
  return { ok: true, text: payload.choices?.[0]?.message?.content ?? "", usage: payload.usage };
}

/** Network failures and thrown fetch errors are tried up to four times. A 401 or a 402 returns at once. */
export async function retryNetwork<T extends { ok: boolean; status?: number }>(
  run: () => Promise<T>,
  wait: (n: number) => Promise<void> = (n) => new Promise((resolve) => setTimeout(resolve, 400 * n)),
): Promise<T> {
  let last = { ok: false } as T;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      last = await run();
    } catch (err) {
      last = { ok: false, error: err instanceof Error ? err.message : String(err) } as unknown as T;
    }
    if (last.ok) return last;
    if (timedOut((last as { error?: string }).error)) return last;
    if (last.status != null && !RETRY_STATUS.has(last.status)) return last;
    if (attempt < 3) await wait(attempt + 1);
  }
  return last;
}

export async function xaiComplete(messages: { role: "system" | "user"; content: string }[]): Promise<Completion> {
  return retryNetwork(() => xaiCompleteOnce(messages));
}

/**
 * One prompt. Up to 3 repairs after the first spec. A decline, or a spec that
 * still fails, returns an honest "can't build" line and no project. The hybrid
 * then serves today's engine.
 */
export async function planWithAi(prompt: string, opts: { complete?: Completer; budgetUsd?: number; spentUsd?: number; timeoutMs?: number; retryTimeout?: boolean } = {}): Promise<PlanResult> {
  const started = Date.now();
  const complete = opts.complete;
  if (!complete && process.env.YARD_AI_SPEC !== "1") {
    return {
      ok: false,
      stopped: true,
      message: "AI spec planner is off. Set YARD_AI_SPEC=1. The live prompt path does not call it.",
      spec: null,
      repairs: 0,
      failures: [],
      usage: {},
      costUsd: 0,
      latencyMs: 0,
      calls: 0,
    };
  }
  const raw = complete ?? xaiComplete;
  const ask: Completer = async (messages) => {
    const ms = opts.timeoutMs ?? MODEL_TIMEOUT_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<Completion>((resolve) => {
      timer = setTimeout(() => resolve({ ok: false, error: "timeout" }), ms);
    });
    try {
      return await Promise.race([raw(messages), timeout]);
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  let usage: TokenUsage = {};
  let failures: string[] = [];
  let spec: PartsSpec | null = null;
  let previous = "";
  let calls = 0;
  const cap = opts.budgetUsd;

  for (let attempt = 0; attempt <= MAX_REPAIRS; attempt++) {
    if (cap != null && (opts.spentUsd ?? 0) + costUsd(usage) >= cap) {
      return {
        ok: false,
        stopped: true,
        message: "Spend guard reached. No further model call was made.",
        spec,
        repairs: Math.max(0, calls - 1),
        failures,
        usage,
        costUsd: costUsd(usage),
        latencyMs: Date.now() - started,
        calls,
      };
    }
    const messages = [
      { role: "system" as const, content: SYSTEM },
      { role: "user" as const, content: failures.length ? repairTurn(prompt, previous, failures) : prompt },
    ];
    let reply = await ask(messages);
    calls += 1;
    if (!reply.ok && opts.retryTimeout && /timeout/i.test(reply.error ?? "")) {
      reply = await ask(messages);
      calls += 1;
    }
    if (!reply.ok) {
      const stopped = reply.status === 401 || reply.status === 402 || /not available/i.test(reply.error);
      return {
        ok: false,
        stopped,
        error: reply.error,
        status: reply.status,
        message: reply.error,
        spec,
        repairs: Math.max(0, calls - 1),
        failures,
        usage,
        costUsd: costUsd(usage),
        latencyMs: Date.now() - started,
        calls,
      };
    }
    usage = addUsage(usage, reply.usage);
    previous = reply.text;
    const parsed = normalizeSpec(parseModelJson(reply.text) ?? reply.text);
    if (!parsed.ok) {
      failures = parsed.errors;
      continue;
    }
    spec = parsed.spec;
    if (!spec.decline && customBoxDeclined(spec, prompt)) {
      spec = { ...spec, decline: true, closest: spec.closest ?? "a box", because: spec.because ?? "That is not a box these moves can build." };
    }
    if (spec.decline && coveringClosest(spec.closest) && !shapedNoun(prompt)) {
      spec = { ...spec, decline: false };
    }
    if (spec.decline) {
      return {
        ok: false,
        declined: true,
        message: cannotBuild(spec, prompt, []),
        spec,
        repairs: Math.max(0, calls - 1),
        failures: [],
        usage,
        costUsd: costUsd(usage),
        latencyMs: Date.now() - started,
        calls,
      };
    }
    const compiled = compilePartsSpec(spec, prompt);
    if (!compiled.ok && compiled.error.startsWith("decline to the engine")) {
      return {
        ok: false,
        declined: true,
        message: compiled.error,
        spec,
        repairs: Math.max(0, calls - 1),
        failures: [compiled.error],
        usage,
        costUsd: costUsd(usage),
        latencyMs: Date.now() - started,
        calls,
      };
    }
    if (!compiled.ok) {
      failures = [compiled.error];
      continue;
    }
    const check = checkCompiled(compiled.spec, compiled, prompt);
    if (check.failures.some((line) => line.startsWith("decline to the engine"))) {
      return {
        ok: false,
        declined: true,
        message: check.failures.find((line) => line.startsWith("decline to the engine")) ?? "decline to the engine",
        spec,
        repairs: Math.max(0, calls - 1),
        failures: check.failures,
        usage,
        costUsd: costUsd(usage),
        latencyMs: Date.now() - started,
        calls,
      };
    }
    if (!check.failures.length && confidentlyCovered(spec, check, prompt, compiled.project)) {
      return {
        ok: true,
        spec,
        compiled,
        check,
        repairs: Math.max(0, calls - 1),
        usage,
        costUsd: costUsd(usage),
        latencyMs: Date.now() - started,
        calls,
      };
    }
    if (!check.failures.length) {
      return {
        ok: false,
        message: cannotBuild(spec, prompt, ["these moves do not cover this request"]),
        spec,
        repairs: Math.max(0, calls - 1),
        failures: ["these moves do not cover this request"],
        usage,
        costUsd: costUsd(usage),
        latencyMs: Date.now() - started,
        calls,
      };
    }
    failures = check.failures;
  }

  return {
    ok: false,
    declined: false,
    message: cannotBuild(spec, prompt, failures),
    spec,
    repairs: MAX_REPAIRS,
    failures,
    usage,
    costUsd: costUsd(usage),
    latencyMs: Date.now() - started,
    calls,
  };
}

export type JudgeVerdict = { real: boolean; reason: string; usage?: TokenUsage };

export const STRICT_JUDGE_SYSTEM = "You are an experienced woodworker. Reply with one JSON object: {\"real\":boolean,\"reason\":string}. Would you build this as the asked object, with these parts, in this stock? real is false only when you can name one part and the concrete defect in that part, in a full sentence. A single word such as Board or Top is not a defect. If you cannot name a concrete defect, real is true.";

export const JUDGE_SYSTEM = [
  "You decide whether a cut list is the object the person asked for. Reply with one JSON object: {\"real\":boolean,\"reason\":string}.",
  "A simple honest version of the object counts. It does not have to include every variant.",
  "real is true when the parts are that object and every typed feature is present: casters or rolling, a pair or a set of N, drawer and door counts, the wood species, a vise, a corner, an open top.",
  "A hive body is four walls with the top and the bottom open, not a stack of frames. A cold frame has no floor and a sloped lid. A banquette has a back.",
  "Ignore joinery you cannot see in the cut list. Dovetails are not a reason to reject.",
  "Requirements listed under Proved are already satisfied. Do not reject because one of them is missing. Holes, cutouts, and hardware in the summary count.",
  "real is false when the plan is a closed box standing in for a shaped object (a rocket, launcher, candle holder, napkin holder, or ferris wheel). A slab of 2x4s is not a bunk bed. A solid roof is not a pergola.",
  "When real is false, name the part and the defect in a full sentence. A one-word reason is not a rejection.",
].join(" ");
const JUDGE = JUDGE_SYSTEM;

/** A decline whose closest pick is a box, a lid, casters, or a peg rail is still a build. The guard and the judge decide. */
export function coveringClosest(closest: string | undefined): boolean {
  if (!closest) return false;
  return /\b(?:box(?:es)?|bins?|crates?|chests?|cabinets?|dressers?|shel(?:f|ves)|planters?|carts?|islands?|tables?|benches|beds?|lids?|casters?|pegs?|rails?|hooks?|racks?|holders?|vises?|workbench|storage)\b/i.test(closest);
}

/** Typed features the judge must treat as present or absent, not optional flavor. */
export function judgeMustHaves(prompt: string): string {
  const demands = typedDemands(prompt);
  const bits = [
    ...demands.features.map((row) => row.value),
    ...demands.material.map((row) => row.value),
    ...demands.counts.map((row) => `${row.n} ${row.thing}`),
  ];
  const named = [
    /\bdovetails?\b/i.test(prompt) ? "dovetails" : "",
    /\bdrawers?\b/i.test(prompt) ? "drawers" : "",
    /play\s*kitchen/i.test(prompt) ? "a cooktop, a sink, and knobs" : "",
    /\bwith a lid\b|\blidded\b|\bhinged lid\b/i.test(prompt) ? "a lid" : "",
    /\bon casters\b|\bcasters?\b/i.test(prompt) ? "casters" : "",
  ].filter(Boolean);
  const must = [...bits, ...named];
  return must.length ? `Must have, and reject the build if any is missing: ${must.join(", ")}.` : "";
}

export function judgeSummary(project: YardProject, plan: BuildPlan, prompt = ""): string {
  const count = (re: RegExp) => project.panels.filter((panel) => re.test(panel.name)).length;
  const counts = [
    `roofs ${count(/\broof\b/i)}`,
    `walls ${count(/\bwall\b/i)}`,
    `lids ${count(/\blid\b/i)}`,
    `openings ${count(/\b(?:jamb|header|door)\b/i)}`,
    `shelves ${count(/\bshelf\b/i)}`,
    `dividers ${count(/\bdivider\b/i)}`,
  ].join(", ");
  const round = (n: number) => Math.round(n * 10) / 10;
  const parts = project.panels.map((panel) => {
    const holes = (panel.polygon?.holes ?? []).map((hole) => `${round(hole.r * 2)}in hole`);
    const drilled = panel.cutNote && /drill|hole|cutout/i.test(panel.cutNote) ? [panel.cutNote] : [];
    const marks = [...holes, ...drilled];
    return `${panel.name} @ ${round(panel.position.x)},${round(panel.position.y)},${round(panel.position.z)} ${round(panel.size.width)}x${round(panel.size.height)}x${round(panel.size.depth)}${marks.length ? ` (${marks.join("; ")})` : ""}`;
  }).join("\n");
  const frontTop = Math.max(0, ...project.panels.filter((panel) => /\bfront\b/i.test(panel.name)).map((panel) => panel.position.y + panel.size.height));
  const backTop = Math.max(0, ...project.panels.filter((panel) => /\bback\b/i.test(panel.name)).map((panel) => panel.position.y + panel.size.height));
  const slope = frontTop > 0 && backTop > 0 ? `Front top ${round(frontTop)} in. Back top ${round(backTop)} in.` : "";
  const hardware = plan.bom.filter((line) => /hinge|screw|caster|bolt|hook|peg|stay|latch|nail/i.test(line.name)).map((line) => `${line.quantity} ${line.name}`).join("; ");
  const proved = prompt ? provedClaims(prompt, project) : [];
  const buy = plan.bom.slice(0, 12).map((line) => `${line.quantity} ${line.name}`).join("; ");
  return [`Name: ${project.name}`, `Counts: ${counts}`, slope, proved.length ? `Proved: ${proved.join("; ")}.` : "", hardware ? `Hardware: ${hardware}` : "", `Parts:\n${parts}`, `Buy: ${buy}`].filter(Boolean).join("\n");
}

export async function strictJudgeBuild(prompt: string, summary: string): Promise<JudgeVerdict> {
  const reply = await xaiComplete([
    { role: "system", content: STRICT_JUDGE_SYSTEM },
    { role: "user", content: [prompt, judgeMustHaves(prompt), summary].filter(Boolean).join("\n") },
  ]);
  if (!reply.ok) return { real: false, reason: reply.error };
  const parsed = parseModelJson(reply.text) as { real?: boolean; reason?: string } | null;
  return { real: parsed?.real === true, reason: typeof parsed?.reason === "string" ? parsed.reason : "", usage: reply.usage };
}

export async function judgeBuild(prompt: string, summary: string): Promise<JudgeVerdict> {
  const reply = await xaiComplete([
    { role: "system", content: JUDGE },
    { role: "user", content: [prompt, judgeHints(prompt), judgeMustHaves(prompt), summary].filter(Boolean).join("\n") },
  ]);
  if (!reply.ok) return { real: false, reason: reply.error };
  const parsed = parseModelJson(reply.text) as { real?: boolean; reason?: string } | null;
  return { real: parsed?.real === true, reason: typeof parsed?.reason === "string" ? parsed.reason : "", usage: reply.usage };
}

export type HybridResult = {
  served: "engine" | "spec";
  reason: string;
  project: YardProject;
  plan: BuildPlan;
  ai: PlanResult | null;
  judge: JudgeVerdict | null;
  grades: { engine: string; spec: string | null };
};

/**
 * Serve the spec only when it passes and the request is covered.
 * When the engine already passes the gate, serve that build and do not call the model.
 * A decline, a failed repair, or an uncovered ask falls back to today's engine.
 */
export async function planHybrid(prompt: string, opts: {
  complete?: Completer;
  enginePasses?: boolean;
  budgetUsd?: number;
  spentUsd?: number;
  judge?: (prompt: string, summary: string) => Promise<JudgeVerdict>;
  strictJudge?: (prompt: string, summary: string) => Promise<JudgeVerdict>;
  timeoutMs?: number;
  /** The gate retries one timeout. Production serves the engine on the first timeout. */
  retryTimeout?: boolean;
  /** Corpus demands from the eval gate. When set, the serve guard grades with these, not a fresh typed-word read. */
  demands?: Demands;
  demandsFrom?: string;
} = {}): Promise<HybridResult> {
  const project = generateFromPrompt(prompt);
  const plan = buildPlan(project);
  const empty = { judge: null, grades: { engine: "pass", spec: null } };
  if (isExpectedRefusal(prompt)) {
    return { served: "engine", reason: "expected refusal", project, plan, ai: null, ...empty };
  }
  if (opts.enginePasses) {
    return { served: "engine", reason: "the engine already passes the gate", project, plan, ai: null, ...empty };
  }
  let ai: PlanResult;
  try {
    ai = await planWithAi(prompt, opts);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { served: "engine", reason: `model error: ${message.slice(0, 120)}`, project, plan, ai: null, ...empty };
  }
  if (!ai.ok) {
    const reason = ai.declined
      ? `model decline: ${ai.message}`
      : ai.stopped
        ? "the model call stopped"
        : `check failed: ${ai.failures.filter(Boolean).join(" | ") || ai.message}`;
    return { served: "engine", reason, project, plan, ai, ...empty };
  }
  const builtSpec = ai.compiled.spec;
  const gaps = typedFeatureGaps(builtSpec, prompt, ai.compiled.project);
  if (gaps.length || !confidentlyCovered(builtSpec, ai.check, prompt, ai.compiled.project)) {
    return { served: "engine", reason: `check failed: ${gaps[0] ?? "the spec is not a confident cover"}`, project, plan, ai, ...empty };
  }
  let engineGrade = "fail";
  let specGrade = "fail";
  try {
    engineGrade = gradeBuild(prompt, project, plan, opts.demands, opts.demandsFrom).grade;
    specGrade = gradeBuild(prompt, ai.compiled.project, ai.compiled.plan, opts.demands, opts.demandsFrom).grade;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { served: "engine", reason: `the grader threw: ${message.slice(0, 120)}`, project, plan, ai, judge: null, grades: { engine: engineGrade, spec: specGrade } };
  }
  const grades = { engine: engineGrade, spec: specGrade };
  if (specGrade === "fail") {
    return { served: "engine", reason: "decline to the engine: the spec graded fail", project, plan, ai, judge: null, grades };
  }
  if (overEngineCost(ai.compiled.plan.totals.estCostUsd, plan.totals.estCostUsd, prompt, engineGrade === "pass")) {
    return { served: "engine", reason: "decline to the engine: the spec costs more than twice the engine", project, plan, ai, judge: null, grades };
  }
  if (engineGrade !== "pass") {
    const waste = sheetOverbuy(ai.compiled.plan);
    if (waste) return { served: "engine", reason: `decline to the engine: ${waste}`, project, plan, ai, judge: null, grades };
  }
  if (!gradeAtLeast(specGrade as "pass" | "partial" | "fail", engineGrade as "pass" | "partial" | "fail")) {
    return { served: "engine", reason: `spec grade ${specGrade} is below the engine's ${engineGrade}`, project, plan, ai, judge: null, grades };
  }
  const summary = judgeSummary(ai.compiled.project, ai.compiled.plan, prompt);
  let verdict: JudgeVerdict;
  try {
    verdict = await (opts.judge ?? judgeBuild)(prompt, summary);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { served: "engine", reason: message.slice(0, 200) || "the judge failed", project, plan, ai, judge: null, grades };
  }
  if (verdict.usage) ai.usage = { ...ai.usage, ...verdict.usage, prompt_tokens: (ai.usage.prompt_tokens ?? 0) + (verdict.usage.prompt_tokens ?? 0), completion_tokens: (ai.usage.completion_tokens ?? 0) + (verdict.usage.completion_tokens ?? 0) };
  if (verdict.usage) ai.costUsd += (verdict.usage.prompt_tokens ?? 0) * PRICE.input + (verdict.usage.completion_tokens ?? 0) * PRICE.output;
  if (!verdict.real || /\b(?:timeout|timed out|aborted|abort)\b/i.test(verdict.reason)) {
    return { served: "engine", reason: verdict.reason || "the judge rejected the build", project, plan, ai, judge: verdict, grades };
  }
  if (!hasDefinedStructure(prompt)) {
    let strict: JudgeVerdict;
    try {
      strict = await (opts.strictJudge ?? strictJudgeBuild)(prompt, summary);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { served: "engine", reason: message.slice(0, 200) || "the judge failed", project, plan, ai, judge: verdict, grades };
    }
    if (strict.usage) ai.usage = { ...ai.usage, prompt_tokens: (ai.usage.prompt_tokens ?? 0) + (strict.usage.prompt_tokens ?? 0), completion_tokens: (ai.usage.completion_tokens ?? 0) + (strict.usage.completion_tokens ?? 0) };
    if (strict.usage) ai.costUsd += (strict.usage.prompt_tokens ?? 0) * PRICE.input + (strict.usage.completion_tokens ?? 0) * PRICE.output;
    if ((!strict.real && concreteDefect(strict.reason)) || /\b(?:timeout|timed out|aborted|abort)\b/i.test(strict.reason)) {
      return { served: "engine", reason: strict.reason || "the judge rejected the build", project, plan, ai, judge: verdict, grades };
    }
  }
  return { served: "spec", reason: "the spec graded at least as high and the judge accepted it", project: ai.compiled.project, plan: ai.compiled.plan, ai, judge: verdict, grades };
}
