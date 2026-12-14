/**
 * Grade one build with the eval gate's own projectGrade, so the hybrid can
 * refuse an AI build that scores worse than today's engine.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { typedDemands, type Demands } from "../../../../scripts/eval-gate-typed";
export type { Demands };
import { genericBoxOverAsk } from "../genericBox";
import { GRADE_RANK, projectGrade, REPORT_ONLY_IDS, type Grade, type GradeRow } from "../gateGrade";
import { genericFormMark } from "../formOwnership";
import { checkBuild } from "../invariants";
import { headerTitle } from "../pdf";
import { generateFromPrompt, ignoredTypedWords } from "../promptMain";
import { buildPlan } from "../report";
import type { BuildPlan, YardProject } from "../types";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const baseline = JSON.parse(readFileSync(join(root, "evals/invariants-baseline.json"), "utf8")).known as Record<string, { class: string; msg: string }>;
const refusals = JSON.parse(readFileSync(join(root, "evals/expected-refusals.json"), "utf8")).refusals;

const engine = {
  ignoredTypedWords,
  checkBuild,
  buildPlan,
  headerTitle,
  generateFromPrompt,
  graded: (id: string) => !REPORT_ONLY_IDS.has(id),
  baseline,
  refusals,
  genericFormMark,
  genericBoxOverAsk,
};

/** Prompts the official gate scores as an honest refusal. The hybrid must not serve an AI build over them. */
export function isExpectedRefusal(prompt: string): boolean {
  return Object.prototype.hasOwnProperty.call(refusals, prompt);
}

/** Same projectGrade the eval gate uses, including expected-refusal handling. */
export function gradeBuild(prompt: string, project: YardProject, plan: BuildPlan, demands: Demands = typedDemands(prompt), demandsFrom = "typed-rules"): GradeRow {
  return projectGrade(engine, { prompt, demands, demandsFrom }, project, plan, prompt);
}

export function gradeAtLeast(next: Grade, prev: Grade): boolean {
  return GRADE_RANK[next] >= GRADE_RANK[prev];
}
