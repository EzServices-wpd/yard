/**
 * A role's step count is the real parts, not every stick in a glued stack or a slatted box.
 * Shape parts carry that count (one body, four legs). A partial tally of the sticks stays a stick count.
 */
import { countPlural } from "./shopPlural";
import type { YardProject } from "./types";

export function roleNoun(project: YardProject, role: string, seen: number): { n: number; word: string } {
  const inst = project.instances.filter((i) => (i.role ?? "member") === role).length;
  const real = project.shape?.parts?.find((p) => p.name === role)?.count;
  if (real != null && inst > real && seen > 0) {
    if (seen === inst) return { n: real, word: countPlural(role, real) };
    return { n: seen, word: seen === 1 ? "stick" : "sticks" };
  }
  return { n: seen, word: countPlural(role, seen) };
}
