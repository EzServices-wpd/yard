/**
 * Bakeoff for the parts-spec planner. Default path is not involved.
 *
 * With the xAI key set and YARD_AI_SPEC=1, each prompt goes through planWithAi.
 * With no key, or a 401/402 from xAI, this stops the model loop, writes the
 * old engine's results, and writes experiments/ai-spec/mock-dry-run.json from
 * recorded specs. That file is labeled MOCK. It is not a model result.
 *
 *   npx tsx scripts/ai-spec-bakeoff.ts
 *   npx tsx scripts/ai-spec-bakeoff.ts --hybrid
 *
 * --hybrid serves the spec only when it passes. A decline, a failed check, or a
 * prompt the gate already passes is served by generateFromPrompt.
 * The run stops once model spend reaches $9.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hasXaiKey } from "../src/lib/ai/xai.server.ts";
import { checkCompiled, confidentlyCovered } from "../src/lib/yard/aiSpec/check.ts";
import { compilePartsSpec } from "../src/lib/yard/aiSpec/compile.ts";
import { planHybrid, planWithAi, PRICE } from "../src/lib/yard/aiSpec/plan.ts";
import type { PartsSpec } from "../src/lib/yard/aiSpec/schema.ts";
import type { BuildPlan } from "../src/lib/yard/types.ts";
import { normalizeSpec } from "../src/lib/yard/aiSpec/schema.ts";
import { detectHouseFamily } from "../src/lib/yard/family.ts";
import { generateFromPrompt } from "../src/lib/yard/promptMain.ts";
import type { YardProject } from "../src/lib/yard/types.ts";
import { offline } from "./eval-lib.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "experiments/ai-spec");

type GateRow = {
  prompt: string;
  grade?: string;
  classes?: string[];
  header?: string;
  honor?: { items?: { demand: string; ok: boolean }[] };
  invariants?: { id: string; msg: string; scored?: boolean }[];
};

type OldRow = {
  family: string;
  program: string | null;
  kind: string;
  name: string;
  grade: string;
  reason: string;
  refused: string | null;
  standIn: boolean;
  pieces: number;
  overall: YardProject["overall"];
};

const prompts = JSON.parse(readFileSync(join(outDir, "prompts.json"), "utf8")) as {
  fail: { id: string; source: string; prompt: string }[];
  holdout: string[];
};
const canaries = JSON.parse(readFileSync(join(root, "evals/corpus/canaries.json"), "utf8")) as {
  canaries: { id: string; prompt: string }[];
};
const gate = JSON.parse(readFileSync(join(root, "evals/gate.json"), "utf8")) as { prompts: GateRow[] };
const gateByPrompt = new Map(gate.prompts.map((row) => [row.prompt, row]));

function gateReason(row: GateRow | undefined): string | null {
  if (!row) return null;
  const honor = (row.honor?.items ?? []).filter((item) => !item.ok).map((item) => item.demand);
  const inv = (row.invariants ?? []).filter((item) => item.scored).map((item) => `${item.id}: ${item.msg}`);
  const text = [...honor, ...inv].join("; ");
  return text || (row.classes ?? []).join(", ") || row.grade || null;
}

function oldEngine(prompt: string, mode: "gate" | "canary" = "gate"): OldRow {
  const project = offline(() => generateFromPrompt(prompt));
  const house = detectHouseFamily(prompt);
  const row = gateByPrompt.get(prompt);
  const notes = (project.notes ?? []).join("\n");
  const standInNote = /simple (?:panel|wall-hung shelf)/i.test(notes);
  const genericBox = /^storage unit\b/i.test(project.name) && !/\bstorage unit\b/i.test(prompt);
  const tiltDropped = /\btilt/i.test(prompt) && !/tilt/i.test(`${project.name}\n${notes}`);
  const builtPieces = project.panels.length + (project.instances?.length ?? 0);
  const liveFail = !!project.refused || !!project.standIn || !!project.unmatched || builtPieces < 3 || standInNote || genericBox || tiltDropped;
  const grade = mode === "canary"
    ? (liveFail ? "canary-fail" : "canary-pass")
    : (row?.grade ?? (liveFail ? "fail" : "pass"));
  const reason = (mode === "canary" ? null : gateReason(row))
    ?? project.refused
    ?? (genericBox ? `built "${project.name}", not the asked object` : null)
    ?? (tiltDropped ? "tilt was not built; this is a fixed table" : null)
    ?? (project.standIn || standInNote ? "stand-in" : null)
    ?? (project.unmatched ? "unmatched" : null)
    ?? (builtPieces < 3 ? "fewer than 3 parts" : null)
    ?? (mode === "canary" ? project.name : null)
    ?? project.cardNote
    ?? "";
  return {
    family: project.fitted?.family ?? house?.family ?? project.kind,
    program: project.fitted?.program ?? null,
    kind: project.kind,
    name: project.name,
    grade,
    reason: reason.slice(0, 220),
    refused: project.refused ?? null,
    standIn: !!project.standIn,
    pieces: builtPieces,
    overall: project.overall,
  };
}

function clip(text: string, n = 90): string {
  return text.length > n ? `${text.slice(0, n - 1)}…` : text;
}

type Scored = { id?: string; source?: string; prompt: string; old: OldRow; neu: null | Record<string, unknown> };

const failRows: Scored[] = [];
const holdRows: Scored[] = [];
const canaryRows: Scored[] = [];

console.error(`old engine: ${prompts.fail.length} fail-set, ${prompts.holdout.length} holdout, ${canaries.canaries.length} canaries`);
for (const row of prompts.fail) {
  process.stderr.write(`  old ${row.id}\n`);
  failRows.push({ ...row, old: oldEngine(row.prompt), neu: null });
}
for (const prompt of prompts.holdout) {
  process.stderr.write(`  old holdout\n`);
  holdRows.push({ prompt, old: oldEngine(prompt), neu: null });
}
for (const row of canaries.canaries) {
  process.stderr.write(`  old canary ${row.id}\n`);
  canaryRows.push({ id: row.id, prompt: row.prompt, old: oldEngine(row.prompt, "canary"), neu: null });
}

const hybrid = process.argv.includes("--hybrid");
const SPEND_CAP_USD = 9;
const key = hasXaiKey();
let stopped: { status?: number; error: string } | null = key ? null : { error: "No xAI key is set. The capped helper reports that AI is not available in this environment. No request was sent." };
let spentUsd = 0;

function partsOf(project: YardProject) {
  return project.panels.map((panel) => ({
    name: panel.name,
    type: panel.type,
    materialId: panel.materialId,
    w: Math.round(panel.size.width * 8) / 8,
    h: Math.round(panel.size.height * 8) / 8,
    d: Math.round(panel.size.depth * 8) / 8,
  }));
}

function buyOf(plan: BuildPlan) {
  return plan.bom.map((line) => ({ name: line.name, quantity: line.quantity, estimatedCost: line.estimatedCost ?? null }));
}

function specOf(spec: PartsSpec | null | undefined) {
  return spec ?? null;
}

if (key || hybrid) {
  if (key) {
    process.env.YARD_AI_SPEC = "1";
    process.env.YARD_DAILY_AI_CAP = process.env.YARD_DAILY_AI_CAP ?? "500";
  }
  const runNew = async (prompt: string, enginePasses: boolean) => {
    if (spentUsd >= SPEND_CAP_USD) {
      stopped = { error: `Spend guard: model cost reached $${SPEND_CAP_USD.toFixed(2)}. No further model call was made.` };
      return null;
    }
    if (hybrid) {
      const result = await planHybrid(prompt, { enginePasses, budgetUsd: SPEND_CAP_USD, spentUsd });
      const ai = result.ai;
      if (ai) spentUsd += ai.costUsd;
      if (ai && !ai.ok && ai.stopped) stopped = { status: ai.status, error: ai.error ?? ai.message };
      return {
        served: result.served,
        reason: result.reason,
        spec: specOf(ai && ai.spec),
        checksPass: result.served === "spec",
        declined: !!ai && !ai.ok && !!ai.declined,
        repairs: ai?.repairs ?? 0,
        calls: ai?.calls ?? 0,
        latencyMs: ai?.latencyMs ?? 0,
        costUsd: ai?.costUsd ?? 0,
        promptTokens: ai?.usage.prompt_tokens ?? 0,
        completionTokens: ai?.usage.completion_tokens ?? 0,
        failures: ai && !ai.ok ? ai.failures : [],
        name: result.project.name,
        pieces: result.project.panels.length + (result.project.instances?.length ?? 0),
        parts: partsOf(result.project),
        buy: buyOf(result.plan),
        usd: result.plan.totals.estCostUsd,
      };
    }
    const result = await planWithAi(prompt, { budgetUsd: SPEND_CAP_USD, spentUsd });
    spentUsd += result.costUsd;
    if (!result.ok && result.stopped) {
      stopped = { status: result.status, error: result.error ?? result.message };
      return null;
    }
    const project = result.ok ? result.compiled.project : null;
    const plan = result.ok ? result.compiled.plan : null;
    return {
      served: result.ok ? "spec" : "none",
      reason: result.ok ? "the spec passed the checks" : result.message,
      spec: specOf(result.spec),
      checksPass: result.ok,
      declined: !result.ok && !!result.declined,
      repairs: result.repairs,
      calls: result.calls,
      latencyMs: result.latencyMs,
      costUsd: result.costUsd,
      promptTokens: result.usage.prompt_tokens ?? 0,
      completionTokens: result.usage.completion_tokens ?? 0,
      failures: result.ok ? [] : result.failures,
      name: project?.name ?? null,
      pieces: project ? project.panels.length : 0,
      parts: project && plan ? partsOf(project) : [],
      buy: plan ? buyOf(plan) : [],
      usd: plan?.totals.estCostUsd ?? null,
    };
  };
  const queue = [
    ...failRows.map((row) => ({ row, enginePasses: row.old.grade === "pass" })),
    ...holdRows.map((row) => ({ row, enginePasses: row.old.grade === "pass" })),
    ...canaryRows.map((row) => ({ row, enginePasses: true })),
  ];
  for (const item of queue) {
    const blockModel = !key || spentUsd >= SPEND_CAP_USD || !!stopped;
    if (!hybrid && blockModel) break;
    process.stderr.write(`  ${hybrid ? "hybrid" : "new"} ${item.row.prompt.slice(0, 60)}\n`);
    item.row.neu = await runNew(item.row.prompt, item.enginePasses || blockModel);
  }
}

const results = {
  experiment: "ai-spec",
  label: hybrid ? "HYBRID" : stopped ? "OLD ENGINE ONLY" : "LIVE MODEL",
  mode: hybrid ? "hybrid" : "spec",
  spendCapUsd: SPEND_CAP_USD,
  spentUsd,
  warning: !key
    ? "No model call was made. Do not treat mock-dry-run.json as model results."
    : null,
  model: "grok-4.5",
  provider: "xAI via xaiFetch",
  pricePerMillionUsd: { input: PRICE.input * 1e6, cachedInput: PRICE.cached * 1e6, output: PRICE.output * 1e6, source: "https://docs.x.ai/developers/models/grok-4.5" },
  llm: stopped ? { status: "stopped", ...stopped } : { status: "ran" },
  defaultPathChanged: false,
  failSet: failRows,
  holdout: holdRows,
  canaries: canaryRows,
};

writeFileSync(join(outDir, "results.json"), JSON.stringify(results, null, 2) + "\n");

const recorded = [
  {
    ask: "bookcase 36 wide 12 deep 72 tall with 4 shelves",
    note: "Recorded spec, not a model reply. Used to show the compiler on a known-good shape.",
    raw: { title: "Bookcase", template: "bookcase", size: { width: 36, height: 72, depth: 12 }, shelves: 4, stock: "plywood-3-4-4x8", joinery: "screw" },
  },
  {
    ask: "garage shelving 48 wide 72 tall 18 deep",
    note: "Recorded spec with no divider. The compiler adds a mid support when the span needs one. Not a model reply.",
    raw: { title: "Garage shelving", template: "storage", size: { width: 48, height: 72, depth: 18 }, shelves: 4, stock: "plywood-3-4-4x8", joinery: "screw" },
  },
  {
    ask: "garage shelving 48 wide 72 tall 18 deep with 1 divider",
    note: "Recorded repair of the case above: one divider, so each shelf stays under the span limit. Not a model reply.",
    raw: { title: "Garage shelving", template: "storage", size: { width: 48, height: 72, depth: 18 }, shelves: 4, dividers: 1, stock: "plywood-3-4-4x8", joinery: "screw" },
  },
  {
    ask: "8 foot folding table",
    note: "Recorded spec that ignores folding. The check should reject it. Not a model reply.",
    raw: { title: "Folding table", template: "table", size: { width: 96, height: 30, depth: 36 }, legs: { count: 4, apron: true }, stock: "plywood-3-4-4x8" },
  },
];

const mockCases = recorded.map((row) => {
  const parsed = normalizeSpec(row.raw);
  if (!parsed.ok) return { ...row, source: "recorded-mock", specValid: false, errors: parsed.errors };
  const built = compilePartsSpec(parsed.spec, row.ask);
  if (!built.ok) return { ...row, source: "recorded-mock", specValid: true, compileError: built.error };
  const check = checkCompiled(parsed.spec, built, row.ask);
  return {
    source: "recorded-mock",
    ask: row.ask,
    note: row.note,
    specValid: true,
    via: built.via,
    checksPass: check.failures.length === 0,
    covered: check.failures.length === 0 && confidentlyCovered(parsed.spec, check, row.ask, built.project),
    failures: check.failures,
    partsSane: check.partsSane,
    buySane: check.buySane,
    name: built.project.name,
    pieces: built.project.panels.length,
    cutLines: built.plan.cutList.length,
    buyLines: built.plan.bom.map((line) => ({ name: line.name, quantity: line.quantity, estimatedCost: line.estimatedCost ?? null })),
    usd: built.plan.totals.estCostUsd,
    steps: built.plan.instructions.length,
  };
});

const mock = {
  label: "MOCK",
  warning: "Hand-written specs run through the real compiler. No xAI call. Not a bakeoff result. Not a measure of the model.",
  cases: mockCases,
};
writeFileSync(join(outDir, "mock-dry-run.json"), JSON.stringify(mock, null, 2) + "\n");

const header = [
  "# Parts-spec bakeoff",
  "",
  stopped
    ? `The model path did not run. ${stopped.error}${stopped.status ? ` (HTTP ${stopped.status})` : ""}`
    : "The model path ran through xaiFetch.",
  "",
  "Old-engine columns are real (`generateFromPrompt` on this commit, grade from evals/gate.json when the prompt is in the gate).",
  "New-path columns are empty when the model did not run. Recorded-spec engine output is in mock-dry-run.json and is labeled MOCK.",
  "",
];

function oldCell(row: OldRow): string {
  return `${row.grade} · ${row.family}${row.program ? `/${row.program}` : ""} · ${clip(row.reason || row.name, 70)}`;
}

function neuCell(neu: Scored["neu"]): string {
  if (!neu) return "not run";
  const row = neu as { served?: string; checksPass?: boolean; reason?: string; name?: string; repairs?: number };
  return [row.served ?? "spec", row.checksPass ? "checks pass" : "checks fail", row.repairs ? `${row.repairs} repairs` : "", row.name, row.reason].filter(Boolean).join(" · ");
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function table(rows: Scored[]): string {
  const lines = ["| Prompt | Old engine | Served |", "| --- | --- | --- |"];
  for (const row of rows) {
    lines.push(`| ${row.prompt.replace(/\|/g, "/")} | ${oldCell(row.old).replace(/\|/g, "/")} | ${neuCell(row.neu).replace(/\|/g, "/")} |`);
  }
  return lines.join("\n");
}

const allRows = [...failRows, ...holdRows, ...canaryRows];
const failingToday = failRows.filter((row) => row.old.grade === "fail" || row.old.grade === "partial").length;
const holdPass = holdRows.filter((row) => row.old.grade === "pass").length;
const canaryPass = canaryRows.filter((row) => row.old.grade === "canary-pass").length;
const called = allRows.filter((row) => Number((row.neu as { calls?: number } | null)?.calls) > 0);
const latencies = called.map((row) => Number((row.neu as { latencyMs?: number }).latencyMs) || 0);
const costs = called.map((row) => Number((row.neu as { costUsd?: number }).costUsd) || 0);
const servedSpec = allRows.filter((row) => (row.neu as { served?: string } | null)?.served === "spec").length;
const servedEngine = allRows.filter((row) => (row.neu as { served?: string } | null)?.served === "engine").length;
const holdEngine = holdRows.filter((row) => (row.neu as { served?: string } | null)?.served === "engine").length;
const canaryEngine = canaryRows.filter((row) => (row.neu as { served?: string } | null)?.served === "engine").length;
const totalCost = costs.reduce((sum, n) => sum + n, 0);
const modelLine = called.length === 0
  ? "Model calls: 0. Median latency and cost were not measured."
  : `Model calls: ${called.length}. Served spec: ${servedSpec}. Served engine: ${servedEngine}. Median latency ${Math.round(median(latencies) ?? 0)} ms. Total cost $${totalCost.toFixed(4)}. Median cost per called prompt $${(median(costs) ?? 0).toFixed(4)}. Spend cap $${SPEND_CAP_USD}.`;
const md = [
  ...header,
  `Mode: ${hybrid ? "hybrid" : "spec-only"}.`,
  `Fail set: ${failingToday} of ${failRows.length} still fail or are the wrong object on this commit.`,
  `Holdout: ${holdPass} of ${holdRows.length} still pass the gate.${hybrid ? ` Hybrid served the engine for ${holdEngine} of ${holdRows.length}.` : ""}`,
  `Canaries: ${canaryPass} of ${canaryRows.length} still build.${hybrid ? ` Hybrid served the engine for ${canaryEngine} of ${canaryRows.length}.` : ""}`,
  modelLine,
  "",
  "Recorded specs in mock-dry-run.json, engine output real, model not involved:",
  ...mockCases.map((row) => `- ${row.checksPass ? "checks passed" : "checks failed"}${row.covered === false ? ", not covered so hybrid falls back" : ""}: ${row.ask}${row.failures?.length ? ` (${row.failures[0]})` : ""}`),
  "",
  "## Fail set",
  "",
  table(failRows),
  "",
  "## Canaries",
  "",
  table(canaryRows),
  "",
  "## Holdout (gate pass)",
  "",
  table(holdRows),
  "",
  "## Mock dry run",
  "",
  "See mock-dry-run.json. Those specs were typed by hand.",
  "",
].join("\n");
writeFileSync(join(outDir, "RESULTS.md"), md);

const extras = failRows.filter((row) => row.source === "extra");
console.error("\nextra prompts:");
for (const row of extras) console.error(`  ${row.old.grade}\t${row.old.family}\t${row.old.name}\t${row.prompt}`);
console.error(stopped ? `\nSTOPPED: ${stopped.error}` : "\nmodel path finished");
