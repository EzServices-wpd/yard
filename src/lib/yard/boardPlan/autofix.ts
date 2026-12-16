import { checkBoardFixes, compileBoard, type CompiledBoard } from "./compile";
import { solveBoard, type BoardPlan, type PlanFix, type Pose, type Relation, type RelationMatch } from "./schema";

/**
 * Makes the edits failures name exactly (an offset's inches, a relation to drop, a side's length) and solves again,
 * before any model repair and with no model call.
 */

export type Checked = {
  /** 2 solver, 3 rulebook, 4 passed. */
  stage: 2 | 3 | 4;
  failures: string[];
  fixes: PlanFix[];
  solved?: { ok: true; plan: BoardPlan; poses: Pose[]; notes?: string[] };
  compiled?: CompiledBoard;
};

export type AutoFixed = Checked & { plan: BoardPlan; steps: number };

export const AUTO_FIX_STEPS = 8;

export function checkPlan(plan: BoardPlan): Checked {
  const solved = solveBoard(plan);
  if (!solved.ok) return { stage: 2, failures: solved.errors, fixes: solved.fixes ?? [] };
  const compiled = compileBoard(solved.plan, solved.poses);
  const { gaps, fixes } = checkBoardFixes(solved.plan, solved.poses, compiled);
  return gaps.length ? { stage: 3, failures: gaps, fixes, solved, compiled } : { stage: 4, failures: [], fixes: [], solved, compiled };
}

function matches(relation: Relation, match: RelationMatch): boolean {
  if (relation.kind !== match.kind || relation.part !== match.part) return false;
  if (match.host !== undefined && (!("host" in relation) || relation.host !== match.host)) return false;
  if (match.axis !== undefined && (!("axis" in relation) || relation.axis !== match.axis)) return false;
  if (match.face !== undefined && (!("face" in relation) || relation.face !== match.face)) return false;
  return true;
}

/** One edit per part and axis, the first failure's; the rest wait for the next pass. */
export function applyFixes(plan: BoardPlan, fixes: PlanFix[]): BoardPlan {
  let relations: Relation[] = [...plan.relations];
  let parts = plan.parts;
  const done = new Set<string>();
  for (const fix of fixes) {
    const key = fix.kind === "drop" ? `${fix.match.part}:${fix.match.axis ?? fix.match.kind}` : fix.kind === "offset" || fix.kind === "row" ? `${fix.part}:${fix.axis}` : fix.kind === "orient" ? `${fix.part}:orient` : `${fix.part}:length`;
    if (done.has(key)) continue;
    done.add(key);
    if (fix.kind === "drop") {
      relations = relations.filter((relation) => !matches(relation, fix.match));
    } else if (fix.kind === "offset") {
      if (fix.replace) relations = relations.filter((relation) => !matches(relation, fix.replace!));
      const index = relations.findIndex((relation) => relation.kind === "offset" && relation.part === fix.part && relation.host === fix.host && relation.axis === fix.axis);
      if (index >= 0) relations[index] = { ...(relations[index] as Extract<Relation, { kind: "offset" }>), inches: fix.inches };
      else relations.push({ kind: "offset", part: fix.part, host: fix.host, axis: fix.axis, inches: fix.inches });
    } else if (fix.kind === "row") {
      relations = relations.map((relation) => (relation.kind === "spaced" && relation.part === fix.part && relation.axis === fix.axis ? { ...relation, start: fix.start } : relation));
    } else if (fix.kind === "orient") {
      parts = parts.map((part) => (part.id === fix.part ? { ...part, along: fix.along, orient: fix.orient } : part));
    } else {
      parts = parts.map((part) => (part.id === fix.part ? { ...part, stock: { ...part.stock, length: fix.length } } : part));
    }
  }
  return { ...plan, parts, relations };
}

const further = (a: Checked, b: Checked) => a.stage > b.stage || (a.stage === b.stage && a.failures.length < b.failures.length);

/** Loop until the plan passes, no named fix is left, a plan repeats, or two passes in a row make no progress. Returns the best plan seen. */
export function autoFix(start: BoardPlan, maxSteps = AUTO_FIX_STEPS): AutoFixed {
  let plan = start;
  let current = checkPlan(plan);
  let best: AutoFixed = { ...current, plan, steps: 0 };
  const seen = new Set<string>([JSON.stringify([plan.relations, plan.parts.map((part) => [part.stock.length, part.along, part.orient])])]);
  let stale = 0;
  for (let step = 1; step <= maxSteps && current.stage !== 4 && current.fixes.length; step++) {
    const next = applyFixes(plan, current.fixes);
    const key = JSON.stringify([next.relations, next.parts.map((part) => [part.stock.length, part.along, part.orient])]);
    if (seen.has(key)) break;
    seen.add(key);
    plan = next;
    current = checkPlan(plan);
    if (further(current, best)) {
      best = { ...current, plan, steps: step };
      stale = 0;
    } else if (++stale >= 2) break;
  }
  return best;
}
