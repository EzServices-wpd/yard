/**
 * Experimental planner. An LLM writes a parts spec. The existing engine
 * compiles, checks, prices and writes the steps. Off unless YARD_AI_SPEC=1.
 *
 * The live prompt path does not import this module. A test may pass `complete`
 * so the repair loop runs without a network call.
 */
import { xaiFetch } from "@/lib/ai/xai.server";
import { parseModelJson } from "../parseJson";
import { checkCompiled, cannotBuild, type SpecCheck } from "./check";
import { compilePartsSpec, type Compiled } from "./compile";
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

const SYSTEM = [
  "You turn a furniture request into one JSON object for Yard. You choose a template and counts. You do not invent part lengths. Yard's code places every part.",
  "Templates: " + TEMPLATES.join(", ") + ".",
  "bookcase, cabinet, wall-cabinet, closet, wardrobe, desk, vanity, media and storage are carcasses. table and bench are a top on legs. custom is a box you describe with the same fields, or a 4-leg frame when legs.count is 4 and shelves, dividers, doors and drawers are all 0.",
  "Stock ids: " + STOCKS.join(", ") + ". Joinery: " + JOINERY.join(", ") + ".",
  "Fields: title, template, size {width, height, depth} in inches, stock, joinery, carcass {back, openFront}, shelves (0-12), dividers (0-8), drawers {count, banks}, doors (0-6), legs {count: 0 or 4, apron}, kneeIn (desk only), decline, closest, because.",
  "Honor numbers the person typed: width, depth, height, shelf count, drawer count, door count, and stock (3/4 plywood is plywood-3-4-4x8, 2x4 is lumber-2x4-8). When they type no size, use a typical real size.",
  "If the ask needs a mechanism or a shape these moves cannot make (folding, murphy, a window rough opening, a craft-stick model, a landmark, a machine, a tilting top), set decline true, closest to the nearest box table or frame, and because to one sentence. Do not return a box that pretends to be that thing.",
  "Reply with one JSON object only. No markdown.",
].join("\n");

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

export async function xaiComplete(messages: { role: "system" | "user"; content: string }[]): Promise<Completion> {
  const call = await xaiFetch("chat/completions", {
    model: MODEL,
    messages,
    max_tokens: 2500,
    temperature: 0.2,
    reasoning_effort: "low",
    response_format: { type: "json_object" },
  });
  if (!call.ok) return { ok: false, error: call.error };
  if (!call.res.ok) return { ok: false, error: `xAI API error ${call.res.status}`, status: call.res.status };
  const payload = (await call.res.json()) as { choices?: { message?: { content?: string } }[]; usage?: TokenUsage };
  return { ok: true, text: payload.choices?.[0]?.message?.content ?? "", usage: payload.usage };
}

function userTurn(prompt: string, failures: string[]): string {
  if (!failures.length) return prompt;
  return `${prompt}\nThe last spec failed these checks. Return a corrected JSON spec. If the moves cannot satisfy them, set decline to true and name the closest template.\n${failures.map((f) => `- ${f}`).join("\n")}`;
}

/**
 * One prompt. Up to 3 repairs after the first spec. A decline, or a spec that
 * still fails, returns an honest "can't build" line and no project.
 */
export async function planWithAi(prompt: string, opts: { complete?: Completer } = {}): Promise<PlanResult> {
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
  const ask = complete ?? xaiComplete;
  let usage: TokenUsage = {};
  let failures: string[] = [];
  let spec: PartsSpec | null = null;
  let calls = 0;

  for (let attempt = 0; attempt <= MAX_REPAIRS; attempt++) {
    const messages = [
      { role: "system" as const, content: SYSTEM },
      { role: "user" as const, content: userTurn(prompt, failures) },
    ];
    const reply = await ask(messages);
    calls += 1;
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
    const parsed = normalizeSpec(parseModelJson(reply.text) ?? reply.text);
    if (!parsed.ok) {
      failures = parsed.errors;
      continue;
    }
    spec = parsed.spec;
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
    if (!compiled.ok) {
      failures = [compiled.error];
      continue;
    }
    const check = checkCompiled(spec, compiled, prompt);
    if (!check.failures.length) {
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
    failures = check.failures;
  }

  return {
    ok: false,
    declined: true,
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
