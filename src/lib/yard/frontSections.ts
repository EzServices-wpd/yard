import type { Panel } from "./types";
import { frontCue } from "./cueRules";
import { createId } from "@/lib/utils";
import { SLIDE_LENGTHS_IN, slideForDepth } from "./stockLook";
import { countGrid, frontBands, layoutDrawerCount, typedLayout, type FrontBand } from "./countGrid";
import { closetShelfClearIn, SHELF_CLEAR_FLOOR_IN } from "./shelfClear";
import { typedHeadNoun } from "./headNoun";
import { perBankDrawerEach, perBankDrawerPhrase } from "./fittedShared";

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

/** A drawer bank beside hinged doors, named by side. Top and bottom rows are not sides. */
export type BankSide = "left" | "right" | "both";

/**
 * "3 drawers on the right", "left-side drawers", "drawers on both sides".
 * Null when the prompt never puts the drawers on a side.
 */
export function drawerBankSide(text: string): BankSide | null {
  const lower = text.toLowerCase();
  if (!/\bdrawers?\b/.test(lower)) return null;
  if (/\bdrawers?\s+(?:on|to|at)\s+(?:both|either|each)\s+sides?\b/.test(lower)) return "both";
  if (/\b(?:both|either|each)\s+sides?\s+(?:have|with)\s+(?:the\s+)?drawers?\b/.test(lower)) return "both";
  // "3 drawers per side" / "4 drawers a side" are banks on both sides. The count is per bank, not a total to split.
  if (/\bdrawers?\s+(?:per|a|each|either)\s+side\b/.test(lower)) return "both";
  const right = /\bdrawers?\s+(?:on|to|at)\s+the\s+right(?:\s+side)?\b|\bright[\s-]+side\s+drawers?\b/.test(lower);
  const left = /\bdrawers?\s+(?:on|to|at)\s+the\s+left(?:\s+side)?\b|\bleft[\s-]+side\s+drawers?\b/.test(lower);
  if (right && left) return "both";
  if (right) return "right";
  if (left) return "left";
  return null;
}

/**
 * Drawers in the center, doors on the left and the right.
 * "drawers in the middle and doors on each side", "center drawers with doors on each side".
 * Drawers on each side (a door bay in the middle) is the other layout.
 */
export function centerDrawerBay(text: string): boolean {
  const lower = text.toLowerCase();
  const drawersMiddle =
    /\bdrawers?\s+(?:in|at|on)\s+the\s+(?:middle|center|centre)\b/.test(lower) ||
    /\b(?:middle|center|centre)\s+drawers?\b/.test(lower);
  const doorsEachSide =
    /\bdoors?\s+(?:on|to|at)\s+(?:each|either|both)\s+(?:sides?|ends?)\b/.test(lower) ||
    /\bdoors?\s+(?:on|to|at)\s+the\s+(?:sides|ends|left\s+and\s+(?:the\s+)?right)\b/.test(lower) ||
    /\b(?:side|flanking)\s+doors?\b/.test(lower);
  return drawersMiddle && doorsEachSide;
}

const CENTER_COUNT = /\b(\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:(?:center|centre|middle)\s+drawers?|drawers?\s+(?:in|at|on)\s+the\s+(?:middle|center|centre))\b/;

/** The count typed on the center bank ("2 center drawers", "three drawers in the middle"). Null when none was typed. */
export function centerDrawerCount(text: string): number | null {
  const m = text.toLowerCase().match(CENTER_COUNT);
  if (!m) return null;
  const n = WORD_N[m[1]] ?? Number(m[1]);
  return n >= 1 && n <= 12 ? n : null;
}

/**
 * Upper (or top) doors over drawer banks on each side.
 * The side banks stay in the lower band. A full-height center door would drop "upper".
 */
export function upperDoorsOverSideBanks(text: string): boolean {
  const bands = frontBands(text);
  if (!bands || perBankDrawerEach(text) == null || drawerBankSide(text) !== "both") return false;
  return bands.some((b) => b.kind === "door" && b.place === "top") && bands.some((b) => b.kind === "drawer" && b.place === "bottom");
}

export type OpeningZone = { x: number; w: number; doors: number; drawers: number };

const BANK_MIN = 11;
const BANK_AIM = 14;
const BANK_MAX = 16;
/** A hinged door narrower than this is a strip, not a door. */
const LEAF_MIN = 10.5;
/** Narrower than this a hinged leaf cannot carry a hinge and a pull. */
const LEAF_FLOOR = 6;
/** A door beside a center drawer bank is a real door, not a strip flanking the bank. */
const CENTER_LEAF_MIN = 9;

/**
 * Place the drawer bank(s) first, then give every remaining inch of the opening to the door bay.
 * Each bank stays a real drawer (about 11–16") and neither the bank nor the door bay is left wider
 * than `spanLimit`, so the sheet does not need a filler stile inside the doors.
 * The last zone absorbs rounding so the zones tile the opening.
 */
export function mixedFrontZones(
  innerX: number,
  innerW: number,
  doorN: number,
  drawerN: number,
  side: BankSide,
  spanLimit: number,
  place: "sides" | "center" = "sides",
): OpeningZone[] {
  const r8 = (n: number) => Math.round(n * 8) / 8;
  if (place === "center") {
    // One drawer stack in the middle, a door bay on each side. The last bay absorbs rounding.
    const leftDoors = Math.ceil(doorN / 2);
    const rightDoors = doorN - leftDoors;
    if (leftDoors < 1 || rightDoors < 1 || drawerN < 1) return [{ x: innerX, w: innerW, doors: doorN, drawers: drawerN }];
    const gaps = 2 * P;
    const limit = spanLimit > 0 ? spanLimit : innerW;
    // Each leaf stays a real door (9", as the side layout asks); narrower, the caller stacks the drawers and says so.
    const doorNeed = doorN * CENTER_LEAF_MIN;
    let bank = Math.min(BANK_MAX, Math.max(BANK_MIN, BANK_AIM));
    if (bank > limit) bank = limit;
    if (innerW - bank - gaps < doorNeed) bank = innerW - gaps - doorNeed;
    // 8" still cuts a real drawer box. Narrower than that, the caller keeps one opening and says so.
    if (bank < 8) return [{ x: innerX, w: innerW, doors: doorN, drawers: drawerN }];
    const bankR = r8(bank);
    const leftW = r8(((innerW - bankR - gaps) * leftDoors) / doorN);
    const rightLeaf = (innerW - bankR - gaps - leftW) / rightDoors;
    if (leftW / leftDoors < CENTER_LEAF_MIN - 1e-6 || rightLeaf < CENTER_LEAF_MIN - 1e-6) return [{ x: innerX, w: innerW, doors: doorN, drawers: drawerN }];
    const parts = [
      { doors: leftDoors, drawers: 0, w: leftW },
      { doors: 0, drawers: drawerN, w: bankR },
      { doors: rightDoors, drawers: 0, w: 0 },
    ];
    let x = innerX;
    return parts.map((part, i) => {
      const last = i === parts.length - 1;
      const w = last ? r8(innerX + innerW - x) : part.w;
      const zone = { x, w, doors: part.doors, drawers: part.drawers };
      x += w + (last ? 0 : P);
      return zone;
    });
  }
  const leftN = side === "right" ? 0 : side === "left" ? drawerN : Math.ceil(drawerN / 2);
  const rightN = side === "left" ? 0 : drawerN - leftN;
  const banks = (leftN > 0 ? 1 : 0) + (rightN > 0 ? 1 : 0);
  if (banks === 0 || doorN < 1) return [{ x: innerX, w: innerW, doors: doorN, drawers: drawerN }];
  const gaps = banks * P;
  const limit = spanLimit > 0 ? spanLimit : innerW;
  let bank = (innerW - gaps - Math.max(14, doorN * LEAF_MIN)) / banks;
  bank = Math.min(BANK_MAX, Math.max(BANK_MIN, Math.min(BANK_AIM, bank)));
  let doorBay = innerW - banks * bank - gaps;
  if (doorBay < doorN * 9) {
    bank = Math.max(8, (innerW - gaps - doorN * 9) / banks);
    doorBay = innerW - banks * bank - gaps;
  }
  if (doorBay > limit) {
    doorBay = limit;
    bank = (innerW - gaps - doorBay) / banks;
  }
  if (bank > limit) bank = limit;
  const bankR = r8(Math.max(P, bank));
  const doorR = r8(Math.max(P, innerW - banks * bankR - gaps));
  // The opening is too narrow for a bank beside these doors: no leaf may come out a strip.
  // The caller keeps the layout it had without a named side.
  if ((doorR - (doorN - 1) * 0.125) / doorN < LEAF_FLOOR) return [{ x: innerX, w: innerW, doors: doorN, drawers: drawerN }];
  const parts: { doors: number; drawers: number; w: number }[] = [];
  if (leftN > 0) parts.push({ doors: 0, drawers: leftN, w: bankR });
  parts.push({ doors: doorN, drawers: 0, w: doorR });
  if (rightN > 0) parts.push({ doors: 0, drawers: rightN, w: bankR });
  let x = innerX;
  return parts.map((part, i) => {
    const last = i === parts.length - 1;
    const w = last ? r8(innerX + innerW - x) : part.w;
    const zone = { x, w, doors: part.doors, drawers: part.drawers };
    x += w + (last ? 0 : P);
    return zone;
  });
}

/** The ask names drawers (and does not take them away). */
export const asksDrawers = (lower: string) => /\bdrawers?\b/.test(lower) && !isNoDrawersPrompt(lower);
/** The ask names doors (and does not take them away). */
export const asksDoors = (lower: string) => /\bdoors?\b/.test(lower) && !isNoDoorsPrompt(lower);

const WORD_N: Record<string, number> = { a: 1, an: 1, one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

export { perBankDrawerEach, perBankDrawerPhrase } from "./fittedShared";

/** The shortest drawer box shopPlural.drawerBoxFromOpening will cut. Under this, the 1/8" gaps crush. */
const DRAWER_BOX_FLOOR_IN = 3;

/**
 * How many of `count` stacked drawers fit in `clear` inches with each box at least 3" before the 1/8" gap.
 * A shared section (doors under the bank) uses the same height drawerSection gives a shared stack.
 * At least one drawer is kept so the ask is never dropped to none.
 */
export function drawerRowsThatFit(count: number, clear: number, shares = false): number {
  let n = Math.max(1, Math.round(count));
  if (!(clear > 0.125)) return n;
  const rawBox = (k: number) => {
    const sec = shares ? Math.min(clear / 2, k * SHARED_DRAWER_ROW_IN) : clear;
    return sec / k - 0.125;
  };
  while (n > 1 && rawBox(n) < DRAWER_BOX_FLOOR_IN - 1e-6) n -= 1;
  return n;
}

/** "1 drawer" or "N drawers". A count of 1 is singular. */
function drawerWord(n: number): string {
  const c = Math.round(Math.abs(n));
  return `${c} drawer${c === 1 ? "" : "s"}`;
}

/** A count this note wrote ("1 drawers", "2 drawer") agrees with the noun. Words the person typed ("one drawer") stay. */
function agreeCountPhrase(phrase: string): string {
  return phrase.replace(/\b1\s+drawers\b/g, "1 drawer").replace(/\b([2-9]|1[0-2])\s+drawer\b(?!s)/g, "$1 drawers");
}

/** One drawer stack clamped to the height. The count it names is the count the model built. */
export function drawerHeightNote(phrase: string, fit: number): string {
  const said = agreeCountPhrase(phrase);
  return `You asked for ${said}. This height fits ${drawerWord(fit)}, so ${drawerWord(fit)} ${fit === 1 ? "is" : "are"} built.`;
}

/** The clamp note. It quotes the ask, so a count checker does not also say the built total was the ask. */
export function sideBankHeightNote(phrase: string, fit: number): string {
  const built = fit * 2;
  const said = agreeCountPhrase(phrase);
  return `You asked for ${said}. This height fits ${drawerWord(fit)} in each bank, so ${drawerWord(built)} ${built === 1 ? "is" : "are"} built.`;
}

/** The drawer count the ask names: "3 drawers", "two drawers", "a drawer"; bare "drawers" is two, "drawer" one.
 * "N drawers on each side" is N per bank, so the total is 2N. */
export function askedDrawerCount(lower: string, fits?: (cols: number, rows: number) => boolean): number {
  if (!asksDrawers(lower)) return 0;
  const each = perBankDrawerEach(lower);
  if (each != null) return each * 2;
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
  const noun = typedHeadNoun(prompt);
  // "chest of drawers" heads on "drawers": never call the case a drawer or a door.
  const head = noun && !/^(?:drawers?|doors?)$/.test(noun) ? noun : "build";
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
export function drawerSection(o: { x0: number; innerW: number; yBottom: number; yTop: number; depth: number; count: number; width: number; shares: boolean; rowIn?: number; atFoot?: boolean; columns?: number; serial?: { n: number }; heightIn?: number }): DrawerSection {
  const fromPrompt = o.columns == null ? layoutColumns({ count: o.count, width: o.width, innerW: o.innerW, depth: o.depth, yBottom: o.yBottom, yTop: o.yTop, shares: o.shares, rowIn: o.rowIn }) : 0;
  const forced = o.columns != null && o.columns >= 1 ? Math.max(1, Math.min(o.count, Math.round(o.columns))) : fromPrompt;
  const columns = forced ? splitCount(o.count, forced) : drawerColumns(o.count, o.width);
  const rows = Math.max(...columns);
  const clear = o.yTop - o.yBottom;
  const natural = sectionHeight({ count: o.count, width: o.width, innerW: o.innerW, depth: o.depth, yBottom: o.yBottom, yTop: o.yTop, shares: o.shares, rowIn: o.rowIn }, rows);
  const secH = o.heightIn != null ? Math.round(Math.min(o.heightIn, Math.max(clear, 0)) * 8) / 8 : natural;
  // A shared section sits at the top on its own floor, or (atFoot) on the carcase bottom under its own cap.
  // A span that does not rise never cuts a 0" or negative drawer.
  const foot = o.shares && !!o.atFoot;
  const y0 = foot ? o.yBottom : o.yTop - secH;
  if (!(secH > 0.125) || !(clear > 0.125)) return { panels: [], y0: o.yBottom, belowTop: null, aboveBottom: null, columns: [] };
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
      if (!(box.boxH > 0) || !(box.boxW > 0) || !(box.frontW > 0)) continue;
      const serialN = o.serial ? ++o.serial.n : 0;
      const one = o.count === 1;
      const word = COLUMN_WORD(k, cols);
      const boxName = serialN ? `Drawer ${serialN}` : one ? "Drawer" : `${word}${word ? "drawer" : "Drawer"} ${i + 1}`;
      const frontName = serialN ? `Drawer front ${serialN}` : one ? "Drawer front" : `${word}${word ? "drawer" : "Drawer"} front ${i + 1}`;
      const y = y0 + i * rowH;
      const z = o.depth - boxD;
      panels.push(panel("drawer", boxName, cx + (colW - box.boxW) / 2, y, z, box.boxW, box.boxH, boxD));
      panels.push(panel("rail", frontName, cx + (colW - box.frontW) / 2, y, o.depth - P, box.frontW, box.boxH, P));
    }
  });
  return { panels, y0, belowTop: o.shares && !foot ? y0 - P : null, aboveBottom: foot ? y0 + secH + P : null, columns };
}

/** A full-height bay wall stops at a drawer-row floor or cap instead of running through it. */
export function seatDrawerBayWalls(panels: Panel[]): void {
  const crosses = (a: Panel, b: Panel) =>
    Math.min(a.position.x + a.size.width, b.position.x + b.size.width) - Math.max(a.position.x, b.position.x) > 0.05 &&
    Math.min(a.position.y + a.size.height, b.position.y + b.size.height) - Math.max(a.position.y, b.position.y) > 0.05 &&
    Math.min(a.position.z + a.size.depth, b.position.z + b.size.depth) - Math.max(a.position.z, b.position.z) > 0.05;
  const floors = panels.filter((p) => p.name === "Drawer bay bottom");
  const caps = panels.filter((p) => p.name === "Drawer bay top");
  for (const div of panels) {
    if (div.type !== "divider" || /drawer bay divider/i.test(div.name)) continue;
    for (const floor of floors) {
      if (!crosses(div, floor)) continue;
      const end = floor.position.y;
      if (div.position.y < end - 0.05 && div.position.y + div.size.height > end + 0.05) {
        div.size = { ...div.size, height: Math.max(0.5, end - div.position.y) };
      }
    }
    for (const cap of caps) {
      if (!crosses(div, cap)) continue;
      const start = cap.position.y + cap.size.height;
      const divTop = div.position.y + div.size.height;
      if (div.position.y < start - 0.05 && divTop > start + 0.05) {
        div.size = { ...div.size, height: Math.max(0.5, divTop - start) };
        div.position = { ...div.position, y: start };
      }
    }
  }
  // A wall that still runs through a drawer (a stacked lower band has no cap to stop on) comes out:
  // that band's own drawer dividers carry the floor above it.
  const drawerParts = panels.filter((p) => p.type === "drawer");
  for (let i = panels.length - 1; i >= 0; i--) {
    const div = panels[i];
    if (div.type !== "divider" || /drawer bay divider/i.test(div.name)) continue;
    if (drawerParts.some((d) => crosses(div, d))) panels.splice(i, 1);
  }
}

export type BandedDrawers = {
  panels: Panel[];
  y0: number | null;
  belowTop: number | null;
  aboveBottom: number | null;
  /** Drawers occupy the whole front, so doors and shelves have no opening of their own. */
  fills: boolean;
  /** Door leaves belong above the drawer band. */
  doorsAbove: boolean;
  /** A height clamp, or a zone the carcass could not stack. */
  note?: string | null;
};

function fittingCols(count: number, box: SectionBox, want: number): number | null {
  for (let c = Math.min(count, Math.max(1, want)); c >= 1; c--) {
    if (columnsFit({ ...box, count }, c)) return c;
  }
  return null;
}

function chooseCols(band: { row: boolean; cols?: number }, count: number, box: SectionBox): number {
  const want = band.cols ?? (band.row ? count : drawerColumns(count, box.width).length);
  return fittingCols(count, box, want) ?? 1;
}

/**
 * Columns that split a lower band's count evenly when the width split does not (3 drawers in 2 columns is 2 + 1).
 * The fewest columns past the width split that divide the count and still make real drawers; null keeps the width split.
 */
function evenCols(band: { row: boolean; cols?: number }, count: number, box: SectionBox): number | null {
  if (band.cols != null || band.row) return null;
  const want = drawerColumns(count, box.width).length;
  if (count % want === 0) return null;
  for (let c = want + 1; c <= count; c++) if (count % c === 0 && columnsFit({ ...box, count }, c)) return c;
  return null;
}

/** Even columns for an unplaced drawer count in a foot bank (a hutch base under its upper doors), or null for the width split. */
export function evenBankCols(count: number, box: { width: number; innerW: number; depth: number; yBottom: number; yTop: number; rowIn?: number }): number | null {
  return evenCols({ row: false }, count, { ...box, count, shares: true });
}

function bandCount(band: FrontBand, other: FrontBand | undefined, fallback: number): number {
  if (band.count != null) return band.count;
  if (other?.count != null && fallback > other.count) return fallback - other.count;
  return Math.max(1, fallback);
}

/** Door panel aim and floor. doorRise takes 1/16" off each end, so the opening is the panel plus 1/8". */
const DOOR_PANEL_AIM = 10;
const DOOR_PANEL_FLOOR = 8;
const DOOR_REVEAL = 1 / 8;
/** Box floor plus the 1/8" the drawer section leaves between rows. */
const DRAWER_PITCH = DRAWER_BOX_FLOOR_IN + 0.125;

/**
 * Height of a drawer bank at the foot, under a door zone.
 * Keeps the historical half-height when it already leaves a 10" door and 3" boxes.
 * Otherwise the tallest bank that still does, or fewer drawers, or null when even one
 * drawer and an 8" door do not fit.
 */
function planFootBank(
  clear: number,
  asked: number,
  colsFor: (n: number) => number,
  colsMore: (n: number) => number[] = () => [],
): { count: number; cols: number; secH: number } | null {
  const tryCols = (n: number, panel: number, cols: number, wider: boolean) => {
    const split = splitCount(n, cols);
    const rows = Math.max(...split);
    const lo = rows * DRAWER_PITCH;
    const hi = clear - (panel + DOOR_REVEAL);
    if (!(lo <= hi + 1e-6)) return null;
    const hist = Math.round(Math.min(clear / 2, rows * SHARED_DRAWER_ROW_IN) * 8) / 8;
    let secH = hist >= lo - 1e-6 && hist <= hi + 1e-6 ? hist : Math.min(hi, Math.max(lo, rows * SHARED_DRAWER_ROW_IN));
    secH = Math.round(secH * 8) / 8;
    if (secH > hi + 1e-9) secH = Math.floor((hi + 1e-9) * 8) / 8;
    if (secH + 1e-9 < lo) return null;
    if (secH / rows - 0.125 < DRAWER_BOX_FLOOR_IN - 1e-6) return null;
    if (clear - secH - DOOR_REVEAL < panel - 1e-6) return null;
    // A column with fewer drawers has the taller fronts; a wider split never makes one past the row cap.
    if (wider && secH / Math.min(...split) - 0.125 > DRAWER_ROW_MAX_IN + 1e-6) return null;
    return { count: n, cols, secH };
  };
  // The usual columns first. A count the height cannot stack in them may still fit in more, narrower columns.
  const tryN = (n: number, panel: number) => {
    if (!(clear > 0) || n < 1) return null;
    const base = Math.max(1, colsFor(n));
    const hit = tryCols(n, panel, base, false);
    if (hit) return hit;
    for (const c of colsMore(n)) {
      if (c <= base || c > n) continue;
      const wide = tryCols(n, panel, c, true);
      if (wide) return wide;
    }
    return null;
  };
  for (const panel of [DOOR_PANEL_AIM, DOOR_PANEL_FLOOR]) {
    const hit = tryN(asked, panel);
    if (hit) return hit;
  }
  for (let n = asked - 1; n >= 1; n--) {
    for (const panel of [DOOR_PANEL_AIM, DOOR_PANEL_FLOOR]) {
      const hit = tryN(n, panel);
      if (hit) return hit;
    }
  }
  return null;
}

/** How many of the asked drawers the full opening holds with each box at least 3", and in how many columns. */
function fullDrawerCount(
  clear: number,
  asked: number,
  colsFor: (n: number) => number,
  colsMore: (n: number) => number[] = () => [],
): { count: number; cols: number } {
  if (!(clear > 0)) return { count: 0, cols: 1 };
  for (let n = asked; n >= 1; n--) {
    for (const c of [Math.max(1, colsFor(n)), ...colsMore(n).filter((x) => x <= n)]) {
      const split = splitCount(n, c);
      if (clear / Math.max(...split) - 0.125 >= DRAWER_BOX_FLOOR_IN - 1e-6) return { count: n, cols: c };
    }
  }
  return { count: 0, cols: 1 };
}

function stackFallbackNote(doorWords: string | undefined, drawerWords: string, fit: number): string {
  const asked = agreeCountPhrase(doorWords ? `${doorWords} and ${drawerWords}` : drawerWords);
  const off = doorWords ? " This height cannot stack doors over the drawers, so the doors are left off." : "";
  return `You asked for ${asked}.${off} This height fits ${drawerWord(fit)}, so ${drawerWord(fit)} ${fit === 1 ? "is" : "are"} built.`;
}

/**
 * Drawer bands a vertical place names, or null when the prompt names none.
 * A top row sits under the top on its own floor. A bottom row sits on the carcase bottom under its own cap.
 * Two bands stack: the top row on its floor, and the lower drawers in the opening under that floor.
 */
export function bandedDrawers(o: {
  prompt: string;
  x0: number;
  innerW: number;
  width: number;
  depth: number;
  yBottom: number;
  yTop: number;
  fallbackCount: number;
  doors: boolean;
  /** The top door band hangs on a section above this one (a hutch's upper), so the drawers here are not under it. */
  upperDoors?: boolean;
}): BandedDrawers | null {
  const bands = frontBands(o.prompt);
  if (!bands) return null;
  const drawers = bands.filter((b) => b.kind === "drawer");
  const top = drawers.find((b) => b.place === "top");
  const bot = drawers.find((b) => b.place === "bottom");
  if (!top && !bot) return null;
  const doorTop = !o.upperDoors && bands.some((b) => b.kind === "door" && b.place === "top");
  const span = (count: number, yBottom: number, yTop: number, shares: boolean, rowIn?: number): SectionBox => ({
    count, width: o.width, innerW: o.innerW, depth: o.depth, yBottom, yTop, shares, rowIn,
  });
  const place = (count: number, yBottom: number, yTop: number, shares: boolean, columns: number, atFoot: boolean, serial?: { n: number }, rowIn?: number, heightIn?: number) =>
    drawerSection({
      x0: o.x0, innerW: o.innerW, yBottom, yTop, depth: o.depth, count, width: o.width, shares, rowIn, atFoot, columns, serial, heightIn,
    });

  if (top && bot) {
    const topN = bandCount(top, bot, o.fallbackCount);
    const botN = bandCount(bot, top, o.fallbackCount);
    const serial = { n: 0 };
    const topCols = chooseCols(top, topN, span(topN, o.yBottom, o.yTop, true, SHARED_DRAWER_ROW_IN));
    const topSec = place(topN, o.yBottom, o.yTop, true, topCols, false, serial, SHARED_DRAWER_ROW_IN);
    const yTop = topSec.belowTop ?? o.yTop;
    // Fill the opening under the top row when every front stays a real drawer. A wide case cannot
    // hold a full-width stack, so the lower count becomes one row at the foot, no wider than one column.
    const fillCols = bot.row ? null : fittingCols(botN, span(botN, o.yBottom, yTop, false), bot.cols ?? drawerColumns(botN, o.width).length);
    const botSec = fillCols != null
      ? place(botN, o.yBottom, yTop, false, fillCols, false, serial)
      : place(botN, o.yBottom, yTop, true, fittingCols(botN, span(botN, o.yBottom, yTop, true, DRAWER_ROW_MAX_IN), botN) ?? chooseCols(bot, botN, span(botN, o.yBottom, yTop, true, DRAWER_ROW_MAX_IN)), true, serial, DRAWER_ROW_MAX_IN);
    return { panels: [...topSec.panels, ...botSec.panels], y0: topSec.y0, belowTop: null, aboveBottom: null, fills: true, doorsAbove: false };
  }

  if (top) {
    const n = bandCount(top, undefined, o.fallbackCount);
    const shares = top.row || o.doors || drawersTooTallToFill(n, o.width, o.yTop - o.yBottom);
    const cols = chooseCols(top, n, span(n, o.yBottom, o.yTop, shares));
    const sec = place(n, o.yBottom, o.yTop, shares, cols, false);
    return { panels: sec.panels, y0: sec.y0, belowTop: sec.belowTop, aboveBottom: null, fills: sec.belowTop == null, doorsAbove: false };
  }

  const asked = bandCount(bot!, undefined, o.fallbackCount);
  const doorsOver = o.doors || doorTop;
  const colsFor = (n: number) => evenCols(bot!, n, span(n, o.yBottom, o.yTop, true)) ?? chooseCols(bot!, n, span(n, o.yBottom, o.yTop, true));
  if (!doorsOver) {
    // "N drawers on each side" under a hutch's upper doors: N in each of two columns at the foot of the base.
    const each = o.upperDoors && drawerBankSide(o.prompt) === "both" && (o.width - 3 * P) / 2 <= DRAWER_COLUMN_MAX_IN + 1e-6 ? perBankDrawerEach(o.prompt) : null;
    const n = each != null ? each * 2 : asked;
    const cols = each != null ? 2 : colsFor(asked);
    const sec = place(n, o.yBottom, o.yTop, true, cols, true);
    return { panels: sec.panels, y0: sec.y0, belowTop: null, aboveBottom: sec.aboveBottom, fills: false, doorsAbove: false };
  }
  // "N drawers on each side" under an upper door band: N in each lower bank, doors across the band above both.
  const eachSide = perBankDrawerEach(o.prompt);
  if (eachSide != null && drawerBankSide(o.prompt) === "both" && doorTop && (o.width - 3 * P) / 2 <= DRAWER_COLUMN_MAX_IN + 1e-6) {
    const planned = planFootBank(o.yTop - o.yBottom, eachSide, () => 1);
    if (planned) {
      const sec = place(planned.count * 2, o.yBottom, o.yTop, true, 2, true, undefined, undefined, planned.secH);
      const phrase = perBankDrawerPhrase(o.prompt) ?? `${eachSide} ${eachSide === 1 ? "drawer" : "drawers"} on each side`;
      const note = planned.count < eachSide ? sideBankHeightNote(phrase, planned.count) : null;
      return { panels: sec.panels, y0: sec.y0, belowTop: null, aboveBottom: sec.aboveBottom, fills: false, doorsAbove: true, note };
    }
  }
  const clear = o.yTop - o.yBottom;
  // Narrower columns than the usual split, only where a box stays a real drawer width.
  const colsMore = (n: number) => (bot!.cols != null || bot!.row ? [] : Array.from({ length: n }, (_, i) => i + 1).filter((c) => drawerGridFits(c, o.width, o.depth)));
  const plan = planFootBank(clear, asked, colsFor, colsMore);
  if (plan) {
    const sec = place(plan.count, o.yBottom, o.yTop, true, plan.cols, true, undefined, undefined, plan.secH);
    const note = plan.count < asked ? drawerHeightNote(bot!.words, plan.count) : null;
    return { panels: sec.panels, y0: sec.y0, belowTop: null, aboveBottom: sec.aboveBottom, fills: false, doorsAbove: true, note };
  }
  // The opening cannot hold a drawer bank and a door. Drawers take the whole front when they fit; the note says the doors are left off.
  const full = fullDrawerCount(clear, asked, colsFor, colsMore);
  const fit = full.count;
  const doorWords = bands.find((b) => b.kind === "door" && b.place === "top")?.words;
  const note = stackFallbackNote(doorWords, bot!.words, fit);
  if (fit >= 1) {
    const sec = place(fit, o.yBottom, o.yTop, false, full.cols, false);
    return { panels: sec.panels, y0: sec.y0, belowTop: null, aboveBottom: null, fills: true, doorsAbove: false, note };
  }
  return { panels: [], y0: null, belowTop: null, aboveBottom: null, fills: false, doorsAbove: false, note };
}

function frontRows(panels: { name: string; position: { y: number } }[]): { y: number; n: number }[] {
  const map = new Map<number, number>();
  for (const f of panels) {
    const y = Math.round(f.position.y * 2) / 2;
    map.set(y, (map.get(y) ?? 0) + 1);
  }
  return [...map.entries()].map(([y, n]) => ({ y, n })).sort((a, b) => a.y - b.y);
}

/** True when every drawer front is above every door, false when below, null when they share a height or one is missing. */
function drawersAboveDoors(fronts: { position: { y: number }; size: { height: number } }[], doors: { position: { y: number }; size: { height: number } }[]): boolean | null {
  if (!fronts.length || !doors.length) return null;
  const lowF = Math.min(...fronts.map((f) => f.position.y));
  const highF = Math.max(...fronts.map((f) => f.position.y + f.size.height));
  const lowD = Math.min(...doors.map((d) => d.position.y));
  const highD = Math.max(...doors.map((d) => d.position.y + d.size.height));
  if (lowF >= highD - 0.6) return true;
  if (lowD >= highF - 0.6) return false;
  return null;
}

function caseEdges(project: { panels: { type: string; name: string; position: { y: number }; size: { height: number } }[] }): { top?: number; bottom: number } {
  const tops = project.panels.filter((p) => p.type === "top" || p.type === "counter");
  const bottoms = project.panels.filter((p) => p.type === "bottom");
  const top = tops.length ? Math.max(...tops.map((p) => p.position.y)) : undefined;
  const bottom = bottoms.length ? Math.min(...bottoms.map((p) => p.position.y + p.size.height)) : 0;
  return { top, bottom };
}

function bandsHonored(
  project: { panels: { type: string; name: string; position: { x: number; y: number }; size: { height: number } }[] },
  bands: FrontBand[],
): boolean {
  const fronts = project.panels.filter((x) => /drawer front/i.test(x.name));
  const doors = project.panels.filter((x) => x.type === "door");
  const hasDrawerBand = bands.some((b) => b.kind === "drawer");
  // "2 rows of 3 drawers below": that band's own fronts keep the typed rows and columns.
  const gridOk = (b: FrontBand) => {
    if (b.rows == null && b.cols == null) return true;
    const all = frontRows(fronts);
    const hiY = all.length ? all[all.length - 1].y : null;
    const split = bands.filter((x) => x.kind === "drawer").length > 1 && hiY != null;
    const own = split ? fronts.filter((f) => (Math.round(f.position.y * 2) / 2 === hiY) === (b.place === "top")) : fronts;
    const nRows = frontRows(own).length;
    const nCols = new Set(own.map((f) => Math.round(f.position.x))).size;
    return (b.rows == null || nRows === b.rows) && (b.cols == null || nCols === b.cols);
  };
  if (!bands.every(gridOk)) return false;
  // Drawers "below" / "underneath" with nothing else placed hang under the top: any drawer honors it.
  // Drawers "below" in a build that also has doors still have to sit under those doors.
  if (bands.every((b) => b.relative && b.kind === "drawer") && !doors.length) {
    return fronts.length > 0 && bands.every((b) => b.count == null || fronts.length === b.count);
  }
  if (!hasDrawerBand) {
    // Door rows alone: the doors stop short of the other end of the case.
    if (!doors.length) return false;
    const e = caseEdges(project);
    const lowD = Math.min(...doors.map((d) => d.position.y));
    const highD = Math.max(...doors.map((d) => d.position.y + d.size.height));
    const doorTop = bands.some((b) => b.place === "top");
    const doorBot = bands.some((b) => b.place === "bottom");
    // Doors on top and bottom: one set closes the foot and stops short of the top, the other the reverse.
    if (doorTop && doorBot) {
      if (e.top == null) return false;
      const low = doors.some((d) => d.position.y - e.bottom < 3 && e.top! - (d.position.y + d.size.height) > 3);
      const high = doors.some((d) => d.position.y - e.bottom > 3 && e.top! - (d.position.y + d.size.height) < 3);
      return low && high;
    }
    if (doorBot && !(e.top != null && e.top - highD > 3)) return false;
    if (doorTop && !(lowD - e.bottom > 3)) return false;
    return true;
  }
  if (!fronts.length) return false;
  const rows = frontRows(fronts);
  const drawers = bands.filter((b) => b.kind === "drawer");
  const top = drawers.find((b) => b.place === "top");
  const bot = drawers.find((b) => b.place === "bottom");
  const doorTop = bands.some((b) => b.kind === "door" && b.place === "top");
  const doorBot = bands.some((b) => b.kind === "door" && b.place === "bottom");
  const above = drawersAboveDoors(fronts, doors);
  const edge = caseEdges(project);
  const lowY = Math.min(...fronts.map((f) => f.position.y));
  const highY = Math.max(...fronts.map((f) => f.position.y + f.size.height));
  const gapBelow = lowY - edge.bottom > 3;
  const gapAbove = edge.top != null && edge.top - highY > 3;
  const reachesTop = edge.top != null && edge.top - highY < 2.5;

  if (doorBot || doorTop) {
    if (!doors.length) return false;
  }
  if ((doorBot || (top && !bot && doors.length)) && above !== true) return false;
  if ((doorTop || (bot && !top && doors.length)) && above !== false) return false;

  if (top?.row) {
    const hi = rows[rows.length - 1];
    if (!hi) return false;
    if (top.count != null && hi.n !== top.count) return false;
    if (!bot && rows.length !== 1) return false;
    if (!bot && !doors.length && !gapBelow) return false;
    if (!bot && !reachesTop) return false;
  }
  if (bot?.row && !top) {
    if (rows.length !== 1) return false;
    if (bot.count != null && rows[0].n !== bot.count) return false;
    if (!doors.length && !gapAbove) return false;
  }
  if (top && bot) {
    if (top.count != null && bot.count != null && fronts.length !== top.count + bot.count) return false;
    if (top.count != null && rows[rows.length - 1]?.n !== top.count && top.row) return false;
    if (bot.count != null && fronts.length - (top.row ? rows[rows.length - 1]?.n ?? 0 : 0) !== bot.count && top.row) return false;
  }
  if (top && !top.row && !bot) {
    if (top.count != null && fronts.length !== top.count) return false;
    if (!reachesTop) return false;
  }
  if (bot && !bot.row && !top) {
    // Fewer drawers still sitting under the doors is the lower band; the height note names the count.
    if (bot.count != null && fronts.length !== bot.count && above !== false) return false;
    if (!gapAbove && !doors.length) return false;
  }
  return true;
}

function describeFront(project: { panels: { type: string; name: string; position: { x: number; y: number }; size: { height: number } }[] }): string {
  const fronts = project.panels.filter((x) => /drawer front/i.test(x.name));
  const doors = project.panels.filter((x) => x.type === "door");
  const cols = new Set(fronts.map((f) => Math.round(f.position.x))).size;
  const rows = frontRows(fronts).length;
  const above = drawersAboveDoors(fronts, doors);
  const where = above === true ? " above the doors" : above === false ? " below the doors" : doors.length && fronts.length ? " beside the doors" : "";
  const drawers = fronts.length
    ? `${fronts.length} drawer${fronts.length === 1 ? "" : "s"} in ${cols} column${cols === 1 ? "" : "s"} and ${rows} row${rows === 1 ? "" : "s"}${where}`
    : "no drawers";
  const e = caseEdges(project);
  const full = doors.length > 0 && e.top != null && doors.every((d) => d.position.y - e.bottom < 3 && e.top! - (d.position.y + d.size.height) < 3);
  const leaves = doors.length ? `${doors.length}${full ? " full-height" : ""} door${doors.length === 1 ? "" : "s"}` : "no doors";
  return `${drawers} and ${leaves}`;
}

/**
 * How tall the enclosed section is when doors are asked on the bottom or the top and no drawers share the front.
 * The door closes this much of the case. A shelf at the cut leaves the rest open.
 */
export const PLACED_DOOR_ZONE_IN = 30;

/**
 * The opening a door-only place owns ("door on the bottom", "lower doors", "doors on top").
 * Null when drawers share the front, a count grid already placed the row, both ends are named,
 * or the case is too short to keep an open shelf past the door. y0/y1 are the same edges a
 * full-height door would use (the floor line and the top of the case).
 */
export function placedDoorOpening(
  prompt: string,
  y0: number,
  y1: number,
): { place: "top" | "bottom"; y0: number; y1: number; count?: number } | null {
  if (asksDrawers(prompt) || countGrid(prompt)) return null;
  const bands = frontBands(prompt);
  if (!bands) return null;
  const doors = bands.filter((b) => b.kind === "door");
  if (bands.some((b) => b.kind === "drawer") || doors.length !== 1) return null;
  const zone = PLACED_DOOR_ZONE_IN;
  // The shelf that closes the zone, plus one open bay past it.
  if (y1 - y0 < zone + P + SHELF_CLEAR_FLOOR_IN + P) return null;
  const place = doors[0].place;
  const count = doors[0].count;
  const counted = count != null ? { count } : {};
  if (place === "bottom") return { place, y0, y1: y0 + zone, ...counted };
  return { place, y0: y1 - zone, y1, ...counted };
}

/**
 * Shelf lines for a door-only zone: the cap at the cut, then shelves in the open part at the
 * closet shelf clear. A typed count that does not fit the open part also fills the closed part,
 * split by room, never under the shelf clear floor. Null when the open part past the cap cannot
 * keep one opening at the closet shelf clear (the doors stay full height and the place note says so).
 * inner0/inner1 are the floor of the interior and the underside of the top.
 */
export function placedDoorShelfYs(
  zone: { place: "top" | "bottom"; y0: number; y1: number },
  inner0: number,
  inner1: number,
  count: number,
  typed: boolean,
): number[] | null {
  const cap = zone.place === "bottom" ? zone.y1 : zone.y0 - P;
  const open = zone.place === "bottom" ? [cap + P, inner1] : [inner0, cap];
  const closed = zone.place === "bottom" ? [inner0, cap] : [cap + P, inner1];
  const openRoom = open[1] - open[0];
  const closedRoom = closed[1] - closed[0];
  if (openRoom + 1e-6 < closetShelfClearIn() || closedRoom < P + 2) return null;
  const fit = (room: number, clear: number) => Math.max(0, Math.floor((room + 1e-6) / (P + Math.max(SHELF_CLEAR_FLOOR_IN, clear))) - 1);
  const extra = Math.max(0, count - 1);
  let inOpen = Math.min(extra, fit(openRoom, closetShelfClearIn()));
  let inClosed = 0;
  if (typed && inOpen < extra) {
    inOpen = Math.min(fit(openRoom, SHELF_CLEAR_FLOOR_IN), Math.round((extra * openRoom) / (openRoom + closedRoom)));
    inClosed = Math.min(fit(closedRoom, SHELF_CLEAR_FLOOR_IN), extra - inOpen);
    inOpen = Math.min(fit(openRoom, SHELF_CLEAR_FLOOR_IN), extra - inClosed);
  }
  const spread = (y0: number, y1: number, k: number) => Array.from({ length: k }, (_, i) => y0 + ((y1 - y0) * (i + 1)) / (k + 1));
  return [cap, ...spread(open[0], open[1], inOpen), ...spread(closed[0], closed[1], inClosed)].sort((a, b) => a - b);
}

/**
 * What the build did instead of a drawer/door place ("across the top", "below", "bottom row").
 * Null when the front follows those bands, or the prompt names none.
 */
export function ignoredBandNote(
  project: { panels: { type: string; name: string; position: { x: number; y: number }; size: { height: number } }[] },
  prompt: string,
): string | null {
  const bands = frontBands(prompt);
  if (!bands) return null;
  if (bandsHonored(project, bands)) return null;
  const noun = typedHeadNoun(prompt);
  // "chest of drawers" heads on "drawers": never call the case a drawer or a door.
  const head = noun && !/^(?:drawers?|doors?)$/.test(noun) ? noun : "build";
  return `You asked for ${bands.map((b) => b.words).join(" and ")}; this ${head} has ${describeFront(project)}.`;
}
