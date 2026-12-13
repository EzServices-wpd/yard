/**
 * Spec 006 C2 · size phrases. Size words are parsed and stripped BEFORE noun matching, then said back as plain typed
 * axes ("about knee high bench" → "bench 18 tall"), so every builder reads them the way it reads "18 tall".
 * Typed and phrase axes always win (I21: each holds within 1/2").
 */
import { feetLengthAt, releaseReads } from "./lengthReader";
import { withoutCountGrid } from "./countGrid";
export type Axis = "width" | "height" | "depth";
export type PhraseAxes = Partial<Record<Axis, number>>;

const BED_W: Record<string, number> = { twin: 39, "twin xl": 39, full: 54, double: 54, queen: 60, king: 76, "california king": 72 };
const TALL_FORMS = /\b(?:shel(?:f|ves|ving)|bookcase|bookshel(?:f|ves)|cabinet|pantry|wardrobe|armoire|ladder|hutch|locker)\b/;
const SEAT = /\b(?:stool|chair|seat)\b/;
const TABLE_LIKE = /\b(?:table|workbench|bench top|platform|island|counter)\b/;
const fmt = (n: number) => String(Math.round(n * 1000) / 1000);

/** The axes a prompt's size phrases set, and the prompt with those phrases replaced by plain typed axes. */
export function sizePhrases(prompt: string): { prompt: string; axes: PhraseAxes; phrases: string[] } {
  let s = ` ${prompt} `;
  const axes: PhraseAxes = {};
  const phrases: string[] = [];
  const typedAxis = (a: Axis) => new RegExp(`\\d\\s*(?:"|in(?:ch(?:es)?)?|ft|feet|foot|')?\\s*${a === "width" ? "wide" : a === "depth" ? "deep" : "(?:tall|high)"}\\b`, "i").test(prompt);
  const set = (re: RegExp, a: Axis, v: number | ((m: RegExpMatchArray) => number | null)) => {
    const m = s.match(re);
    if (!m) return;
    const val = typeof v === "number" ? v : v(m);
    s = s.replace(m[0], " ");
    if (val == null || typedAxis(a)) return; // a typed axis wins over a phrase
    if (axes[a] == null) { axes[a] = val; phrases.push(m[0].trim()); }
  };
  const lower = prompt.toLowerCase();
  const seat = SEAT.test(lower);
  set(/\b(?:about|around|roughly|approximately)?\s*knee[\s-]+high\b/i, "height", 18);
  set(/\b(?:about|around|roughly|approximately)?\s*waist[\s-]+high\b/i, "height", 36);
  set(/\b(?:about|around|roughly|approximately)?\s*chest[\s-]+high\b/i, "height", 48);
  set(/\b(?:about|around|roughly|approximately)?\s*counter[\s-]+(?:height|high)\b/i, "height", seat ? 25 : 36);
  set(/\b(?:about|around|roughly|approximately)?\s*bar[\s-]+(?:height|high)\b/i, "height", seat ? 30 : 42);
  set(/\b(?:about|around|roughly)?\s*as wide as an? (california king|twin xl|twin|full|double|queen|king)(?:[\s-]+size)?\s+bed\b/i, "width", (m) => BED_W[m[1].toLowerCase()]);
  const sheet = s.match(/\b(?:half|a half)(?:\s+an?)?[\s-]+(?:sheet of plywood|plywood sheet|sheet)\b|\b(?:a full|full|one|a)\s+(?:sheet of plywood|plywood sheet)\b/i);
  if (sheet) {
    const half = /half/i.test(sheet[0]);
    s = s.replace(sheet[0], " ");
    if (!typedAxis("width")) { axes.width = half ? 48 : 96; phrases.push(sheet[0].trim()); }
    if (TABLE_LIKE.test(lower) && !typedAxis("depth")) axes.depth = 48;
  }
  set(/\b(?:that )?fits? under an? (\d+(?:\.\d+)?)\s*(?:"|in(?:ch(?:es)?)?)?\s*(?:high |tall )?window\b/i, "height", (m) => Number(m[1]));
  const tvM = s.match(/\b(?:that fits |for |to fit |fits )an? (\d{2,3})\s*(?:"|in(?:ch(?:es)?)?)?\s*(?:tv|television)\b/i);
  const tvStand = !!tvM && /\b(?:stand|console|media)\b/.test(lower) && !/\btv\s+(?:stand|console)\b/.test(lower);
  set(/\b(?:that fits |for |to fit |fits )an? (\d{2,3})\s*(?:"|in(?:ch(?:es)?)?)?\s*(?:tv|television)\b/i, "width", (m) => Math.round(Number(m[1]) * 0.87 + 4));
  if (tvStand) s = s.replace(/\b(stand|console|media)\b/i, "TV $1");
  // Fit clause (I21): the measure of a SPACE the build has to fit into is its outer width. A typed width or a typed
  // size (24w, 48 x 16, 28 x 12 x 72) always wins, so the typed axes keep their order. A measure that belongs to a
  // height, a person or an object ("7 foot ceiling", "5 foot kid", "22 inch vase") is never a width.
  const fc = fitClause(s);
  if (fc && fc.space && axes.width == null && !typedWidth(prompt)) {
    axes.width = fc.inches;
    phrases.push(fc.text.trim());
    // The measure moves to the width; the fit words and the noun stay ("for a 24 inch nook" → "for a nook … 24 wide").
    s = s.replace(fc.text, fc.text.replace(FIT_MEASURE, " "));
  }
  // "6 foot shelf" with no axis word: a storage form stands that tall.
  // Other forms already read a bare length on their own long axis (bench, arch, tower), so only storage forms are set here.
  // A count of feet or a part's length is not that height ("bookcase with 2 foot shelves", "2 foot shelves" on a
  // bookcase). The one reader already dropped those, digits the same as words. A leading "N foot shelf" stays:
  // "shelf" is the product, and C2 pins that height.
  // A pair is not one height, including when a feet unit sits between the numbers ("3 ft by 1 ft").
  if (TALL_FORMS.test(lower) && !/\d\s*(?:ft|feet|foot|')?\s*(?:by|x|×)\s*\d/i.test(prompt)) {
    const re = /\b(\d+(?:\.\d+)?)\s*(?:-|\s)?(?:foot|feet|ft|')(?!\s*(?:wide|deep|tall|high|long|by|x|×))(?=\s+[a-z])/i;
    const hit = prompt.match(re);
    const leadingShelf = /^(?:(?:small|a|an|the|large|little|big|tall|short|narrow|wide|long)\s+){0,3}\d+(?:\.\d+)?\s*-?\s*(?:foot|feet|ft|')\s+shel(?:f|ves|ving)\b/i.test(prompt.trim());
    // A comma keeps release's reading of this phrase (NR-1). "bookcase, 3 1/2 ft boards" stays release's build.
    if (hit && (leadingShelf || releaseReads(prompt) || feetLengthAt(prompt, hit.index ?? 0))) set(re, "height", (m) => Number(m[1]) * 12);
  }
  if (!phrases.length) return { prompt, axes, phrases };
  s = s.replace(/\b(?:about|around|roughly|approximately)\s+(?=\s)/gi, " ").replace(/\b(?:a|an)\s+(?=(?:a|an)\b)/gi, "").replace(/\s+/g, " ").trim();
  const said = (Object.entries(axes) as [Axis, number][]).map(([a, v]) => `${fmt(v)} ${a === "width" ? "wide" : a === "depth" ? "deep" : "tall"}`).join(" ");
  return { prompt: `${s} ${said}`.replace(/\s+/g, " ").trim(), axes, phrases };
}

/** A typed width in any form: "28 wide", "28 inches wide", "24w", or the first number of a typed size "28 x 12 x 72". */
export function typedWidth(prompt: string): boolean {
  return /\d\s*(?:"|in(?:ch(?:es)?)?|ft|feet|foot|')?\s*(?:wide|width)\b|\b\d+(?:\.\d+)?\s*w\b/i.test(prompt) || typedSizeTuple(prompt) != null;
}

/**
 * A typed overall size "28 x 12 x 72" / "30 by 12" / "24w x 16d x 30h": the numbers in typed order. Lumber names
 * (2x4, 1x6, 4x4) are stock, not a build size, so a tuple that starts under 6" is not one.
 */
export function typedSizeTuple(prompt: string): number[] | null {
  for (const m of withoutCountGrid(prompt).matchAll(/(?<![\d.\/])(\d+(?:\.\d+)?)\s*(?:"|in(?:ch(?:es)?)?|w)?\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(?:"|in(?:ch(?:es)?)?|d)?(?:\s*(?:x|×|by)\s*(\d+(?:\.\d+)?))?/gi)) {
    if (Number(m[1]) >= 6) return [m[1], m[2], m[3]].filter((x) => x != null).map(Number);
  }
  return null;
}

const UNIT = String.raw`(inches|inch(?![a-z])|in(?![a-z])\.?|"|feet|foot|ft(?![a-z])\.?|')`;
export const FIT_MEASURE = new RegExp(String.raw`(\d+(?:\.\d+)?)\s*-?\s*` + UNIT.replace("(", "(?:") + String.raw`\s*(?:-\s*)?`, "i");
/**
 * Space nouns: the words that name an empty place a build fills, bounded on its sides (a gap, a nook, the space between
 * two things, a wall run). Their measure is the room the build has across, so it is the build's width. Rooms, ceilings,
 * people, pets and objects are not spaces the build fills: a room holds the build, a ceiling bounds its height, and a
 * person or an object is what the build serves or holds.
 */
const SPACE_NOUN = /^(?:gap|space|spot|nook|alcove|niche|recess|opening|cavity|slot|bay|cubby|cubbie|wall|corner|entry|entryway|doorway|hallway|hall|landing|run|span|stretch|width)s?$/i;
const PHRASE_END = /^(?:between|next|near|beside|by|in|into|on|at|under|over|of|with|and|or|so|that|which|for|to|from|behind|above|below|tall|high|deep|wide|long|x|about|around|is|are)$/;
export type FitClause = { text: string; inches: number; noun: string; space: boolean; ceiling: boolean };
/**
 * The fit clause of a prompt: "to fit / fits in / sized for / for / in" + a measure + the noun the measure belongs to,
 * or "the N inches between …" (the measure IS the space). Measures under 12" are part sizes and never a fit.
 */
export function fitClause(text: string): FitClause | null {
  const lead = String.raw`\b(?:(?:to|that|which|will|must|it)\s+fits?|fits?|fitting|fitted\s+(?:to|in(?:to)?)|sized\s+(?:for|to)|made\s+for|for|in|into|inside|within)\s+(?:(?:in|into|inside|within|between)\s+)?(?:a|an|the|my|our|this|that|your)\s+`;
  const between = text.match(new RegExp(lead.replace(String.raw`(?:a|an|the|my|our|this|that|your)\s+`, String.raw`(?:(?:a|an|the|my|our|this|that|your)\s+)?`) + String.raw`(\d+(?:\.\d+)?)\s*-?\s*` + UNIT + String.raw`\s+(?:of\s+(?:space|room)\s+)?between\b`, "i"));
  const m = between ?? text.match(new RegExp(lead + String.raw`(\d+(?:\.\d+)?)\s*-?\s*` + UNIT + String.raw`\s*(?:-\s*)?(?!(?:wide|width|deep|depth|tall|high|height|long|length|dia|diameter|round|x|by|tv|television|monitor|screen)\b)((?:[a-z]+)(?:\s+[a-z]+){0,2})`, "i"));
  if (!m) return null;
  const inches = Number(m[1]) * (/^(?:feet|foot|ft|')/i.test(m[2]) ? 12 : 1);
  if (!(inches >= 12 && inches <= 120)) return null;
  if (between) return { text: m[0], inches, noun: "between", space: true, ceiling: false };
  // The measure belongs to the head of its noun phrase: the last word before a preposition, a conjunction or the end
  // ("31.5 inch bathroom alcove, 78 tall" → alcove; "15 inch space next to the fridge" → space; "5 foot kid" → kid).
  const words: string[] = [];
  for (const w of m[3].toLowerCase().split(/\s+/)) { if (PHRASE_END.test(w)) break; words.push(w); }
  const noun = words[words.length - 1] ?? "";
  // Only the measure and its noun phrase belong to the clause; the words after it stay where they were.
  const said = m[0].slice(0, m[0].length - m[3].length) + m[3].split(/\s+/).slice(0, words.length).join(" ");
  return { text: said, inches, noun, space: SPACE_NOUN.test(noun), ceiling: /^ceilings?$/.test(noun) };
}

/**
 * One notion of the place a size is typed against. A wall opening is measured across and up.
 * A floor or a surface is measured across and back. Every reader asks this, so the choice is not
 * a list of prompts.
 */
export type PlaceKind = "opening" | "surface";

const OPENING_PLACE =
  /^(?:closets?|niches?|alcoves?|cut-?outs?|doorways?|nooks?|recess(?:es)?)$/i;
/** Surfaces you set a build on. A garden is ground, the same kind as a yard. */
const SURFACE_PLACE =
  /^(?:spots?|corners?|floors?|garages?|backyards?|yards?|patios?|tables?|gardens?)$/i;
/** Outdoor ground people size in feet. A spot, a corner, a floor and a table stay inches unless a feet unit is written. */
const FOOT_GROUND = /^(?:yards?|backyards?|gardens?|patios?|garages?)$/i;
/** A ground-plan building sold by the foot, the same reading as a 4×8 bed. */
const FOOT_PLAN = /\b(?:playhouses?|greenhouses?|sheds?|cabins?)\b/i;

export function placeKind(noun: string): PlaceKind | null {
  if (OPENING_PLACE.test(noun)) return "opening";
  if (SURFACE_PLACE.test(noun)) return "surface";
  return null;
}

export type PlacePair = {
  kind: PlaceKind;
  /** Inches. A feet pair is already converted. */
  width: number;
  other: number;
  /** Opening → the second number is height. Surface, and a pair with no place noun, → depth. */
  otherAxis: "height" | "depth";
};

const PLACE_NOUN =
  /\b(closets?|niches?|alcoves?|cut-?outs?|doorways?|nooks?|recess(?:es)?|spots?|corners?|floors?|garages?|backyards?|yards?|patios?|tables?|gardens?)\b/i;
/** A place lead. "in" counts only as the preposition ("in a niche"), never the inch unit and never the "in" of "built-in". */
const PLACE_LEAD =
  /\b(?:fitted\s+to|to\s+fit|(?:that|which)\s+fits?|fits?(?:\s+in(?:to)?)?|into|inside|within|between|for)\b[^.]{0,60}$|\bin\s+(?:a|an|the|my|our)\b[^.]{0,40}$/i;
const NUM = String.raw`(\d+(?:\.\d+)?)(?![\d.])`;
const PLACE_PAIR = new RegExp(
  NUM +
    String.raw`(\s*(?:ft|feet|foot|'|in(?:ch(?:es)?)?|"))?\s*(?:x|×|by)\s*` +
    NUM +
    String.raw`(\s*(?:ft|feet|foot|'|in(?:ch(?:es)?)?|"))?(?:\s*(?:x|×|by)\s*` +
    NUM +
    ")?",
  "gi",
);

/**
 * A lumber nominal (1x6, 2x4, 1x6x8) is stock, not a place. The same numbers as the unlabeled-size
 * reader. A feet unit or a fraction ("2 by 1.5 ft") is a place size, not a board name.
 */
function lumberNominal(a: number, b: number, c: number | undefined, unit: string): boolean {
  if (/ft|feet|foot|'/i.test(unit)) return false;
  if (!Number.isInteger(a) || !Number.isInteger(b) || (c != null && !Number.isInteger(c))) return false;
  if (c != null && Number.isFinite(c)) return a <= 4 && b <= 12 && c <= 16;
  return a <= 4 && b <= 12;
}

/**
 * A bare partner shares a feet unit only when reading it as inches is not a real size for the class:
 * under 7 inches (a 2" desk, a 2" workbench). 7–12 is a normal shelf, bench, bookcase, or console
 * depth and stays inches ("3 ft by 12 deep" is 36 × 12, not 36 × 144).
 */
export function bareSharesFeet(n: number): boolean {
  return n > 0 && n < 7;
}

/**
 * Inches for one number of a pair. A feet unit on this number is feet. An inch unit is inches.
 * A bare partner takes the other number's feet unit only when `bareSharesFeet` says the inch
 * reading is implausible. A larger bare partner is already inches (4 ft by 18 is 48 × 18).
 */
export function pairInches(n: number, unit: string, other: string, feet: boolean): number {
  if (/ft|feet|foot|'/i.test(unit)) return n * 12;
  if (/in(?:ch(?:es)?)?|"/i.test(unit)) return n;
  if (!unit && /ft|feet|foot|'/i.test(other)) return bareSharesFeet(n) ? n * 12 : n;
  return feet ? n * 12 : n;
}

/**
 * The slot order a typed legend names (24x36x18 (W x D x H), 36 x 24 x 48 WxHxD, LxWxH): the
 * triple's three numbers bind to those axes. Null when no complete legend is typed.
 */
export function tripleOrderLegend(lower: string): ("width" | "depth" | "height")[] | null {
  const word = "(width|wide|length|long|depth|deep|height|high|tall|[lwdh])";
  const m = lower.match(new RegExp("(?<![\\w.])" + word + "\\s*[x×*]\\s*" + word + "\\s*[x×*]\\s*" + word + "(?![\\w])"));
  if (!m) return null;
  const toks = [m[1], m[2], m[3]];
  const hasL = toks.some((t) => t === "l" || t === "length" || t === "long");
  const axis = (t: string): "width" | "depth" | "height" => {
    if (t === "l" || t === "length" || t === "long") return "width";
    if (t === "w" || t === "width" || t === "wide") return hasL ? "depth" : "width";
    if (t === "d" || t === "depth" || t === "deep") return "depth";
    return "height";
  };
  const order = toks.map(axis);
  return new Set(order).size === 3 ? order : null;
}

/**
 * An unlabeled triple on a freestanding tall carcase. The one number that only
 * makes sense as a standing height (counter height or more, the only one that tall,
 * a foot over the next, with a real depth beside it) becomes the height. A short
 * wardrobe or pantry (36x24x48) stands up too, not only a 66"+ one. The other two stay in the
 * order typed: width, then depth. Null when no number is uniquely that tall,
 * so a wide dresser-sized triple and a two-tall triple keep the slot order.
 */
export function standingHeightOfTriple(
  a: number,
  b: number,
  c: number,
): { width: number; height: number; depth: number } | null {
  if (![a, b, c].every((n) => Number.isFinite(n) && n > 0)) return null;
  const nums = [a, b, c];
  const big = Math.max(...nums);
  const small = Math.min(...nums);
  const mid = a + b + c - big - small;
  if (nums.filter((n) => Math.abs(n - big) < 0.05).length !== 1) return null;
  const rest = nums.filter((n) => Math.abs(n - big) >= 0.05);
  // The depth it would read is the guard, not the middle number: a 72" wide wardrobe (72x24x84) still stands 84" tall.
  if (big < 36 || rest[1] >= 66 || small > 36 || big < mid + 12) return null;
  return { width: rest[0], depth: rest[1], height: big };
}

/**
 * Shortest height at which an opening's second number is the height. Shorter than this, it is the
 * depth (a 14" or 20" bookcase nook) and the class height stays. A closet's 60–80 is tall enough.
 */
export function classMinHeightIn(prompt: string): number {
  const p = prompt.toLowerCase();
  if (/\bbook(?:case|shelf)\b/.test(p)) return 36;
  if (/\bdresser\b/.test(p)) return 36;
  if (/\bshel(?:f|ves)\b/.test(p) && !/\b(?:wardrobe|armoire)\b/.test(p)) return 18;
  if (/\b(?:closet|wardrobe|pantry|armoire)\b/.test(p)) return 48;
  if (/\bvanity\b/.test(p)) return 34;
  return 30;
}

/**
 * Depth the class fills in when nobody typed one.
 */
export function classDepthIn(prompt: string): number {
  const p = prompt.toLowerCase();
  if (/\bbook(?:case|shelf)\b/.test(p)) return 12;
  if (/\bdresser\b/.test(p)) return 18;
  if (/\b(?:desk|workbench)\b/.test(p)) return 24;
  if (/\bvanity\b/.test(p)) return 21;
  if (/\b(?:sideboard|credenza|buffet)\b/.test(p)) return 16;
  if (/\bshel(?:f|ves)\b/.test(p) && !/\b(?:wardrobe|armoire)\b/.test(p)) return 12;
  if (/\bbench\b/.test(p)) return 16;
  return 16;
}

/**
 * A two-number size typed against a place. A tall opening reads width × height. A shallow opening,
 * and a surface, read width × depth.
 * A triple is not one: release keeps its own order. A lumber nominal is not one either.
 * Feet in the pair become inches (6×6 on a yard, or a playhouse, is 72 × 72), never a 6 inch footprint.
 */
export function placePair(prompt: string): PlacePair | null {
  const text = prompt.replace(/×/g, "x");
  for (const m of text.matchAll(new RegExp(PLACE_PAIR.source, "gi"))) {
    const third = m[5] != null ? Number(m[5]) : undefined;
    const a = Number(m[1]);
    const b = Number(m[3]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    // A third number is a triple. Release already orders it. A lumber triple is stock.
    if (third != null || lumberNominal(a, b, third, `${m[2] ?? ""} ${m[4] ?? ""}`)) continue;
    const at = m.index ?? 0;
    const before = text.slice(Math.max(0, at - 80), at);
    const after = text.slice(at + m[0].length, at + m[0].length + 40);
    const lead = PLACE_LEAD.test(before);
    const noun = (after.match(PLACE_NOUN)?.[1] ?? (lead ? before.match(PLACE_NOUN)?.[1] : undefined) ?? "").toLowerCase();
    const kind = noun ? placeKind(noun) : null;
    const unitA = m[2] ?? "";
    const unitB = m[4] ?? "";
    // The product's own pair ("side table 18 by 24", "bench 48 by 16") has no place lead and no place noun after it.
    if (!lead && !kind) continue;
    // "frame for a mirror 2ft x 3ft": the feet pair measures the object, not a place the build stands on.
    // A bare pair after "for" ("bed for my dog 30 x 40") is still the build's footprint.
    const feetLabeled = /ft|feet|foot|'/i.test(`${unitA} ${unitB}`);
    if (lead && !kind && feetLabeled && !FOOT_PLAN.test(text)) continue;
    const inch = /in(?:ch(?:es)?)?|"/i.test(unitA + unitB);
    const feetSaid = /ft|feet|foot|'/i.test(unitA + unitB);
    const bareFeet =
      !inch &&
      !feetSaid &&
      a > 0 &&
      a <= 12 &&
      b > 0 &&
      b <= 12 &&
      (FOOT_GROUND.test(noun) || FOOT_PLAN.test(text));
    const feet = feetSaid || bareFeet;
    const width = pairInches(a, unitA, unitB, feet);
    const other = pairInches(b, unitB, unitA, feet);
    if (!(width > 0 && width <= 600 && other > 0 && other <= 600)) continue;
    const resolved: PlaceKind = kind ?? "surface";
    // The second number is the opening's height only when it is at least the class's minimum
    // height (30 by 80 closet → 80 tall). A shorter second number is the depth (30 by 14 nook).
    const tallOpening = resolved === "opening" && other >= classMinHeightIn(text);
    return { kind: resolved, width, other, otherAxis: tallOpening ? "height" : "depth" };
  }
  return null;
}
