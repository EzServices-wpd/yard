/**
 * A unitless "N by N" / "N x N" whose next word is a count noun is a grid count, not inches.
 * `triple()` (the fitted prompt size reader) and `unlabeledTriple` (the honesty twin) both
 * skip that span. Overall size is cells × cell size + the carcase stock those builders already use.
 */
import { BANK_DRAWER_ROW_IN } from "./frontSections";
import { P } from "./fittedShared";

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
 * Drawer grids stay on their own builder. A unit that carries its own drawers or doors keeps its builder:
 * the open grid read back from the prompt never replaces parts the brief already has.
 */
export function openingGridOf(
  unit:
    | { grid?: CountGrid | { cols: number; rows: number; cell: number; family: GridFamily }; drawersPerBank?: number; doors?: boolean }
    | undefined,
  prompt: string,
): { cols: number; rows: number; cell: number; family: GridFamily } | undefined {
  const onUnit = unit?.grid;
  if (onUnit && onUnit.family !== "drawer") return onUnit;
  if (onUnit || (unit?.drawersPerBank ?? 0) > 0 || unit?.doors === true) return undefined;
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
