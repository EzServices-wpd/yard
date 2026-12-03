import { hasOperableFaces, operateFaceKinds } from "@/lib/yard/operateFaces";
import { stockPillLabel } from "@/lib/yard/stockPill";
import { useYard } from "@/lib/yard/store";
import type { BuildPlan, YardProject } from "@/lib/yard/types";

/** What a stock or thickness switch changed, read from the cut list before and after (no engine involved). */
export type PartDelta = { name: string; n: number };
export type StockChange = {
  stock: string;
  from: number;
  to: number;
  added: PartDelta[];
  removed: PartDelta[];
  /** The project the switch produced. Undo only runs while it is still the bench's build. */
  after: YardProject;
  facesWereOpen: boolean;
};

const byName = (list: BuildPlan["cutList"]) => {
  const m = new Map<string, number>();
  for (const c of list) m.set(c.name, (m.get(c.name) ?? 0) + c.quantity);
  return m;
};

/** Parts added and removed between two cut lists, by part name and quantity (a thinner board of the same part is not a change). */
export function diffCutLists(before: BuildPlan["cutList"], after: BuildPlan["cutList"]): { added: PartDelta[]; removed: PartDelta[] } {
  const a = byName(before), b = byName(after);
  const added: PartDelta[] = [], removed: PartDelta[] = [];
  for (const [name, n] of b) if (n > (a.get(name) ?? 0)) added.push({ name, n: n - (a.get(name) ?? 0) });
  for (const [name, n] of a) if (n > (b.get(name) ?? 0)) removed.push({ name, n: n - (b.get(name) ?? 0) });
  return { added, removed };
}

let note: StockChange | null = null;
const listeners = new Set<() => void>();
let unwatch: (() => void) | null = null;
const emit = () => listeners.forEach((l) => l());

function setNote(next: StockChange | null) {
  note = next;
  unwatch?.();
  unwatch = null;
  // The next build of any kind (a new prompt, an edit, Undo, another switch) replaces the project and clears the note.
  if (next) unwatch = useYard.subscribe((s) => { if (note && s.project !== note.after) setNote(null); });
  emit();
}

export const subscribeStockChange = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const stockChangeNow = () => note;
export const dismissStockChange = () => setNote(null);

/** Run a stock or thickness switch (generate + makePlan) and, when it changed the parts, note what changed.
 * Nothing is noted for a first build, a switch that changed nothing, or the same parts in another stock. */
export function withStockChange(run: () => void): void {
  const api = useYard.getState();
  const prev = api.project;
  let before = api.plan;
  if (!before && (prev.panels.length > 0 || prev.instances.length > 0)) before = api.makePlan();
  const facesWereOpen = api.facesOpen;
  run();
  const now = useYard.getState();
  const plan = now.plan;
  if (!before || !plan || before.cutList.length === 0 || now.project === prev) return setNote(null);
  const { added, removed } = diffCutLists(before.cutList, plan.cutList);
  const from = before.totals.pieces, to = plan.totals.pieces;
  if (!added.length && !removed.length && from === to) return setNote(null);
  setNote({ stock: stockPillLabel(now.project, plan).label, from, to, added, removed, after: now.project, facesWereOpen });
}

/** Undo the switch: the store's own undo (the exact previous project, the way Measure's Undo works), a fresh plan, and the
 * open doors put back the way restock-faces keeps them (open only when that build has doors, drawers or lids). */
export function undoStockChange(): void {
  const c = note;
  setNote(null);
  const api = useYard.getState();
  if (!c || api.project !== c.after) return;
  api.undo();
  api.makePlan();
  const s = useYard.getState();
  s.setFacesOpen(hasOperableFaces(operateFaceKinds(s.project.panels)) && (s.facesOpen || c.facesWereOpen));
}
