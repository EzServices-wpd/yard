/**
 * The learner wait: run-prompt.ts plants a grey display-only block with the note "Yard is learning the …" while the
 * recipe lookup runs (up to 155 s). That is a state of its own, not "Building · 0 parts": the page says what it is
 * doing at once, and the Building lamp, pill and "0 parts" dock stay away until a real build lands.
 */
import type { YardProject } from "@/lib/yard/types";

export const LEARNING_NOTE = /^Yard is learning/;

export function isLearning(p: Pick<YardProject, "displayOnly" | "notes">): boolean {
  return !!p.displayOnly && LEARNING_NOTE.test(p.notes?.[0] ?? "");
}

/** Whether the bench is busy: the solve, an AI call, or a first ?q= run not yet ready; never the learner wait. */
export function workspacePending(o: { building: boolean; grokBusy: boolean; initialPrompt?: string; ready: boolean; learning: boolean }): boolean {
  return !o.learning && (o.building || o.grokBusy || (Boolean(o.initialPrompt?.trim()) && !o.ready));
}

/** The overlay still names a learning block the user has already pressed a new prompt over: hide it until the new build lands. */
export function overlaySuperseded(project: unknown, pressedOver: unknown, promptDirty: boolean): boolean {
  return promptDirty && project === pressedOver;
}
