/**
 * A unitless "N by N" / "N x N" whose next word is a count noun is a grid count, not inches.
 * `triple()` (the fitted prompt size reader) and `unlabeledTriple` (the honesty twin) both
 * skip that span. Overall size is cells × cell size + the carcase stock those builders already use.
 */
import { BANK_DRAWER_ROW_IN } from "./frontSections";
import { P, spokenCubbyCount, spokenDrawerCount } from "./fittedShared";

/** Open cubby wall bay module: `Math.round(W / 12)` when nobody typed a count (`fittedBuild`). */
const CUBBY_BAY_IN = 12;
/** `SHELF_DEFAULT_CLEAR` in fittedBuilders: the opening a shelf grid uses when no cell size is typed. */
const SHELF_CELL_IN = 10;
/** The 1/4" back the open cubby wall already sets behind a cube opening. */
const CUBE_BACK_IN = 0.25;

export type GridFamily = "opening" | "drawer" | "shelf";

export type CountGrid = {
  cols: number;
  rows: number;
  /** The count noun as typed ("cubbies", "drawers"). */
  noun: string;
  family: GridFamily;
  /** Clear opening, inches. Typed ("12 inch cubes") or the family's existing cell module. */
  cell: number;
  /** A cube cell: depth is one cell plus the back the builder already adds. */
  cube: boolean;
  index: number;
  pairLength: number;
  width: number;
  height: number;
  depth?: number;
};

// Plurals are the count. A singular "shelf" is the board ("2 x 4 shelf"), not a grid of shelves.
// Doors are fronts, not cells: the open-cell builder cannot hang them, so "2 by 2 doors" is never a grid.
const NOUN =
  "cubbyholes|cubbyhole|cubbies|cubby|compartments|compartment|cubes|cube|drawers|drawer|shelves|bays|bay|cells|cell";
const PAIR = new RegExp(
  String.raw`(?<![\d./])(\d+)(?![\d.])(\s*(?:in(?:ch(?:es)?)?|ft|feet|foot|'|")?)(\s*)(x|×|by)(\s*)(\d+)(?![\d.])`,
  "gi",
);
const UNIT = /in(?:ch(?:es)?)?|ft|feet|foot|'|"/i;
const LUMBER_B = new Set([2, 3, 4, 6, 8, 10, 12]);

function familyOf(noun: string): GridFamily {
  if (/^drawers?$/.test(noun)) return "drawer";
  if (/^shel(?:f|ves)$/.test(noun)) return "shelf";
  return "opening";
}

/** A count noun in the prompt: the grid words, or a wine rack (bottles in columns and rows). */
function countNoun(src: string): string | null {
  const m = src.match(new RegExp(String.raw`\b(${NOUN})\b`, "i"));
  if (m) return m[1].toLowerCase();
  return /\bwine\s+racks?\b/i.test(src) ? "wine rack" : null;
}

function defaultCell(family: GridFamily): number {
  if (family === "drawer") return BANK_DRAWER_ROW_IN;
  if (family === "shelf") return SHELF_CELL_IN;
  return CUBBY_BAY_IN;
}

/** Compact lumber names ("2x4 drawers", "1x4") stay stock. A spaced "2 x 4 drawers" is a count. */
function compactLumber(raw: string, joiner: string, a: number, b: number): boolean {
  if (/\s/.test(raw) || !/^[x×]$/i.test(joiner)) return false;
  return (a === 1 || a === 2 || a === 4) && LUMBER_B.has(b);
}

function cellSize(text: string, family: GridFamily): { inches: number; cube: boolean } | null {
  const re = new RegExp(
    String.raw`(?<![\d./])(\d+(?:\.\d+)?)(?![\d.])\s*(?:in(?:ch(?:es)?)?|")\s+(${NOUN})\b`,
    "gi",
  );
  for (const m of text.matchAll(re)) {
    const noun = m[2].toLowerCase();
    if (familyOf(noun) !== family) continue;
    const inches = Number(m[1]);
    if (inches > 0 && inches <= 96) return { inches, cube: /^cubes?$/.test(noun) };
  }
  return null;
}

type Hit = { index: number; pairLength: number; a: number; b: number; noun: string; nounEnd: number };

/**
 * "3 across 2 tall cubbies" and "cubby shelf 3 across 4 high": a unitless number before
 * 'across' is columns, and the number before tall/high is rows. The count noun may come
 * before or after. A unit ("24 inches across") is a length, not this.
 */
const ACROSS = new RegExp(
  String.raw`(?<![\d./])(\d+)(?![\d.])\s+across\s+(\d+)(?![\d.])\s+(?:tall|high)\b`,
  "gi",
);

/** A grid count is small. A number past this on either side ("36 by 12 shelves") is a size in inches, as before. */
const MAX_GRID_COUNT = 6;

function hitOf(src: string, index: number, pairLength: number, a: number, b: number): Hit | null {
  if (!(a >= 1 && b >= 1) || a > MAX_GRID_COUNT || b > MAX_GRID_COUNT) return null;
  const rest = src.slice(index + pairLength);
  const nounM = rest.match(new RegExp(String.raw`^\s+(${NOUN})\b`, "i"));
  if (!nounM) return null;
  return {
    index,
    pairLength,
    a,
    b,
    noun: nounM[1].toLowerCase(),
    nounEnd: index + pairLength + nounM[0].length,
  };
}

/** A bare "13 inch" after the count noun is the cell, when nobody wrote "13 inch cells". */
function trailingCell(src: string, nounEnd: number): number | null {
  const m = src.slice(nounEnd).match(/^\s+(\d+(?:\.\d+)?)(?![\d.])\s*(?:in(?:ch(?:es)?)?|")(?!\s*(?:wide|width|tall|high|height|deep|depth|long|length)\b)/i);
  if (!m) return null;
  const inches = Number(m[1]);
  return inches > 0 && inches <= 96 ? inches : null;
}

function gridFrom(src: string, hit: Hit): CountGrid {
  const family = familyOf(hit.noun);
  const said = cellSize(src, family);
  const cell = said?.inches ?? trailingCell(src, hit.nounEnd) ?? defaultCell(family);
  const cube = /^cubes?$/.test(hit.noun) || !!said?.cube;
  // A board between every cell, plus the two outer walls. Drawer rows have no shelf between them, so the height adds only the top and the bottom.
  const width = hit.a * cell + (hit.a + 1) * P;
  const height = hit.b * cell + (family === "drawer" ? 2 : hit.b + 1) * P;
  return {
    cols: hit.a,
    rows: hit.b,
    noun: hit.noun,
    family,
    cell,
    cube,
    index: hit.index,
    pairLength: hit.pairLength,
    width,
    height,
    depth: cube ? cell + CUBE_BACK_IN : undefined,
  };
}

/**
 * The first unitless pair tied directly to a count noun, or null.
 * A unit on either number ("24 by 36 inch shelf") stays a size. A third number stays a triple.
 * "N across M tall" and "N across M high" are the same pair, noun before or after.
 * Compact lumber ("2x4 drawers") stays stock. A unit before "across" is a length, not a count.
 */
/**
 * The grid the carcase is built from. The unit carries it when the local parse ran.
 * A house brief keeps `cubbies` (often columns × rows) and drops `grid`; the prompt still says the grid.
 * Drawer grids stay on their own builder. An opening grid is still this grid when the unit has drawers
 * or doors: the count-grid builder puts those fronts in the grid's own cells.
 */
export function openingGridOf(
  unit:
    | { grid?: CountGrid | { cols: number; rows: number; cell: number; family: GridFamily }; drawersPerBank?: number; doors?: boolean }
    | undefined,
  prompt: string,
): { cols: number; rows: number; cell: number; family: GridFamily } | undefined {
  const onUnit = unit?.grid;
  if (onUnit && onUnit.family !== "drawer") return onUnit;
  if (onUnit) return undefined;
  const spoken = countGrid(prompt);
  if (!spoken || spoken.family === "drawer") return undefined;
  return { cols: spoken.cols, rows: spoken.rows, cell: spoken.cell, family: spoken.family };
}

export function countGrid(text: string): CountGrid | null {
  const src = text.replace(/×/g, "x");
  const hits: Hit[] = [];
  for (const m of src.matchAll(new RegExp(PAIR.source, "gi"))) {
    const a = Number(m[1]);
    const b = Number(m[6]);
    const joiner = m[4];
    if (UNIT.test(m[2] ?? "")) continue;
    const at = m.index ?? 0;
    const rest = src.slice(at + m[0].length);
    if (/^\s*(?:in(?:ch(?:es)?)?|ft|feet|foot|'|")/i.test(rest)) continue;
    if (/^\s*(?:x|×|by)\s*\d/i.test(rest)) continue;
    if (compactLumber(m[0], joiner, a, b)) continue;
    const hit = hitOf(src, at, m[0].length, a, b);
    if (hit) hits.push(hit);
  }
  for (const m of src.matchAll(new RegExp(ACROSS.source, "gi"))) {
    const at = m.index ?? 0;
    const a = Number(m[1]);
    const b = Number(m[2]);
    const direct = hitOf(src, at, m[0].length, a, b);
    if (direct) {
      hits.push(direct);
      continue;
    }
    // The noun may lead the count (cubby shelf 3 across 4 high, or a wine rack with the count first).
    // Only a noun that leads the pair: "bookshelf 3 across 4 high with 2 drawers" counts its own drawers.
    const noun = countNoun(src.slice(0, at));
    if (!noun || !(a >= 1 && b >= 1) || a > MAX_GRID_COUNT || b > MAX_GRID_COUNT) continue;
    hits.push({ index: at, pairLength: m[0].length, a, b, noun, nounEnd: at + m[0].length });
  }
  hits.sort((x, y) => x.index - y.index);
  return hits[0] ? gridFrom(src, hits[0]) : null;
}

/**
 * The prompt with a count-grid pair said as its cell count ("3 by 2 drawers" → "6 drawers"), for count readers.
 * A shelf grid keeps its words: its rows are shelf levels, not columns × rows of shelves.
 */
export function withGridAsCount(text: string): string {
  const g = countGrid(text);
  if (!g || g.family === "shelf") return text;
  return `${text.slice(0, g.index)}${g.cols * g.rows}${text.slice(g.index + g.pairLength)}`;
}

/** The prompt with a count-grid pair removed, so a size reader cannot take those numbers as inches. */
export function withoutCountGrid(text: string): string {
  const g = countGrid(text);
  if (!g) return text;
  return `${text.slice(0, g.index)} ${text.slice(g.index + g.pairLength)}`;
}

export type LayoutAxis = "columns" | "rows";
export type LayoutFamily = GridFamily | "door";

/**
 * A typed column or row count on a count noun ("9 drawers in 3 columns", "2 rows of 4 cubbies",
 * "3 columns of drawers", "rows of 3", "3 rows of 3 drawers", "three columns", "3 cols", "3 across").
 * The same noun list and unitless-number guard as `countGrid`. An "N by N" pair stays that reader.
 * A shelf "N rows" stays the tier reader. A number with a unit ("3 ft") is a size.
 * "R rows of C" and "C columns of R" are both axes. The drawer count is R × C when nobody also
 * typed a different total.
 */
export type TypedLayout = {
  cols?: number;
  rows?: number;
  /** Drawers or bays the phrase counts, when it states one ("9 drawers", "2 rows of 4"). */
  total?: number;
  noun: string;
  family: LayoutFamily;
  axis: LayoutAxis;
  /** The layout count as typed ("2 columns", "3 rows"). */
  words: string;
};

const LAYOUT_NOUN = `${NOUN}|doors?`;
const COUNT_WORD: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};
const NUM = String.raw`(?<![\d./])(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?![\d.])(?!\s*(?:in(?:ch(?:es)?)?|ft|feet|foot|'|"))`;
const AXIS = String.raw`columns?|cols?|rows?|across`;

function readNum(raw: string | undefined): number {
  if (!raw) return NaN;
  return COUNT_WORD[raw] ?? Number(raw);
}

function axisOf(word: string): LayoutAxis {
  return /^(?:col|across)/.test(word) ? "columns" : "rows";
}

function countWord(n: number, axis: LayoutAxis): string {
  const one = axis === "columns" ? "column" : "row";
  return `${n} ${n === 1 ? one : axis}`;
}

function layoutFamily(noun: string): LayoutFamily | null {
  if (/^doors?$/.test(noun)) return "door";
  const family = familyOf(noun);
  // "4 rows" of shelves is a tier count (spokenTierCount), not a bay grid.
  if (family === "shelf") return null;
  return family;
}

/** The furniture that is a drawer bank even when the word "drawers" is only implied. A bare chest is a lid. */
function implyNoun(src: string): string | null {
  if (/\b(?:dressers?|nightstands?|bureaus?|sideboards?|credenzas?|file\s+cabinets?|filing\s+cabinets?)\b/.test(src)) return "drawers";
  const named = src.match(new RegExp(String.raw`\b(${NOUN})\b`, "i"));
  if (!named) return null;
  const noun = named[1].toLowerCase();
  return familyOf(noun) === "shelf" ? null : noun;
}

type LayoutHit = {
  index: number;
  rank: number;
  cols?: number;
  rows?: number;
  total?: number;
  noun?: string;
  axis: LayoutAxis;
  words: string;
};

function take(n: number): boolean {
  return n >= 1 && n <= 12;
}

/** The typed column/row layout, or null when the prompt doesn't ask for one. */
export function typedLayout(text: string): TypedLayout | null {
  // "3 by 3 cubbies" is already a grid. A second reading would size it again.
  if (countGrid(text)) return null;
  const src = text.toLowerCase().replace(/×/g, "x");
  const hits: LayoutHit[] = [];
  const pair = new RegExp(String.raw`\b${NUM}\s+(${AXIS})\s+of\s+${NUM}(?:\s+(${LAYOUT_NOUN}))?\b`, "i").exec(src);
  if (pair) {
    const a = readNum(pair[1]);
    const b = readNum(pair[3]);
    const axis = axisOf(pair[2]);
    if (take(a) && take(b)) {
      hits.push({
        index: pair.index,
        rank: 4,
        cols: axis === "columns" ? a : b,
        rows: axis === "rows" ? a : b,
        total: a * b,
        noun: pair[4]?.toLowerCase(),
        axis,
        words: countWord(a, axis),
      });
    }
  }
  const counted = new RegExp(String.raw`\b${NUM}\s+(${LAYOUT_NOUN})\s+in\s+${NUM}\s+(${AXIS})\b`, "i").exec(src);
  if (counted) {
    const total = readNum(counted[1]);
    const n = readNum(counted[3]);
    const axis = axisOf(counted[4]);
    if (take(total) && take(n)) {
      hits.push({
        index: counted.index,
        rank: 3,
        cols: axis === "columns" ? n : Math.ceil(total / n),
        rows: axis === "rows" ? n : Math.ceil(total / n),
        total,
        noun: counted[2].toLowerCase(),
        axis,
        words: countWord(n, axis),
      });
    }
  }
  const ofNoun = new RegExp(String.raw`\b${NUM}\s+(${AXIS})\s+of\s+(${LAYOUT_NOUN})\b`, "i").exec(src);
  if (ofNoun) {
    const n = readNum(ofNoun[1]);
    const axis = axisOf(ofNoun[2]);
    if (take(n)) {
      hits.push({
        index: ofNoun.index,
        rank: 2,
        cols: axis === "columns" ? n : undefined,
        rows: axis === "rows" ? n : undefined,
        noun: ofNoun[3].toLowerCase(),
        axis,
        words: countWord(n, axis),
      });
    }
  }
  const inside = new RegExp(String.raw`\bin\s+${NUM}\s+(${AXIS})\b`, "i").exec(src);
  if (inside) {
    const n = readNum(inside[1]);
    const axis = axisOf(inside[2]);
    if (take(n)) {
      hits.push({
        index: inside.index,
        rank: 2,
        cols: axis === "columns" ? n : undefined,
        rows: axis === "rows" ? n : undefined,
        axis,
        words: countWord(n, axis),
      });
    }
  }
  const trailing = new RegExp(String.raw`\b(?:in\s+)?(${AXIS})\s+of\s+${NUM}(?:\s+(${LAYOUT_NOUN}))?\b`, "i").exec(src);
  if (trailing) {
    const n = readNum(trailing[2]);
    const axis = axisOf(trailing[1]);
    if (take(n)) {
      hits.push({
        index: trailing.index,
        rank: 1,
        cols: axis === "columns" ? n : undefined,
        rows: axis === "rows" ? n : undefined,
        noun: trailing[3]?.toLowerCase(),
        axis,
        words: countWord(n, axis),
      });
    }
  }
  const bare = new RegExp(String.raw`\b${NUM}\s+(${AXIS})\b`, "i").exec(src);
  if (bare) {
    const n = readNum(bare[1]);
    const axis = axisOf(bare[2]);
    if (take(n)) {
      hits.push({
        index: bare.index,
        rank: 0,
        cols: axis === "columns" ? n : undefined,
        rows: axis === "rows" ? n : undefined,
        axis,
        words: countWord(n, axis),
      });
    }
  }
  hits.sort((a, b) => b.rank - a.rank || a.index - b.index);
  const hit = hits[0];
  if (!hit) return null;
  const noun = hit.noun ?? implyNoun(src);
  if (!noun) return null;
  const family = layoutFamily(noun);
  if (!family) return null;
  let cols = hit.cols;
  let rows = hit.rows;
  let total = hit.total;
  if (total == null && family === "drawer") {
    const n = spokenDrawerCount(src);
    if (n && n !== cols && n !== rows) total = n;
  }
  if (total == null && family === "opening") {
    const n = spokenCubbyCount(src);
    if (n) total = n;
  }
  if (cols == null && rows != null && total != null) cols = Math.ceil(total / rows);
  if (rows == null && cols != null && total != null) rows = Math.ceil(total / cols);
  if (family === "opening") {
    if (cols != null && rows == null) rows = 1;
    if (cols == null || rows == null) return null;
  }
  if (family === "drawer" && cols == null && rows == null) return null;
  if (family === "door" && cols == null && rows == null) return null;
  return { cols, rows, total, noun, family, axis: hit.axis, words: hit.words };
}

export type FrontPlace = "top" | "bottom";

/**
 * One drawer or door band tied to a vertical place ("3 drawers across the top", "doors below",
 * "bottom row of drawers", "drawers along the top"). `row` is one horizontal run: across, along, or row.
 */
export type FrontBand = {
  kind: "drawer" | "door";
  place: FrontPlace;
  /** Count typed on this band ("3 drawers", "two doors"), when there is one. */
  count?: number;
  /** One horizontal run, not a stack. */
  row: boolean;
  /** "below" or "underneath": placed against the other band or the top, not a fixed row. */
  relative?: boolean;
  /** Rows and fronts in each row of "2 rows of 3 drawers below". */
  rows?: number;
  cols?: number;
  /** The clause as typed. */
  words: string;
  index: number;
};

const BAND_NUM = String.raw`(?:\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)`;
const BAND_FRONT = String.raw`(drawers?|doors?)`;
const BAND_ADJ = String.raw`(?:(?!(?:drawers?|doors?|and|with|plus|on|in|at|below|underneath|no|without|not|zero|rows?|of)\b)[a-z]+\s+){0,2}`;
// Longer places first. "on the top" must not eat "on the top row".
const BAND_PLACE = [
  String.raw`(?:across|along)\s+the\s+(top|bottom)`,
  String.raw`(?:on|in|at)\s+the\s+(top|upper|bottom|lower)\s+row`,
  String.raw`(?:on|at)\s+the\s+(top|bottom)`,
  String.raw`on\s+(top|bottom)`,
  String.raw`the\s+(top|upper|bottom|lower)\s+row`,
  String.raw`below`,
  String.raw`underneath`,
].join("|");

function bandCount(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  if (raw === "a" || raw === "an") return 1;
  const n = readNum(raw);
  return take(n) ? n : undefined;
}

function placeOf(word: string): { place: FrontPlace; row: boolean } {
  if (word === "below" || word === "underneath") return { place: "bottom", row: false };
  const bottom = /bottom|lower/.test(word);
  const row = /across|along|\brow\b/.test(word);
  return { place: bottom ? "bottom" : "top", row };
}

/**
 * Drawer and door bands a vertical place names ("across the top", "along the top", "top row",
 * "on top", "on the bottom", "bottom row", "below", "underneath", "lower doors", "2 bottom doors").
 * Null when no drawer or door is tied to a place, and null on a count grid (that grid places its own rows).
 * A count with no place ("3 drawers and doors", "3 across") is not a band.
 * A place word in front of a door ("lower doors", "2 bottom doors") is the same band as "doors on the bottom".
 * Drawers are not read that way: "bottom drawers" stays off this list.
 */
export function frontBands(text: string): FrontBand[] | null {
  if (countGrid(text)) return null;
  const src = text.toLowerCase().replace(/×/g, "x");
  const hits: FrontBand[] = [];
  const push = (index: number, words: string, kindWord: string, count: number | undefined, placeWord: string, stacked = false, cols?: number, rows?: number) => {
    const before = src.slice(Math.max(0, index - 16), index);
    if (/\b(?:no|without|w\/o)\s+$/.test(before)) return;
    const kind = /^doors?$/.test(kindWord) ? "door" : "drawer";
    const place = placeOf(placeWord);
    const relative = placeWord === "below" || placeWord === "underneath";
    hits.push({ kind, place: place.place, count, row: place.row && !stacked, ...(relative ? { relative } : {}), ...(cols != null ? { cols } : {}), ...(rows != null ? { rows } : {}), words: words.trim(), index });
  };
  // "doors on top and bottom" / "upper and lower doors" are two door bands, one at each end.
  const pair = new RegExp(String.raw`\b(?:(?:${BAND_NUM})\s+)?(?:doors?\s+(?:on|at)\s+(?:the\s+)?(top|bottom)|(top|upper|bottom|lower))\s+(?:and|&)\s+(?:the\s+)?(top|upper|bottom|lower)(?:\s+doors?)?\b`, "gi");
  for (const m of src.matchAll(pair)) {
    const words = m[0];
    const one = m[1] ?? m[2];
    if (!/doors?/.test(words) || placeOf(one).place === placeOf(m[3]).place) continue;
    const cut = words.search(/\s+(?:and|&)\s+/);
    const at = m.index ?? 0;
    push(at, words.slice(0, cut), "door", undefined, one);
    push(at + cut, words.slice(cut).replace(/^\s+(?:and|&)\s+/, ""), "door", undefined, m[3]);
  }
  // "2 rows of 3 drawers below" is 6 drawers in a stack of rows, not 3; "two rows of drawers below" is at least one a row.
  const nounPlace = new RegExp(String.raw`\b(?:(${BAND_NUM})\s+rows?\s+of\s+)?(?:(${BAND_NUM})\s+)?${BAND_ADJ}${BAND_FRONT}\s+(${BAND_PLACE})\b`, "gi");
  for (const m of src.matchAll(nounPlace)) {
    const rows = bandCount(m[1]);
    const each = bandCount(m[2]);
    const count = rows != null ? rows * (each ?? 1) : each;
    const stacked = rows != null && rows >= 2;
    push(m.index ?? 0, m[0], m[3], count, m[4], stacked, stacked && each != null ? each : undefined, stacked ? rows : undefined);
  }
  const placeFirst = new RegExp(String.raw`\b(top|upper|bottom|lower)\s+row\s+of\s+(?:(${BAND_NUM})\s+)?${BAND_ADJ}${BAND_FRONT}\b`, "gi");
  for (const m of src.matchAll(placeFirst)) {
    const at = m.index ?? 0;
    if (hits.some((h) => at >= h.index && at < h.index + h.words.length)) continue;
    const rowWord = /bottom|lower/.test(m[1]) ? "bottom row" : "top row";
    push(at, m[0], m[3], bandCount(m[2]), rowWord);
  }
  // "lower doors" / "2 bottom doors" / "a top door": the place sits in front of the door.
  // Doors only. "bottom drawers" is not a band here.
  const adjDoor = new RegExp(String.raw`\b(?:(${BAND_NUM})\s+)?(top|upper|bottom|lower)\s+(?:(${BAND_NUM})\s+)?${BAND_ADJ}doors?\b`, "gi");
  for (const m of src.matchAll(adjDoor)) {
    const at = m.index ?? 0;
    const words = m[0];
    if (hits.some((h) => at < h.index + h.words.length && at + words.length > h.index)) continue;
    push(at, words, "door", bandCount(m[1]) ?? bandCount(m[3]), m[2]);
  }
  // "doors above 3 drawers" / "doors over drawers": the doors are the upper band without the word "upper" or "top" in front of them.
  if (!hits.some((h) => h.kind === "door" && h.place === "top")) {
    const over = src.match(new RegExp(String.raw`\b(?:(${BAND_NUM})\s+)?doors?\s+(above|over)\s+(?:the\s+)?(?:(${BAND_NUM})\s+)?drawers?\b`, "i"));
    if (over) {
      const at = over.index ?? 0;
      const doorWords = over[0].replace(/\s+(?:the\s+)?(?:(?:\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+)?drawers?\s*$/i, "").trim();
      push(at, doorWords, "door", bandCount(over[1]), "top");
      if (!hits.some((h) => h.kind === "drawer")) {
        const tail = over[0].replace(/^.*?\b(?:above|over)\s+(?:the\s+)?/i, "");
        push(at + Math.max(1, over[0].length - tail.length), tail, "drawers", bandCount(over[3]), "below");
      }
    }
  }
  // Upper doors and no drawer place: "3 lower drawers", "2 bottom drawers", "drawers beneath", "doors over drawers" put the drawers below them.
  // A place word on drawers is read this way only against a top door band, so a dresser's "bottom drawers" stays as it is.
  // "2 drawers on each side below" keeps the side phrase between the noun and the place.
  if (hits.some((h) => h.kind === "door" && h.place === "top") && !hits.some((h) => h.kind === "drawer")) {
    const lowerDrawers = new RegExp(String.raw`\b(?:(${BAND_NUM})\s+)?(?:lower|bottom)\s+(?:(${BAND_NUM})\s+)?drawers?\b`, "i");
    const underDrawers = new RegExp(String.raw`\b(?:(${BAND_NUM})\s+)?drawers?\s+(?:under|beneath)\b|\b(?:over|above)\s+(?:the\s+)?(?:(${BAND_NUM})\s+)?drawers?\b`, "i");
    const sideThenBelow = new RegExp(String.raw`\b(?:(${BAND_NUM})\s+)?drawers?(?:\s+(?!below\b|underneath\b|under\b|beneath\b)[a-z]+){1,6}\s+(below|underneath|under|beneath)\b`, "i");
    const m = src.match(lowerDrawers) ?? src.match(underDrawers) ?? src.match(sideThenBelow);
    if (m) push(m.index ?? 0, m[0], "drawers", bandCount(m[1]) ?? bandCount(m[2]), "below");
  }
  if (!hits.length) return null;
  hits.sort((a, b) => a.index - b.index);
  const out: FrontBand[] = [];
  for (const hit of hits) {
    if (out.some((h) => h.kind === hit.kind && h.place === hit.place)) continue;
    out.push(hit);
  }
  return out.length ? out : null;
}

/**
 * The drawer count a typed rows-and-columns phrase asks for.
 * "3 rows of 3 drawers" is 9: the 3 beside "drawers" is the other axis, not a separate total.
 * "9 drawers in 3 columns" already states 9, so this stays null and that count is kept.
 * "8 drawers in 3 rows of 3" states a total that is not 9, so this stays null and today's fallback keeps 8.
 */
export function layoutDrawerCount(text: string, fits?: (cols: number, rows: number) => boolean): number | null {
  // "2 drawers across the top and 3 drawers below" is 5 drawers, not the first number.
  // A caller that rejects every column (a sink vanity stacks its zone) keeps the spoken count.
  const bands = frontBands(text)?.filter((b) => b.kind === "drawer" && b.count != null) ?? [];
  if (bands.length >= 2) {
    const sum = bands.reduce((s, b) => s + (b.count ?? 0), 0);
    // The sum is the drawer count, not one column grid, so a column-fit callback does not apply.
    if (sum >= 1 && sum <= 12) return sum;
  }
  const layout = typedLayout(text);
  if (!layout || layout.family !== "drawer" || layout.cols == null || layout.rows == null) return null;
  const product = layout.cols * layout.rows;
  // The grid is the count only where it builds as a grid. A box that cannot hold it (a sliver column, a front past
  // one row) would stack the product in one column; with no box to check, past the 12-drawer cap is no grid either.
  if (fits ? !fits(layout.cols, layout.rows) : product > 12) return null;
  const spoken = spokenDrawerCount(text);
  if (spoken == null) return product;
  if (spoken === product) return null;
  if (spoken === layout.cols || spoken === layout.rows) return product;
  return null;
}
