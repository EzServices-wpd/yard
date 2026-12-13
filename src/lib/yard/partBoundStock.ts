/**
 * A stock or a thickness named with a part belongs to that part.
 * "2x4 workbench" is still the whole build. "2x4 and plywood" is the frame and the panels.
 * One read, used where a board is applied and where a spoken thickness is applied.
 */
import { FORGE_CATALOG, getCatalogItem } from "./catalog";
import { typedHeadNoun } from "./headNoun";
import { plainFractions, readNumber } from "./lengthReader";
import { namedLumberFromPrompt, setPartSpeciesMask, speciesAliasAtEnd, speciesPhraseNegated, type NamedLumberSpecies } from "./namedLumberSpecies";
import { partThickness, stockThickness } from "./stockThickness";
import { lumberNominalRe, stockSizeToken } from "./stockToken";
import type { Panel, YardProject } from "./types";

export type BoardScope = "build" | "frame" | "parts";

const ROLE = String.raw`(drawer\s+fronts?|drawer\s+bottoms?|desktops?|uprights?|stretchers?|dividers?|toekicks?|stringers?|supports?|shel(?:f|ves)|aprons?|frames?|panels?|stiles?|braces?|bottoms?|doors?|sides?|backs?|seats?|posts?|rails?|legs?|tops?)`;
const AFTER = new RegExp(String.raw`^\s*${ROLE}\b`, "i");
const BEFORE = new RegExp(String.raw`\b${ROLE}\s+(?:of|from|made\s+of)\s+$`, "i");
const FRAME = /\b(?:legs?|posts?|uprights?|rails?|aprons?|stretchers?|stiles?|dividers?|toekicks?|stringers?|braces?|supports?)\b/i;

const NUM = String.raw`(\d+\s*-\s*\d+\/\d+|\d+(?:\.\d+)?(?:\s+\d+\/\d+)?|\d+\s*\/\s*\d+)`;
const PART = String.raw`(legs?|posts?|tops?|seats?|desktops?|shel(?:f|ves)|frames?|panels?)`;
const THICK_PART = new RegExp(String.raw`${NUM}\s*(?:inch(?:es)?|in\b|["″])?\s*thick\s+${PART}`, "gi");
const INCH_PART = new RegExp(String.raw`${NUM}\s*(?:inch(?:es)?|in\b|["″])\s+${PART}`, "gi");
const WHOLE_THICK = new RegExp(String.raw`${NUM}\s*(?:inch(?:es)?|in\b|["″])\s*thick\b`, "gi");
const FIVE_FOUR = /\b5\s*\/\s*4\b(?!\s*[x×])/i;

type Mention = { role: string | null };

function nominalRe(id: string): RegExp | null {
  const m = id.match(/^lumber-(\d)x(\d+)-\d+$/);
  if (!m) return null;
  return stockSizeToken(`${m[1]}\\s*[x×]\\s*${m[2]}s?`, "gi", "word");
}

function mentions(prompt: string, id: string): Mention[] {
  const re = nominalRe(id);
  if (!re) return [];
  const out: Mention[] = [];
  for (const m of prompt.matchAll(re)) {
    // A spaced "2 x 4" is a count or a size, the same skip the count grid makes. "2x2 legs" stays a part.
    if (/\s/.test(m[0])) continue;
    const start = m.index ?? 0;
    const end = start + m[0].length;
    const after = prompt.slice(end).match(AFTER);
    const before = prompt.slice(0, start).match(BEFORE);
    out.push({ role: (after?.[1] ?? before?.[1] ?? "").toLowerCase() || null });
  }
  return out;
}

const PART_WORD = String.raw`drawer\s+fronts?|drawer\s+bottoms?|desktops?|uprights?|stretchers?|dividers?|toekicks?|stringers?|supports?|shel(?:f|ves)|aprons?|frames?|panels?|stiles?|braces?|bottoms?|doors?|sides?|backs?|seats?|posts?|rails?|legs?|tops?`;
const PART_FIND = new RegExp(String.raw`\b(${PART_WORD})\b`, "gi");
const AXIS_AFTER = /^\s+(?:height|width|depth|high|tall|wide|deep|long)\b/i;
const NUM_TOKEN = String.raw`\d+\s*-\s*\d+\/\d+|\d+(?:\.\d+)?(?:\s+\d+\/\d+)?|\d+\s*\/\s*\d+`;
const FORWARD_STOCK = /^\s+(?:of|from|made\s+of)\s+/i;

export type StockSheet = "plywood" | "ply" | "mdf";

/** One stock phrase tied to the part noun that follows it (or "sides of 1x12"). */
export type StockPhrase = {
  start: number;
  end: number;
  role: string;
  boardId: string | null;
  thick: number | null;
  thickRaw: string | null;
  sheet: StockSheet | null;
  species: NamedLumberSpecies | null;
  speciesStart: number | null;
  speciesEnd: number | null;
};

type Peel = {
  rest: string;
  at: number;
  filler?: boolean;
  unit?: boolean;
  sheet?: StockSheet;
  species?: NamedLumberSpecies;
  speciesRaw?: string;
  boardId?: string;
  thick?: number;
  thickRaw?: string;
};

function wordStem(word: string): string {
  const last = word.toLowerCase().trim().split(/\s+/).pop() ?? "";
  if (last === "shelves") return "shelf";
  return last.replace(/s$/, "");
}

function boardIdOf(raw: string): string | null {
  const m = raw.toLowerCase().replace(/\s+/g, "").match(/^([124])x(2|3|4|6|8|10|12)/);
  if (!m) return null;
  const id = `lumber-${m[1]}x${m[2]}-8`;
  return getCatalogItem(id) ? id : null;
}

/** Peel one stock token, filler, or species off the end of `text`. `at` is where `text` ends in the prompt. */
function peelEnd(text: string, at: number): Peel | null {
  const t = text.replace(/\s+$/g, "");
  if (!t) return null;
  const end = at - (text.length - t.length);
  const cut = (raw: string, token: Omit<Peel, "rest" | "at">): Peel => ({
    rest: t.slice(0, t.length - raw.length).replace(/\s+$/g, ""),
    at: end - raw.length,
    ...token,
  });
  const filler = t.match(/(?:^|\s)(a|an|the|of|inch|inches|in|thick)$/i) ?? t.match(/(["″”])$/);
  if (filler?.[1] && (filler.index ?? 0) + filler[0].length === t.length) {
    const raw = filler[1];
    return cut(raw, { filler: true, unit: /^(?:inch(?:es)?|in|thick|["″”])$/i.test(raw) });
  }
  const sheet = t.match(/(?:^|\s)(plywood|medium[-\s]density\s+fib(?:re|er)board|mdf|ply)$/i);
  if (sheet?.[1] && (sheet.index ?? 0) + sheet[0].length === t.length) {
    const word = sheet[1].toLowerCase();
    const kind: StockSheet = word === "ply" ? "ply" : word === "plywood" ? "plywood" : "mdf";
    return cut(sheet[1], { sheet: kind });
  }
  const species = speciesAliasAtEnd(t);
  if (species) return cut(species.raw, { species: species.species, speciesRaw: species.raw });
  const boards = [...t.matchAll(lumberNominalRe("gi"))].filter((m) => (m.index ?? 0) + m[0].length === t.length);
  if (boards[0]) {
    const id = boardIdOf(boards[0][0]);
    if (id) return cut(boards[0][0], { boardId: id });
  }
  const glued = t.match(new RegExp(String.raw`(?:^|\s)((${NUM_TOKEN})(?:in|inch|inches))$`, "i"));
  if (glued?.[1] && glued[2] && (glued.index ?? 0) + glued[0].length === t.length) {
    const value = readNumber(plainFractions(glued[2]).replace(/\s*-\s*/g, " ").replace(/\s*\/\s*/g, "/"));
    if (value > 0 && value <= 4) return cut(glued[1], { thick: value, thickRaw: glued[2].trim(), unit: true });
  }
  const num = t.match(new RegExp(String.raw`(?:^|\s)(${NUM_TOKEN})$`, "i"));
  if (num?.[1] && (num.index ?? 0) + num[0].length === t.length) {
    const value = readNumber(plainFractions(num[1]).replace(/\s*-\s*/g, " ").replace(/\s*\/\s*/g, "/"));
    if (value > 0 && value <= 4) return cut(num[1], { thick: value, thickRaw: num[1].trim() });
  }
  return null;
}

function parseTail(text: string, endAt: number): (Omit<StockPhrase, "role" | "start" | "end"> & { from: number }) | null {
  let rest = text;
  let at = endAt;
  let boardId: string | null = null;
  let thick: number | null = null;
  let thickRaw: string | null = null;
  let sheet: StockSheet | null = null;
  let species: NamedLumberSpecies | null = null;
  let speciesStart: number | null = null;
  let speciesEnd: number | null = null;
  let real = false;
  // A thickness is a number plus inch or thick. A bare "3 shelves" is a count, not 3" stock.
  let unit = false;
  let afterSheet = false;
  for (let n = 0; n < 8 && rest.trim(); n++) {
    const peeled = peelEnd(rest, at);
    if (!peeled) break;
    // A fraction right before the sheet word ("1/4 plywood") is its thickness; a glued "1/2in" carries its unit.
    const ownUnit = peeled.thick != null && peeled.unit === true;
    const sheetFraction = peeled.thick != null && afterSheet && /\/|\./.test(peeled.thickRaw ?? "");
    if (peeled.thick != null && !unit && !ownUnit && !sheetFraction) break;
    afterSheet = !!peeled.sheet;
    rest = peeled.rest;
    at = peeled.at;
    if (peeled.filler) {
      unit = !!peeled.unit;
      continue;
    }
    unit = false;
    real = true;
    if (peeled.boardId) boardId = peeled.boardId;
    if (peeled.thick != null) {
      thick = peeled.thick;
      thickRaw = peeled.thickRaw ?? thickRaw;
    }
    if (peeled.sheet) sheet = peeled.sheet;
    if (peeled.species) {
      species = peeled.species;
      speciesStart = peeled.at;
      speciesEnd = peeled.at + (peeled.speciesRaw?.length ?? 0);
    }
  }
  // A species alone ("pine top") still names the whole build. A board, a thickness, or a sheet makes it this part's.
  if (!real || (!boardId && thick == null && !sheet)) return null;
  return { boardId, thick, thickRaw, sheet, species, speciesStart, speciesEnd, from: at };
}

/** Every stock phrase in the prompt. The part noun is not the thing being built ("plywood shelf"). */
export function stockPhrases(prompt: string): StockPhrase[] {
  const text = prompt || "";
  const head = typedHeadNoun(text);
  const out: StockPhrase[] = [];
  const seen = new Set<string>();
  const push = (phrase: StockPhrase) => {
    // "no pine plywood doors": the negation sits on the species, so the doors are not pine.
    // The stored species index sits one character into the word; check that start and the character before it.
    const at = phrase.speciesStart;
    const negated = at != null && (speciesPhraseNegated(text, at) || (at > 0 && speciesPhraseNegated(text, at - 1)));
    const clean = negated ? { ...phrase, species: null, speciesStart: null, speciesEnd: null } : phrase;
    const key = `${clean.start}:${clean.end}:${clean.role}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  for (const m of text.matchAll(PART_FIND)) {
    const role = m[1].toLowerCase().replace(/\s+/g, " ");
    if (head && wordStem(role) === wordStem(head)) continue;
    const at = m.index ?? 0;
    const after = text.slice(at + m[0].length);
    if (AXIS_AFTER.test(after)) continue;
    const before = parseTail(text.slice(0, at), at);
    if (before) push({ ...before, role, start: before.from, end: at + m[0].length });
    const lead = after.match(FORWARD_STOCK);
    if (!before && lead) {
      const body = after.slice(lead[0].length).split(/\s+(?:and|with)\b|[,.]/)[0] ?? "";
      const forward = parseTail(body, at + m[0].length + lead[0].length + body.length);
      if (forward) push({ ...forward, role, start: at, end: at + m[0].length + lead[0].length + body.trimEnd().length });
    }
  }
  return out;
}

const LINING_WORD = /\b(?:linings?|lined|finish(?:es|ing)?|veneers?)\b/i;

/** A part-bound species sheet asked as lining or finish, not as the stock of that part. */
export function speciesPlywoodLiningAsk(prompt: string, phrase: StockPhrase): boolean {
  if (!phrase.species || (phrase.sheet !== "plywood" && phrase.sheet !== "ply")) return false;
  const from = Math.max(0, phrase.start - 48);
  const to = Math.min((prompt || "").length, phrase.end + 48);
  return LINING_WORD.test((prompt || "").slice(from, to));
}

/** The prompt with each part-bound species blanked, so the whole-build species read does not see it. */
export function promptOutsidePartStock(prompt: string): string {
  let out = prompt || "";
  const cuts = stockPhrases(out)
    .filter((p) => p.speciesStart != null && p.speciesEnd != null)
    .sort((a, b) => (b.speciesStart ?? 0) - (a.speciesStart ?? 0));
  for (const p of cuts) {
    const a = p.speciesStart ?? 0;
    const b = p.speciesEnd ?? a;
    out = `${out.slice(0, a)}${" ".repeat(Math.max(0, b - a))}${out.slice(b)}`;
  }
  return out;
}

/** A species that is not inside a part-bound phrase still names the whole build. */
export function speciesOutside(prompt: string): boolean {
  return namedLumberFromPrompt(prompt || "") != null;
}

setPartSpeciesMask(promptOutsidePartStock);

/** The sheet this phrase buys. MDF is not a catalog sheet; a typed thickness buys the plywood of that thickness. */
export function phraseSheetId(phrase: StockPhrase): string | null {
  // A sheet word with no thickness read ("plywood back", "oak plywood doors") keeps the part as drawn.
  const thick = phrase.thick;
  if (thick == null) return null;
  if (!phrase.sheet && !phrase.boardId) return null;
  if (phrase.sheet === "mdf" || phrase.sheet === "plywood" || phrase.sheet === "ply") {
    if (thick <= 0.3) return "plywood-1-4-4x8";
    if (thick <= 0.55) return "plywood-1-2-4x8";
    return "plywood-3-4-4x8";
  }
  return null;
}

/** The catalog row this phrase applies: the board, the sheet, or the species' 1×4 when only a thickness was named. */
export function phraseStockId(phrase: StockPhrase): string | null {
  if (phrase.boardId) return phrase.boardId;
  const sheet = phraseSheetId(phrase);
  if (sheet) return sheet;
  if (phrase.species && phrase.thick != null) return "lumber-1x4-8";
  return null;
}

function phraseSelects(phrase: StockPhrase, id: string): boolean {
  return phraseStockId(phrase) === id;
}

type PartRef = { name: string; type?: string; materialId?: string; drawerPart?: string };

function partRef(part: string | PartRef): PartRef {
  return typeof part === "string" ? { name: part } : part;
}

/** The part noun, matched on the panel's type and on its name. A drawer part is not the carcase part. */
export function roleMatches(role: string, part: string | PartRef): boolean {
  const ref = partRef(part);
  const name = ref.name;
  const type = ref.type ?? "";
  const drawer = ref.drawerPart;
  if (/^drawer\s+fronts?$/.test(role)) return drawer === "front" || /drawer front/i.test(name);
  if (/^drawer\s+bottoms?$/.test(role)) return drawer === "bottom" || /drawer bottom/i.test(name);
  if (/^sides?$/.test(role)) return !drawer && ((type === "upright" && !/\b(?:leg|post)\b/i.test(name)) || /\bsides?\b/i.test(name));
  if (/^uprights?$/.test(role)) return !drawer && (type === "upright" || /\buprights?\b/i.test(name));
  if (/^backs?$/.test(role)) return !drawer && (type === "back" || /^back(?: panel)?(?: \d+)?$/i.test(name));
  if (/^bottoms?$/.test(role)) return !drawer && (type === "bottom" || /\bbottoms?\b/i.test(name));
  if (/^doors?$/.test(role)) return type === "door" || /\bdoors?\b/i.test(name);
  if (/^tops?$|^seats?$|^desktops?$/.test(role)) return type === "top" || type === "counter" || /\b(?:top|seat|desktop)\b/i.test(name);
  if (/^shel/.test(role)) return type === "shelf" || /\bshel(?:f|ves)\b/i.test(name);
  return roleTest(role).test(name);
}

/**
 * Cut-list labels for the same part the prompt named.
 * "top" is Desktop or Top. "sides" is Upright. "panels" is the sheet faces
 * (upright, shelf, door, top, back, and the rest), not a word that has to sit in the label.
 * Stock binding still uses roleMatches; this is only how a disclosure finds the cut.
 */
const PANEL_CUT = /^(?:uprights?|sides?|shel(?:f|ves)|doors?|backs?|bottoms?|tops?|desktops?|counters?|seats?|lids?|decks?|dividers?|panels?)$/i;

function cutLabelPart(label: string): { name: string; type?: string; drawerPart?: string } {
  const name = label.trim();
  if (/^drawer fronts?$/i.test(name)) return { name, drawerPart: "front" };
  if (/^drawer bottoms?$/i.test(name)) return { name, drawerPart: "bottom" };
  if (/^drawer sides?$/i.test(name)) return { name, drawerPart: "side" };
  if (/^drawer backs?$/i.test(name)) return { name, drawerPart: "back" };
  if (/^desktops?$/i.test(name)) return { name, type: "counter" };
  if (/^counters?$/i.test(name)) return { name, type: "counter" };
  if (/^uprights?$/i.test(name)) return { name: "Upright", type: "upright" };
  if (/^sides?$/i.test(name)) return { name: "Side", type: "upright" };
  if (/^shel(?:f|ves)$/i.test(name)) return { name, type: "shelf" };
  if (/^doors?$/i.test(name)) return { name, type: "door" };
  if (/^backs?$/i.test(name)) return { name, type: "back" };
  if (/^tops?$|^seats?$|^lids?$/i.test(name)) return { name, type: "top" };
  if (/^bottoms?$/i.test(name)) return { name, type: "bottom" };
  if (/^dividers?$/i.test(name)) return { name, type: "divider" };
  if (/^panels?$/i.test(name)) return { name, type: "panel" };
  return { name };
}

export function cutLabelMatchesRole(role: string, label: string): boolean {
  if (roleMatches(role, cutLabelPart(label))) return true;
  return /^panels?$/.test(role) && PANEL_CUT.test(label.trim());
}

/** The species a part-bound phrase gives this panel, once the panel is cut from that phrase's stock. */
export function speciesForPanel(prompt: string, panel: PartRef): NamedLumberSpecies | null {
  for (const phrase of stockPhrases(prompt || "")) {
    if (!phrase.species || !roleMatches(phrase.role, panel)) continue;
    const id = phraseStockId(phrase);
    if (panel.materialId && id && panel.materialId !== id) continue;
    return phrase.species;
  }
  return null;
}

/**
 * How this stock was named: the whole build, or one part.
 * A species outside any part phrase keeps the whole-build read ("pine bookcase with 2x4 legs").
 */
export function stockScope(prompt: string, id: string): BoardScope {
  if (speciesOutside(prompt || "")) return "build";
  if (stockPhrases(prompt || "").some((p) => phraseSelects(p, id))) return "parts";
  const found = mentions(prompt || "", id);
  if (!found.length) return "build";
  if (found.every((m) => m.role)) return "parts";
  // "2x4 and plywood" stays the whole-build read: a recast frame beside sheet parts mixes 1 1/2" sides with
  // sheet-length screws, posts that grow past the typed box, and leg talk that names stock not on the Buy list.
  return "build";
}

/** How this board was named: the whole build, the frame beside a sheet, or one part. */
export function boardScope(prompt: string, id: string): BoardScope {
  return stockScope(prompt, id);
}

function roleTest(role: string): RegExp {
  if (/^legs?$|^posts?$/.test(role)) return /\b(?:legs?|posts?)\b/i;
  if (/^tops?$|^seats?$|^desktops?$/.test(role)) return /\b(?:top|seat|desktop)\b/i;
  if (/^shel/.test(role)) return /\bshel(?:f|ves)\b/i;
  if (/^frames?$/.test(role)) return FRAME;
  if (/^panels?$/.test(role)) return /\b(?:tops?|seats?|shel(?:f|ves)|backs?|bottoms?|doors?|sides?|panels?|desktops?|lids?|decks?)\b/i;
  const stem = role.replace(/s$/, "");
  return new RegExp(`\\b${stem}s?\\b`, "i");
}

export function isFrameMember(name: string): boolean {
  return FRAME.test(name);
}

/** True when this part is one the prompt's stock was tied to. */
export function panelInBoardScope(part: string | PartRef, prompt: string, id: string, scope: BoardScope): boolean {
  const ref = partRef(part);
  if (scope === "frame") return isFrameMember(ref.name);
  if (scope !== "parts") return true;
  const phrases = stockPhrases(prompt).filter((p) => phraseSelects(p, id));
  if (phrases.length) return phrases.some((p) => roleMatches(p.role, ref));
  return mentions(prompt, id).some((m) => !!m.role && roleMatches(m.role ?? "", ref));
}

function inchesOf(raw: string): number {
  const compact = raw.replace(/\s+/g, "");
  if (/^5\/4$/.test(compact)) return 1;
  return readNumber(raw.trim().replace(/\s*-\s*/g, " ").replace(/\s*\/\s*/g, "/"));
}

type ThickAsk = { thick: number; said: string; role: RegExp | null; stick: boolean };

function asks(prompt: string): ThickAsk[] {
  const out: ThickAsk[] = [];
  const taken: [number, number][] = [];
  const cover = (index: number, length: number) => taken.push([index, index + length]);
  const free = (index: number) => !taken.some(([a, b]) => index >= a && index < b);
  for (const phrase of stockPhrases(prompt)) {
    if (phrase.thick == null) continue;
    if (phraseStockId(phrase)) continue;
    const said = phrase.thickRaw?.trim() || String(phrase.thick);
    const role = roleTest(phrase.role);
    const stick = /^legs?$|^posts?$|^frames?$/.test(phrase.role);
    out.push({ thick: phrase.thick, said, role, stick });
    cover(phrase.start, Math.max(0, phrase.end - phrase.start));
  }
  const push = (raw: string, part: string | undefined, index: number, length: number) => {
    const thick = inchesOf(raw);
    if (!(thick > 0) || thick > 4) return;
    const role = part ? roleTest(part.toLowerCase()) : null;
    const stick = !!part && /^legs?$|^posts?$|^frames?$/.test(part.toLowerCase());
    out.push({ thick, said: part ? raw.trim() : /^5/.test(raw.trim()) ? "5/4" : raw.trim().replace(/\s+/g, " "), role, stick });
    cover(index, length);
  };
  for (const re of [THICK_PART, INCH_PART]) {
    re.lastIndex = 0;
    for (const m of prompt.matchAll(re)) {
      if (!free(m.index ?? 0)) continue;
      push(m[1], m[2], m.index ?? 0, m[0].length);
    }
  }
  const five = prompt.match(FIVE_FOUR);
  if (five && free(five.index ?? 0)) {
    out.push({ thick: 1, said: "5/4", role: null, stick: false });
    cover(five.index ?? 0, five[0].length);
  }
  WHOLE_THICK.lastIndex = 0;
  for (const m of prompt.matchAll(WHOLE_THICK)) {
    if (!free(m.index ?? 0)) continue;
    const thick = inchesOf(m[1]);
    if (!(thick > 0) || thick > 4) continue;
    const said = /inch|in\b|["″]/i.test(m[0]) ? `${m[1].replace(/\s+/g, " ")} inch` : m[1].replace(/\s+/g, " ");
    out.push({ thick, said, role: null, stick: false });
    cover(m.index ?? 0, m[0].length);
  }
  return out;
}

function squareBoard(inches: number): { id: string; face: number } | null {
  for (const item of FORGE_CATALOG) {
    if (item.category !== "lumber" || item.formFactor !== "board") continue;
    const w = item.dims.width;
    const h = item.dims.height;
    if (!w || !h || Math.abs(w - h) > 0.08 || Math.abs(w - inches) > 0.08) continue;
    return { id: item.id, face: w };
  }
  return null;
}

function stickSquare(p: Panel, face: number, id: string): Panel {
  const axes = (["width", "height", "depth"] as const).slice().sort((a, b) => p.size[a] - p.size[b]);
  const size = { ...p.size, [axes[0]]: face, [axes[1]]: face };
  const position = { ...p.position };
  for (const axis of [axes[0], axes[1]]) {
    if (axis === "height") continue;
    const key = axis === "width" ? "x" : "z";
    position[key] = p.position[key] + (p.size[axis] - face) / 2;
  }
  return { ...p, materialId: id, size, position };
}

function stickOk(p: Panel, inches: number): boolean {
  const faces = [p.size.width, p.size.height, p.size.depth].sort((a, b) => a - b);
  return Math.abs(faces[0] - inches) < 0.08 && Math.abs(faces[1] - inches) < 0.08;
}

/** Grow a flat part's thickness downward so its top face stays, and pull legs and aprons down with the new underside. */
function thickenFlat(panels: Panel[], index: number, thick: number): Panel[] {
  const was = panels[index];
  const axes = (["width", "height", "depth"] as const);
  const thin = axes.reduce((m, k) => (was.size[k] < was.size[m] ? k : m));
  const delta = thick - was.size[thin];
  if (Math.abs(delta) < 0.04) return panels;
  const size = { ...was.size, [thin]: thick };
  const position = { ...was.position };
  if (thin === "height") position.y = was.position.y - delta;
  const next = { ...was, size, position };
  const oldUnder = was.position.y;
  const newUnder = next.position.y;
  return panels.map((p, i) => {
    if (i === index) return next;
    if (thin !== "height" || Math.abs(p.position.y + p.size.height - oldUnder) > 0.2) return p;
    if (/\b(?:legs?|posts?)\b/i.test(p.name)) {
      const height = newUnder - p.position.y;
      if (!(height > 1)) return p;
      return { ...p, size: { ...p.size, height } };
    }
    if (/\b(?:aprons?|rails?|stretchers?)\b/i.test(p.name)) {
      return { ...p, position: { ...p.position, y: p.position.y + (newUnder - oldUnder) } };
    }
    return p;
  });
}

/** A flat part grows downward only when it lies flat and stays off the floor; a standing side would grow past the typed box. */
function layersFit(p: Panel, thick: number): boolean {
  const axes = (["width", "height", "depth"] as const);
  const thin = axes.reduce((m, k) => (p.size[k] < p.size[m] ? k : m));
  return thin === "height" && p.position.y - (thick - p.size.height) >= -0.01;
}

function layerCount(materialId: string, thick: number): number | null {
  const t = stockThickness(materialId);
  if (t == null || !(t > 0)) return null;
  const k = Math.round(thick / t);
  if (k < 1 || k > 4 || Math.abs(k * t - thick) > 0.05) return null;
  return k;
}

/**
 * A spoken thickness on a part (or on the whole build, when it names no part).
 * A stick's single thickness is the square section when that board exists.
 * A flat part is that many layers of the stock it is already cut from.
 * What cannot be cut is returned as `said` for the existing "Not …" note.
 */
export function applySpokenThickness(project: YardProject, prompt: string): { project: YardProject; unhonored: string[] } {
  const list = asks(prompt || "");
  if (!list.length || !project.panels?.length) return { project, unhonored: [] };
  let panels = project.panels;
  const unhonored: string[] = [];
  for (const ask of list) {
    const pool = ask.role ? panels.filter((p) => ask.role!.test(p.name)) : panels.filter((p) => partThickness(p) > 0.4 && p.materialId !== "hardware");
    if (ask.role && !pool.length) {
      unhonored.push(ask.said);
      continue;
    }
    if (ask.stick) {
      const board = squareBoard(ask.thick);
      if (!board) {
        unhonored.push(ask.said);
        continue;
      }
      if (pool.every((p) => stickOk(p, ask.thick) && p.materialId === board.id)) continue;
      panels = panels.map((p) => (ask.role!.test(p.name) ? stickSquare(p, board.face, board.id) : p));
      continue;
    }
    const targets = pool.filter((p) => layerCount(p.materialId, ask.thick) != null && Math.abs(partThickness(p) - ask.thick) > 0.08);
    if (!targets.length) {
      const ok = pool.length > 0 && pool.every((p) => Math.abs(partThickness(p) - ask.thick) < 0.08);
      if (!ok) unhonored.push(ask.said);
      continue;
    }
    if (!targets.every((p) => layersFit(p, stockThickness(p.materialId)! * layerCount(p.materialId, ask.thick)!))) {
      unhonored.push(ask.said);
      continue;
    }
    for (const target of targets) {
      const at = panels.indexOf(target);
      if (at < 0) continue;
      const k = layerCount(panels[at].materialId, ask.thick);
      if (!k) continue;
      const t = stockThickness(panels[at].materialId)! * k;
      panels = thickenFlat(panels, at, t);
    }
  }
  if (panels === project.panels && !unhonored.length) return { project, unhonored };
  return { project: panels === project.panels ? project : { ...project, panels }, unhonored };
}
