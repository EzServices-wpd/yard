import type { Panel } from "./types";
import { frontCue } from "./cueRules";
import { createId } from "@/lib/utils";
import { SLIDE_LENGTHS_IN, slideForDepth } from "./stockLook";
import { layoutDrawerCount, typedLayout } from "./countGrid";
import { typedHeadNoun } from "./headNoun";

/**
 * Front sections (class F17 doors-drawers, 10-17). A carcase's front is split into sections, and each section owns its
 * own opening: a drawer section holds every requested drawer (stacked, and split into columns when the carcase is wider
 * than one drawer should be), a door section owns the opening its doors close, and shelves sit only in a door or open
 * section. No two of a door, a drawer front, a drawer box and a shelf share one volume. A requested drawer count always
 * builds, and an ask that names drawers and no doors gets no doors.
 */

/** A drawer wider than this sags and racks on its slides; a wider carcase splits its drawers into columns. */
export const DRAWER_COLUMN_MAX_IN = 36;
/** A drawer front taller than this is no drawer anyone builds: a taller carcase keeps a drawer bank and opens the rest. */
export const DRAWER_ROW_MAX_IN = 15;
/** A drawer row in a drawer bank at the foot of a tall carcase (a sweater or linen drawer). */
export const BANK_DRAWER_ROW_IN = 10;
/** The drawers would each stand taller than a real drawer if they filled this span alone. */
export function drawersTooTallToFill(count: number, width: number, clear: number): boolean {
  return clear / Math.max(...drawerColumns(count, width)) > DRAWER_ROW_MAX_IN + 1e-6;
}
/** A drawer opening that shares the carcase with doors or shelves: a sensible utensil/tool drawer. */
export const SHARED_DRAWER_ROW_IN = 7;
const BACK_T = 0.25;
const P = 0.75;
const isNoDrawersPrompt = (lower: string) => frontCue(lower, "drawers").none;
const isNoDoorsPrompt = (lower: string) => frontCue(lower, "doors").none;
/** A part of a front section (materialId: the carcase stock; 3/4" plywood unless the caller sets one). */
function panel(type: Panel["type"], name: string, x: number, y: number, z: number, w: number, h: number, d: number, materialId = "plywood-3-4-4x8"): Panel {
  return { id: createId(type.slice(0, 2)), type, name, position: { x, y, z }, size: { width: w, height: h, depth: d }, materialId };
}

/** The ask names drawers (and does not take them away). */
export const asksDrawers = (lower: string) => /\bdrawers?\b/.test(lower) && !isNoDrawersPrompt(lower);
/** The ask names doors (and does not take them away). */
export const asksDoors = (lower: string) => /\bdoors?\b/.test(lower) && !isNoDoorsPrompt(lower);

const WORD_N: Record<string, number> = { a: 1, an: 1, one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
/** The drawer count the ask names: "3 drawers", "two drawers", "a drawer"; bare "drawers" is two, "drawer" one. */
export function askedDrawerCount(lower: string, fits?: (cols: number, rows: number) => boolean): number {
  if (!asksDrawers(lower)) return 0;
  const grid = layoutDrawerCount(lower, fits);
  if (grid != null) return grid;
  const m = lower.match(/\b(\d+|an?|one|single|two|three|four|five|six|seven|eight|nine|ten)\s+(?:[a-z]+\s+)?drawers?\b/);
  const n = m ? WORD_N[m[1]] ?? Number(m[1]) : /\bdrawers\b/.test(lower) ? 2 : 1;
  return Math.max(1, Math.min(12, n));
}

/** Doors stay on only when the ask does not name drawers without doors. */
export function doorsKept(lower: string, unitDoors: boolean): boolean {
  return unitDoors && !(asksDrawers(lower) && !asksDoors(lower));
}

/** Drawers per column: one column up to DRAWER_COLUMN_MAX_IN wide, more past it; the left columns take any extra. */
export function drawerColumns(count: number, width: number): number[] {
  const cols = Math.max(1, Math.min(count, Math.ceil(width / DRAWER_COLUMN_MAX_IN - 1e-6)));
  return splitCount(count, cols);
}

/** The left columns take the extra drawer when the count does not divide. */
function splitCount(count: number, cols: number): number[] {
  return Array.from({ length: cols }, (_, k) => Math.floor(count / cols) + (k < count % cols ? 1 : 0));
}

/** The prompt whose drawer grid `drawerSection` is solving. Empty outside a build. */
let layoutPrompt = "";

/** Run `fn` while drawer sections read `prompt` for a typed column or row count. */
export function bindLayoutPrompt<T>(prompt: string, fn: () => T): T {
  const prev = layoutPrompt;
  layoutPrompt = prompt;
  try {
    return fn();
  } finally {
    layoutPrompt = prev;
  }
}

type SectionBox = {
  count: number;
  width: number;
  innerW: number;
  depth: number;
  yBottom: number;
  yTop: number;
  shares: boolean;
  rowIn?: number;
};

function sectionHeight(o: SectionBox, rows: number): number {
  const clear = o.yTop - o.yBottom;
  return o.shares ? Math.round(Math.min(clear / 2, rows * (o.rowIn ?? SHARED_DRAWER_ROW_IN)) * 8) / 8 : clear;
}

/** A drawer box narrower than this (about 6" inside two 3/4" sides) is a sliver, not a drawer. */
const DRAWER_BOX_MIN_IN = 7.5;

/**
 * A typed column count that still makes a real drawer: no box past one column or under a sliver,
 * and no front past one row in any column (an uneven split's short column has the tallest fronts).
 */
function columnsFit(o: SectionBox, cols: number): boolean {
  const split = splitCount(o.count, cols);
  const rows = Math.max(...split);
  const fewest = Math.min(...split);
  const secH = sectionHeight(o, rows);
  const colW = (o.innerW - (cols - 1) * P) / cols;
  const runners = o.depth - BACK_T < SLIDE_LENGTHS_IN[0];
  const boxW = colW - (runners ? 0.125 : 1);
  const frontH = Math.round((secH / fewest - 0.125) * 8) / 8;
  return boxW <= DRAWER_COLUMN_MAX_IN + 1e-6 && boxW >= DRAWER_BOX_MIN_IN - 1e-6 && frontH <= DRAWER_ROW_MAX_IN + 1e-6;
}

/**
 * A typed rows-by-columns drawer grid's columns are real drawers across this carcase (outside width and depth):
 * no box past one column and none under a sliver, the box limits `columnsFit` holds a typed column count to.
 * Rows are not checked here: a tall carcase keeps them in a drawer bank.
 */
export function drawerGridFits(cols: number, width: number, depth: number): boolean {
  const colW = (width - 2 * P - (cols - 1) * P) / cols;
  const runners = depth - BACK_T < SLIDE_LENGTHS_IN[0];
  const boxW = colW - (runners ? 0.125 : 1);
  return boxW <= DRAWER_COLUMN_MAX_IN + 1e-6 && boxW >= DRAWER_BOX_MIN_IN - 1e-6;
}

/**
 * Columns a typed layout asks of this section, or 0 to keep `drawerColumns`.
 * A knee bank holds half the drawers, so the whole-case count is not applied twice.
 * A count the opening cannot hold (a 60" drawer, a 25" front) keeps the width split.
 */
function layoutColumns(o: SectionBox): number {
  if (!layoutPrompt) return 0;
  const layout = typedLayout(layoutPrompt);
  if (!layout || layout.family !== "drawer") return 0;
  if (layout.total != null && layout.total !== o.count) return 0;
  const cols = layout.cols ?? (layout.rows ? Math.ceil(o.count / layout.rows) : 0);
  if (cols < 1) return 0;
  const use = Math.max(1, Math.min(o.count, Math.round(cols)));
  return columnsFit(o, use) ? use : 0;
}

/**
 * The layout the build did not follow, in the count note every other missed count uses.
 * Null when nothing was typed, or the grid matches it.
 */
export function ignoredLayoutNote(
  project: { panels: { type: string; name: string; position: { x: number; y: number } }[] },
  prompt: string,
): string | null {
  const layout = typedLayout(prompt);
  if (!layout) return null;
  const head = typedHeadNoun(prompt) ?? "build";
  const say = (built: number) => `You asked for ${layout.words}; this ${head} has ${built || "none"}.`;
  if (layout.family === "drawer" && (layout.cols != null || layout.rows != null)) {
    const fronts = project.panels.filter((x) => /drawer front/i.test(x.name));
    if (!fronts.length) return null;
    const byX = new Map<number, number>();
    for (const f of fronts) {
      const x = Math.round(f.position.x * 8);
      byX.set(x, (byX.get(x) ?? 0) + 1);
    }
    const built = layout.axis === "rows" ? Math.max(...byX.values()) : byX.size;
    const want =
      layout.axis === "rows"
        ? layout.rows!
        : Math.max(1, Math.min(fronts.length, layout.cols ?? Math.ceil(fronts.length / (layout.rows || 1))));
    return built === want ? null : say(built);
  }
  if (layout.family === "door" && layout.rows != null && layout.rows > 1) {
    const doors = project.panels.filter((x) => x.type === "door");
    const built = new Set(doors.map((d) => Math.round(d.position.y * 8))).size;
    return built === layout.rows ? null : say(built);
  }
  if (layout.family === "opening" && layout.cols != null && layout.rows != null) {
    const divs = project.panels.filter((x) => /cubby divider/i.test(x.name)).length;
    if (!divs) return null;
    const shelves = project.panels.filter((x) => x.type === "shelf").length;
    if (divs + 1 === layout.cols && shelves + 1 === layout.rows) return null;
    return say(layout.axis === "rows" ? shelves + 1 : divs + 1);
  }
  return null;
}

const COLUMN_WORD = (k: number, cols: number) =>
  cols === 1 ? "" : cols === 2 ? (k === 0 ? "Left " : "Right ") : cols === 3 ? ["Left ", "Middle ", "Right "][k] : `Column ${k + 1} `;

export type DrawerSection = {
  panels: Panel[];
  /** Bottom of the drawer section (the top face of its floor when it shares the carcase). */
  y0: number;
  /** Top of the space left for doors or open shelves below it (the underside of the drawer floor), or null when the drawers fill the carcase. */
  belowTop: number | null;
  /** Bottom of the open space left above a drawer bank at the foot of the carcase (the top face of its cap), or null. */
  aboveBottom: number | null;
  columns: number[];
};

/**
 * The drawer section across an inner span [x0, x0 + innerW], under `yTop` (the top's underside) and over `yBottom`
 * (the bottom's top face). It fills the carcase when nothing else shares the front; otherwise it takes a sensible
 * height at the top and sits on its own floor, so the doors or shelves below have their own opening.
 */
export function drawerSection(o: { x0: number; innerW: number; yBottom: number; yTop: number; depth: number; count: number; width: number; shares: boolean; rowIn?: number; atFoot?: boolean; columns?: number }): DrawerSection {
  const fromPrompt = o.columns == null ? layoutColumns({ count: o.count, width: o.width, innerW: o.innerW, depth: o.depth, yBottom: o.yBottom, yTop: o.yTop, shares: o.shares, rowIn: o.rowIn }) : 0;
  const forced = o.columns != null && o.columns >= 1 ? Math.max(1, Math.min(o.count, Math.round(o.columns))) : fromPrompt;
  const columns = forced ? splitCount(o.count, forced) : drawerColumns(o.count, o.width);
  const rows = Math.max(...columns);
  const secH = sectionHeight({ count: o.count, width: o.width, innerW: o.innerW, depth: o.depth, yBottom: o.yBottom, yTop: o.yTop, shares: o.shares, rowIn: o.rowIn }, rows);
  // A shared section sits at the top on its own floor, or (atFoot) on the carcase bottom under its own cap.
  const foot = o.shares && !!o.atFoot;
  const y0 = foot ? o.yBottom : o.yTop - secH;
  const panels: Panel[] = [];
  if (o.shares && !foot) panels.push(panel("bottom", "Drawer bay bottom", o.x0, y0 - P, BACK_T, o.innerW, P, o.depth - BACK_T));
  if (foot) panels.push(panel("bottom", "Drawer bay top", o.x0, y0 + secH, BACK_T, o.innerW, P, o.depth - BACK_T));
  const cols = columns.length;
  const colW = (o.innerW - (cols - 1) * P) / cols;
  for (let k = 1; k < cols; k++) panels.push(panel("divider", cols === 2 ? "Drawer bay divider" : `Drawer bay divider ${k}`, o.x0 + k * colW + (k - 1) * P, y0, BACK_T, P, secH, o.depth - BACK_T));
  // The box is as deep as the longest standard slide the inside depth takes, so the slide on the Buy list is the box's.
  // A box shallower than the shortest slide runs on its own wood runners, an 1/8" short of the back.
  const inside = o.depth - BACK_T;
  const runners = inside < SLIDE_LENGTHS_IN[0];
  const boxD = runners ? Math.floor((inside - 0.125) * 8) / 8 : slideForDepth(inside);
  const r8 = (n: number) => Math.round(n * 8) / 8;
  columns.forEach((m, k) => {
    const rowH = secH / m;
    const cx = o.x0 + k * (colW + P);
    for (let i = 0; i < m; i++) {
      // Side-mount slides take 1/2" a side; wood runners a 1/16" a side.
      const box = { boxW: r8(colW - (runners ? 0.125 : 1)), boxH: r8(rowH - 0.125), frontW: r8(colW - (runners ? 0.0625 : 0.25)) };
      const one = o.count === 1;
      const word = COLUMN_WORD(k, cols);
      const boxName = one ? "Drawer" : `${word}${word ? "drawer" : "Drawer"} ${i + 1}`;
      const frontName = one ? "Drawer front" : `${word}${word ? "drawer" : "Drawer"} front ${i + 1}`;
      const y = y0 + i * rowH;
      const z = o.depth - boxD;
      panels.push(panel("drawer", boxName, cx + (colW - box.boxW) / 2, y, z, box.boxW, box.boxH, boxD));
      panels.push(panel("rail", frontName, cx + (colW - box.frontW) / 2, y, o.depth - P, box.frontW, box.boxH, P));
    }
  });
  return { panels, y0, belowTop: o.shares && !foot ? y0 - P : null, aboveBottom: foot ? y0 + secH + P : null, columns };
}
