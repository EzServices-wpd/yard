/**
 * Grade the hybrid planner on the eval-gate corpus.
 * The model is called only for rows the engine does not already pass.
 * Six requests run at once. Spending stops at YARD_AI_SPEND_CAP dollars (default 9).
 *
 *   YARD_AI_SPEC=1 npx tsx scripts/ai-spec-gate.ts
 *   YARD_AI_SPEC=1 npx tsx scripts/ai-spec-gate.ts --ai-only --sample 100 --seed 1
 *
 * This file does not call the provider itself. planHybrid does, through the capped helper.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hasXaiKey } from "../src/lib/ai/xai.server.ts";
import { gradeBuild } from "../src/lib/yard/aiSpec/grade.ts";
import { planHybrid } from "../src/lib/yard/aiSpec/plan.ts";
import { generateFromPrompt } from "../src/lib/yard/promptMain.ts";
import { buildPlan } from "../src/lib/yard/report.ts";
import { GRADE_RANK, type Grade } from "../src/lib/yard/gateGrade.ts";
import { loadCorpus, type Entry } from "./eval-gate-lib.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "experiments/ai-spec");

export type GateLine = {
  prompt: string;
  oldGrade: Grade | "error";
  newGrade: Grade | "error";
  served: "engine" | "spec" | "not-run";
  judge: { real: boolean; reason: string } | null;
  spec: unknown;
  parts: { name: string; materialId: string }[];
  buy: { name: string; quantity: number }[];
  /** The AI build, recorded even when the hybrid served the engine. */
  ai: { name: string; parts: { name: string; materialId: string }[]; buy: { name: string; quantity: number }[]; spec: unknown } | null;
  reason: string;
};

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

/** mulberry32. Same seed, same sample. */
export function sampleRows<T>(rows: T[], n: number, seed: number): T[] {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const copy = [...rows];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.max(0, Math.min(n, copy.length)));
}

export function summarizeGate(lines: GateLine[]) {
  const score = (grade: string) => (grade === "pass" ? 2 : grade === "partial" ? 1 : 0);
  const graded = lines.reduce((sum, line) => sum + score(line.newGrade), 0);
  const max = lines.length * 2;
  const regressions = lines.filter((line) => score(line.newGrade) < score(line.oldGrade)).length;
  const aiServed = lines.filter((line) => line.served === "spec").length;
  const judgeReal = lines.filter((line) => line.judge?.real === true).length;
  return { rows: lines.length, graded, max, regressions, aiServed, judgeReal };
}

function partsOf(project: { panels: { name: string; materialId: string }[] }) {
  return project.panels.map((panel) => ({ name: panel.name, materialId: panel.materialId }));
}

async function pool<T>(items: T[], width: number, run: (item: T) => Promise<void>): Promise<void> {
  let index = 0;
  await Promise.all(Array.from({ length: width }, async () => {
    while (index < items.length) {
      const item = items[index];
      index += 1;
      await run(item);
    }
  }));
}

function promptsFromFile(path: string): Set<string> | null {
  if (!path) return null;
  const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
  const list = Array.isArray(raw) ? raw : (raw as { prompts?: unknown }).prompts;
  if (!Array.isArray(list)) return new Set();
  return new Set(list.map((item) => (typeof item === "string" ? item : (item as { prompt?: string }).prompt ?? "")).map((q) => q.replace(/\s+/g, " ").trim()).filter(Boolean));
}

/** The harness raises the per-visitor daily cap. The live path keeps its own default. */
export function raiseHarnessCap(): void {
  if (!process.env.YARD_DAILY_AI_CAP) process.env.YARD_DAILY_AI_CAP = "100000";
}

export function recordedAi(ai: { ok: true; spec: unknown; compiled: { project: { name: string; panels: { name: string; materialId: string }[] }; plan: { bom: { name: string; quantity: number }[] } } } | { ok: false } | null): GateLine["ai"] {
  if (!ai || !ai.ok) return null;
  return {
    name: ai.compiled.project.name,
    parts: partsOf(ai.compiled.project),
    buy: ai.compiled.plan.bom.map((line) => ({ name: line.name, quantity: line.quantity })),
    spec: ai.spec,
  };
}

async function main() {
  raiseHarnessCap();
  const aiOnly = process.argv.includes("--ai-only");
  const sampleN = Number(arg("--sample") ?? (aiOnly ? "100" : "0"));
  const seed = Number(arg("--seed") ?? "1");
  const cap = Number(process.env.YARD_AI_SPEND_CAP ?? 9);
  const sampleFile = arg("--sample-file");
  const wanted = sampleFile ? promptsFromFile(sampleFile) : null;
  const corpus = wanted ? loadCorpus().filter((entry) => wanted.has(entry.prompt)) : loadCorpus();
  if (aiOnly && !hasXaiKey()) {
    console.error("No xAI key is set. This script will not invent model results.");
    process.exit(2);
  }
  let spent = 0;
  let stopped = !hasXaiKey();
  const gradedEngine = new Map<string, Grade | "error">();
  const lines: GateLine[] = [];

  const engineGrade = (entry: Entry): Grade | "error" => {
    const cached = gradedEngine.get(entry.prompt);
    if (cached) return cached;
    try {
      const project = generateFromPrompt(entry.prompt);
      const plan = buildPlan(project);
      const grade = gradeBuild(entry.prompt, project, plan, entry.demands, entry.demandsFrom).grade;
      gradedEngine.set(entry.prompt, grade);
      return grade;
    } catch {
      gradedEngine.set(entry.prompt, "error");
      return "error";
    }
  };

  let work = corpus;
  if (aiOnly) {
    const passing = corpus.filter((entry) => engineGrade(entry) === "pass");
    work = sampleRows(passing, sampleN || 100, seed);
  }

  await pool(work, 3, async (entry) => {
    const oldGrade = engineGrade(entry);
    const skipModel = !aiOnly && (oldGrade === "pass" || stopped || spent >= cap);
    if (skipModel) {
      lines.push({ prompt: entry.prompt, oldGrade, newGrade: oldGrade, served: oldGrade === "pass" ? "engine" : "not-run", judge: null, spec: null, parts: [], buy: [], ai: null, reason: oldGrade === "pass" ? "engine already passes" : stopped ? "model stopped" : "spend cap" });
      return;
    }
    if (!hasXaiKey()) {
      lines.push({ prompt: entry.prompt, oldGrade, newGrade: oldGrade, served: "not-run", judge: null, spec: null, parts: [], buy: [], ai: null, reason: "no xAI key" });
      stopped = true;
      return;
    }
    process.env.YARD_AI_SPEC = "1";
    const result = await planHybrid(entry.prompt, { enginePasses: false, budgetUsd: cap, spentUsd: spent, demands: entry.demands, demandsFrom: entry.demandsFrom, retryTimeout: true });
    if (result.ai) spent += result.ai.costUsd;
    if (result.ai && !result.ai.ok && result.ai.stopped) stopped = true;
    let newGrade: Grade | "error" = "error";
    try { newGrade = gradeBuild(entry.prompt, result.project, result.plan, entry.demands, entry.demandsFrom).grade; } catch { /* keep error */ }
    const aiRecord = recordedAi(result.ai);
    if (!aiOnly && GRADE_RANK[newGrade as Grade] != null && oldGrade !== "error" && GRADE_RANK[newGrade as Grade] < GRADE_RANK[oldGrade]) {
      /* recorded below as a regression in the summary */
    }
    lines.push({
      prompt: entry.prompt,
      oldGrade,
      newGrade,
      served: result.served,
      judge: result.judge ? { real: result.judge.real, reason: result.judge.reason } : null,
      spec: result.ai && "spec" in result.ai ? result.ai.spec : null,
      parts: partsOf(result.project),
      buy: result.plan.bom.map((line) => ({ name: line.name, quantity: line.quantity })),
      ai: aiRecord,
      reason: result.reason,
    });
  });

  const summary = summarizeGate(lines);
  const file = process.env.YARD_AI_SPEC_OUT || join(outDir, aiOnly ? "gate-ai-only.json" : "gate-run.json");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ summary, spendCapUsd: cap, spentUsd: spent, lines }, null, 2) + "\n");
  console.log(JSON.stringify(summary));
  console.log(file);
}

const invoked = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (invoked) main();
