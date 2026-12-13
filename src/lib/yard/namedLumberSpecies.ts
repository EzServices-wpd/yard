/**
 * Named lumber species class pack — single source for densify/Buy identity.
 * Spoken maple/oak/cherry/… bind to lumber-1x4-8 and label as "Maple 1×4" etc.
 * Do not hand-maintain divergent lists in catalog / detectMaterial / display.
 *
 * Pack data mirrors named-lumber-species.json (curated ~39 retail/craft species).
 */
import { lumberNominalRe, stockSizeSource } from "./stockToken";

/** Part-bound species are blanked by partBoundStock once that module has loaded. Identity until then. */
let maskPartSpecies: (prompt: string) => string = (prompt) => prompt;
export function setPartSpeciesMask(fn: (prompt: string) => string) {
  maskPartSpecies = fn;
}

export type NamedLumberSpecies = {
  id: string;
  display: string;
  aliases: string[];
  densifyLabel: string;
  notes?: string;
};

export const CATALOG_LUMBER_BIND = "lumber-1x4-8" as const;

export const NAMED_LUMBER_SPECIES: NamedLumberSpecies[] = [
  {
    id: "cedar",
    display: "Cedar",
    aliases: [
      "cedar",
      "cedar 1x4",
      "cedar board",
      "cedar lumber",
      "western red cedar",
      "red cedar",
      "aromatic cedar",
      "cedar plank",
    ],
    densifyLabel: "Cedar 1×4",
  },
  {
    id: "pine",
    display: "Pine",
    aliases: [
      "pine",
      "pine 1x4",
      "pine board",
      "pine lumber",
      "white pine",
      "eastern white pine",
      "southern yellow pine",
      "syp",
      "yellow pine",
      "ponderosa pine",
      "clear pine",
    ],
    densifyLabel: "Pine 1×4",
  },
  {
    id: "redwood",
    display: "Redwood",
    aliases: [
      "redwood",
      "redwood 1x4",
      "redwood board",
      "redwood lumber",
      "california redwood",
      "coast redwood",
    ],
    densifyLabel: "Redwood 1×4",
  },
  {
    id: "spruce",
    display: "Spruce",
    aliases: [
      "spruce",
      "spruce 1x4",
      "spruce board",
      "sitka spruce",
      "white spruce",
      "spf",
    ],
    densifyLabel: "Spruce 1×4",
  },
  {
    id: "fir",
    display: "Fir",
    aliases: [
      "fir",
      "fir 1x4",
      "fir board",
      "douglas fir",
      "doug fir",
      "douglas-fir",
      "hemi-fir",
    ],
    densifyLabel: "Fir 1×4",
  },
  {
    id: "hemlock",
    display: "Hemlock",
    aliases: [
      "hemlock",
      "hemlock 1x4",
      "hemlock board",
      "western hemlock",
      "eastern hemlock",
    ],
    densifyLabel: "Hemlock 1×4",
  },
  {
    id: "cypress",
    display: "Cypress",
    aliases: [
      "cypress",
      "cypress 1x4",
      "cypress board",
      "bald cypress",
      "baldcypress",
      "pond cypress",
    ],
    densifyLabel: "Cypress 1×4",
  },
  {
    id: "balsa",
    display: "Balsa",
    aliases: [
      "balsa",
      "balsa 1x4",
      "balsa board",
      "balsa wood",
      "balsa stick",
    ],
    densifyLabel: "Balsa 1×4",
  },
  {
    id: "basswood",
    display: "Basswood",
    aliases: [
      "basswood",
      "basswood 1x4",
      "basswood board",
      "linden",
      "limewood",
    ],
    densifyLabel: "Basswood 1×4",
  },
  {
    id: "maple",
    display: "Maple",
    aliases: [
      "maple",
      "maple 1x4",
      "maple board",
      "maple lumber",
      "hard maple",
      "soft maple",
      "sugar maple",
      "rock maple",
      "birdseye maple",
    ],
    densifyLabel: "Maple 1×4",
  },
  {
    id: "oak",
    display: "Oak",
    aliases: [
      "oak",
      "oak 1x4",
      "oak board",
      "oak lumber",
      "red oak",
      "white oak",
      "quartersawn oak",
      "whiteoak",
      "redoak",
    ],
    densifyLabel: "Oak 1×4",
  },
  {
    id: "walnut",
    display: "Walnut",
    aliases: [
      "walnut",
      "walnut 1x4",
      "walnut board",
      "walnut lumber",
      "black walnut",
      "american walnut",
    ],
    densifyLabel: "Walnut 1×4",
  },
  {
    id: "cherry",
    display: "Cherry",
    aliases: [
      "cherry",
      "cherry 1x4",
      "cherry board",
      "cherry lumber",
      "black cherry",
      "american cherry",
    ],
    densifyLabel: "Cherry 1×4",
  },
  {
    id: "birch",
    display: "Birch",
    aliases: [
      "birch",
      "birch 1x4",
      "birch board",
      "yellow birch",
      "white birch",
      "paper birch",
    ],
    densifyLabel: "Birch 1×4",
  },
  {
    id: "poplar",
    display: "Poplar",
    aliases: [
      "poplar",
      "poplar 1x4",
      "poplar board",
      "yellow poplar",
      "tulip poplar",
      "tuliptree",
    ],
    densifyLabel: "Poplar 1×4",
  },
  {
    id: "ash",
    display: "Ash",
    aliases: [
      "ash",
      "ash 1x4",
      "ash board",
      "white ash",
      "black ash",
      "green ash",
    ],
    densifyLabel: "Ash 1×4",
  },
  {
    id: "alder",
    display: "Alder",
    aliases: [
      "alder",
      "alder 1x4",
      "alder board",
      "red alder",
      "western alder",
    ],
    densifyLabel: "Alder 1×4",
  },
  {
    id: "beech",
    display: "Beech",
    aliases: [
      "beech",
      "beech 1x4",
      "beech board",
      "american beech",
    ],
    densifyLabel: "Beech 1×4",
  },
  {
    id: "hickory",
    display: "Hickory",
    aliases: [
      "hickory",
      "hickory 1x4",
      "hickory board",
      "pecan",
      "pecan hickory",
    ],
    densifyLabel: "Hickory 1×4",
  },
  {
    id: "aspen",
    display: "Aspen",
    aliases: [
      "aspen",
      "aspen 1x4",
      "aspen board",
      "quaking aspen",
      "popple",
    ],
    densifyLabel: "Aspen 1×4",
  },
  {
    id: "sycamore",
    display: "Sycamore",
    aliases: [
      "sycamore",
      "sycamore 1x4",
      "sycamore board",
      "american sycamore",
    ],
    densifyLabel: "Sycamore 1×4",
  },
  {
    id: "elm",
    display: "Elm",
    aliases: [
      "elm",
      "elm 1x4",
      "elm board",
      "red elm",
      "slippery elm",
      "american elm",
    ],
    densifyLabel: "Elm 1×4",
  },
  {
    id: "butternut",
    display: "Butternut",
    aliases: [
      "butternut",
      "butternut 1x4",
      "butternut board",
      "white walnut",
    ],
    densifyLabel: "Butternut 1×4",
  },
  {
    id: "cottonwood",
    display: "Cottonwood",
    aliases: [
      "cottonwood",
      "cottonwood 1x4",
      "cottonwood board",
      "eastern cottonwood",
    ],
    densifyLabel: "Cottonwood 1×4",
  },
  {
    id: "mahogany",
    display: "Mahogany",
    aliases: [
      "mahogany",
      "mahogany 1x4",
      "mahogany board",
      "genuine mahogany",
      "honduran mahogany",
      "american mahogany",
      "philippine mahogany",
      "khaya",
      "african mahogany",
    ],
    densifyLabel: "Mahogany 1×4",
  },
  {
    id: "teak",
    display: "Teak",
    aliases: [
      "teak",
      "teak 1x4",
      "teak board",
      "teak lumber",
      "burmese teak",
    ],
    densifyLabel: "Teak 1×4",
  },
  {
    id: "sapele",
    display: "Sapele",
    aliases: [
      "sapele",
      "sapele 1x4",
      "sapele board",
      "sapelli",
    ],
    densifyLabel: "Sapele 1×4",
  },
  {
    id: "padauk",
    display: "Padauk",
    aliases: [
      "padauk",
      "padauk 1x4",
      "padouk",
      "african padauk",
    ],
    densifyLabel: "Padauk 1×4",
  },
  {
    id: "purpleheart",
    display: "Purpleheart",
    aliases: [
      "purpleheart",
      "purple heart",
      "purpleheart 1x4",
      "amaranth",
    ],
    densifyLabel: "Purpleheart 1×4",
  },
  {
    id: "ipe",
    display: "Ipe",
    aliases: [
      "ipe",
      "ipe 1x4",
      "ipe decking",
      "brazilian walnut",
    ],
    densifyLabel: "Ipe 1×4",
  },
  {
    id: "ebony",
    display: "Ebony",
    aliases: [
      "ebony",
      "ebony 1x4",
      "ebony board",
      "gaboon ebony",
      "macassar ebony",
    ],
    densifyLabel: "Ebony 1×4",
  },
  {
    id: "rosewood",
    display: "Rosewood",
    aliases: [
      "rosewood",
      "rosewood 1x4",
      "indian rosewood",
      "cocobolo",
    ],
    densifyLabel: "Rosewood 1×4",
  },
  {
    id: "wenge",
    display: "Wenge",
    aliases: [
      "wenge",
      "wenge 1x4",
      "wenge board",
    ],
    densifyLabel: "Wenge 1×4",
  },
  {
    id: "zebrawood",
    display: "Zebrawood",
    aliases: [
      "zebrawood",
      "zebra wood",
      "zebrawood 1x4",
      "zebrano",
    ],
    densifyLabel: "Zebrawood 1×4",
  },
  {
    id: "bamboo",
    display: "Bamboo",
    aliases: [
      "bamboo",
      "bamboo 1x4",
      "bamboo board",
      "bamboo lumber",
      "bamboo plank",
    ],
    densifyLabel: "Bamboo 1×4",
    notes: "Catalog also has bamboo-skewer-12. Prefer skewer when prompt says skewer; else named bamboo lumber binds lumber-1x4-8 for densify/buy identity.",
  },
  {
    id: "mesquite",
    display: "Mesquite",
    aliases: [
      "mesquite",
      "mesquite 1x4",
      "mesquite board",
    ],
    densifyLabel: "Mesquite 1×4",
  },
  {
    id: "osage",
    display: "Osage",
    aliases: [
      "osage",
      "osage orange",
      "osage 1x4",
      "hedge apple",
      "bois d'arc",
    ],
    densifyLabel: "Osage 1×4",
  },
  {
    id: "locust",
    display: "Locust",
    aliases: [
      "locust",
      "black locust",
      "locust 1x4",
      "honey locust",
    ],
    densifyLabel: "Locust 1×4",
  },
  {
    id: "sweetgum",
    display: "Sweetgum",
    aliases: [
      "sweetgum",
      "sweet gum",
      "sweetgum 1x4",
      "redgum",
    ],
    densifyLabel: "Sweetgum 1×4",
  },
];

export const NAMED_LUMBER_IDS: string[] = NAMED_LUMBER_SPECIES.map((s) => s.id);

export const NAMED_LUMBER_ID_SET = new Set(NAMED_LUMBER_IDS);

/** Escape a spoken alias for RegExp (literal match). */
function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Alias → species, longest alias first (specific before generic). */
function aliasIndex(): { alias: string; species: NamedLumberSpecies }[] {
  const rows: { alias: string; species: NamedLumberSpecies }[] = [];
  for (const species of NAMED_LUMBER_SPECIES) {
    for (const alias of species.aliases) {
      rows.push({ alias: alias.toLowerCase(), species });
    }
  }
  rows.sort((a, b) => b.alias.length - a.alias.length || a.alias.localeCompare(b.alias));
  return rows;
}

const ALIAS_INDEX = aliasIndex();

const STOCK_CLAUSE = /\b(?:made\s+of|made\s+from|using|from)\s+/gi;

/** A lumber nominal (2x4, 1x4s) — not a 36x48 window or a 60x30 desk. */
const LUMBER_NOMINAL = lumberNominalRe("i");

/** Craft / sheet / pipe words that are a stock pick even when no species is named. A 4x10 is that sheet, not the tail of 24x10. */
const OTHER_STOCK = new RegExp(
  String.raw`\b(?:plywood|sheet goods|popsicles?|craft sticks?|jumbo(?:\s+(?:craft|popsicle))?|mini(?:\s+(?:craft|popsicle))?|giant(?:\s+(?:craft|popsicle))?|pvc|schedule\s*40|straws?|toothpicks?|dowels?|skewers?|bamboo sticks?|kebab sticks?|legos?|closet rods?|closet poles?|paper towel)\b|${stockSizeSource(String.raw`4\s*[x×]\s*10`, "word")}`,
  "i",
);

export type StockClause = { start: number; end: number; tail: string };

/**
 * Every "from / made of / made from / using …" clause, in order.
 * The tail stops at a period, semicolon, or "then" so a later sentence is its own clause.
 */
export function stockClauses(prompt: string): StockClause[] {
  const text = prompt || "";
  const re = new RegExp(STOCK_CLAUSE.source, "gi");
  const out: StockClause[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const tailStart = m.index + m[0].length;
    const rest = text.slice(tailStart);
    const cut = rest.search(/[.\n;]|\bthen\b/i);
    const raw = cut >= 0 ? rest.slice(0, cut) : rest;
    const tail = raw.trim();
    const end = tailStart + raw.length;
    if (tail) out.push({ start: m.index, end, tail });
  }
  return out;
}

function speciesInText(text: string, legPrompt = text): NamedLumberSpecies | null {
  const lower = (text || "").toLowerCase();
  const leg = spokenLegSpecies(legPrompt);
  const body = leg ? lower.replace(leg.phrase, " ") : lower;
  for (const { alias, species } of ALIAS_INDEX) {
    if (aliasToRegExp(alias).test(body)) return species;
  }
  return null;
}

/** True when this clause actually names a stock, not "from the back wall". */
export function tailLooksLikeStock(tail: string): boolean {
  const t = tail || "";
  if (LUMBER_NOMINAL.test(t) || OTHER_STOCK.test(t)) return true;
  return speciesInText(t) != null;
}

/** Catalog aliases for lumber-1x4-8: size codes + every pack alias (longest first). */
export function catalogLumberAliases(sizeAliases: string[] = ["1x4", "one by four"]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const a of [...sizeAliases, ...ALIAS_INDEX.map((r) => r.alias)]) {
    const key = a.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a);
  }
  return out;
}

/** Catalog tags: base + every species id. */
export function catalogLumberTags(base: string[] = ["lumber", "trim", "shelf"]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of [...base, ...NAMED_LUMBER_IDS]) {
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

/**
 * Compiled once per alias. Every pattern here is built without the g/y flags, so a shared RegExp keeps no
 * lastIndex between calls and test/match answer exactly as a freshly built one would (aliasRegExpCache.test.ts).
 */
const ALIAS_RE = new Map<string, RegExp>();
const LEG_RE = new Map<string, RegExp>();

/** Word-bounded regex for one alias (multi-word: flexible whitespace). */
export function aliasToRegExp(alias: string): RegExp {
  const hit = ALIAS_RE.get(alias);
  if (hit) return hit;
  const bits = alias.trim().toLowerCase().split(/\s+/).map(escapeRe);
  const re = bits.length === 1 ? new RegExp(`\\b${bits[0]}\\b`) : new RegExp(`\\b${bits.join("\\s+")}\\b`);
  ALIAS_RE.set(alias, re);
  return re;
}

/**
 * detectMaterial phrases for named lumber → lumber-1x4-8.
 * Longest alias first. Caller must place bamboo-skewer ahead of these.
 */
export function namedLumberDetectPhrases(): [RegExp, string][] {
  const seen = new Set<string>();
  const out: [RegExp, string][] = [];
  for (const { alias } of ALIAS_INDEX) {
    if (seen.has(alias)) continue;
    seen.add(alias);
    out.push([aliasToRegExp(alias), CATALOG_LUMBER_BIND]);
  }
  return out;
}

/**
 * A species word sitting against a sheet-form word. Thickness and a 4×8 / 4×10 may sit between
 * ("oak plywood", "oak ply", "3/4 oak sheet", "plywood of walnut"). A part word may not
 * ("oak table with a plywood top" is not this). "boards" is the board form, not a sheet.
 * Longest alias is first in the alternation, so "red oak" wins over "oak".
 */
const SHEET_GAP_THICK = String.raw`(?:\d+\s*\/\s*\d+|\d+(?:\.\d+)?|half(?:\s*|-)?inch|quarter(?:\s*|-)?inch|three[\s-]?quarters?)`;
const SHEET_GAP_UNIT = String.raw`(?:inch(?:es)?|in\b|["″])`;
const SHEET_GAP_SIZE = stockSizeSource(String.raw`4\s*[x×]\s*(?:8|10)`, "word");
const SHEET_GAP = String.raw`(?:\s+${SHEET_GAP_THICK}(?:\s*${SHEET_GAP_UNIT})?|\s+${SHEET_GAP_UNIT}|\s+thick|\s+${SHEET_GAP_SIZE})*`;
const SHEET_FORM = String.raw`(?:plywood|ply|sheets?)`;
/** A sheet phrase that names a part ("a maple plywood top", "oak ply back") is that part's stock, not the build's. */
const SHEET_PART = String.raw`(?!\s+(?:countertops?|tabletops?|tops?|backs?|backers?|backboards?|sides?|shel(?:f|ves)|bottoms?|drawers?|doors?|end\s+panels?|panels?|aprons?|rails?|lids?|fronts?|dividers?|legs?|seats?|floors?|faces?|edg(?:e|es|ing)|trim|siding|sheathing|roofs?)\b)`;
/**
 * A negation lead-in directly against a species word or species-sheet phrase ("no", "without (any)", "not", "avoid(ing)", "skip(ping)", "excluding", "except",
 * "never use", "don't use", "do not want", "instead of", "rather than", "not made of"). "no doors in birch plywood" does not match: "no" sits on "doors".
 */
const SPECIES_NEGATION_BEFORE = /(?:^|[^a-z'])(?:no|without|not|avoid(?:ing)?|skip(?:ping)?|exclud(?:e|ing)|except(?:\s+for)?|other\s+than|never(?:\s+use)?|(?:do\s*not|don'?t|dont)(?:\s+(?:use|want|need))?|(?:i|we)\s+(?:do\s*not|don'?t|dont)\s+want|instead\s+of|rather\s+than|not\s+made\s+(?:of|from|out\s+of))\s+(?:(?:any|the|a|an)\s+)?$/i;
/** "nothing other than oak", "no wood except walnut", "no species but maple": the species after it is the only one wanted, never ruled out. */
const SPECIES_ONLY_BEFORE = /(?:^|[^a-z'])(?:nothing|none|no(?:\s+[a-z]+){0,2}?)\s+(?:other\s+than|except(?:\s+for)?|but)\s+(?:(?:any|the|a|an)\s+)?$/i;
/** A species the negation reaches through a list: "no birch or pine plywood", "without birch plywood or pine plywood". */
const negationListTail = (): RegExp =>
  new RegExp(String.raw`\b(?:${speciesAliasAlt()})\b(?:\s+(?:plywood|ply|sheets?|lumber|wood|boards?))?\s*(?:,\s*(?:or|nor|and)\s+|\s+(?:or|nor|and)\s+|\s*\/\s*)$`, "i");

function speciesAliasAlt(): string {
  return ALIAS_INDEX.map(({ alias }) => alias.trim().split(/\s+/).map(escapeRe).join("\\s+")).join("|");
}

function speciesSheetSource(guardPart: boolean): string {
  const alt = speciesAliasAlt();
  const part = guardPart ? SHEET_PART : "";
  return String.raw`\b(?:${alt})\b${SHEET_GAP}\s+${SHEET_FORM}\b${part}|\b${SHEET_FORM}\b(?:\s+of)?${SHEET_GAP}\s+(?:${alt})\b${part}|\b${SHEET_GAP_THICK}(?:\s*${SHEET_GAP_UNIT})?\s+(?:${alt})\b${SHEET_GAP}\s+${SHEET_FORM}\b${part}`;
}

/** True when a negation lead-in sits directly before this index, or before the species list it ends ("no birch or pine plywood"; not "no doors in birch plywood"). */
export function speciesPhraseNegated(text: string, at: number): boolean {
  let head = (text || "").slice(0, Math.max(0, at));
  for (let i = 0; i < 4; i++) {
    if (SPECIES_ONLY_BEFORE.test(head)) return false;
    if (SPECIES_NEGATION_BEFORE.test(head)) return true;
    const m = negationListTail().exec(head);
    if (!m) return false;
    head = head.slice(0, m.index);
  }
  return false;
}

let speciesSheetRe: RegExp | null = null;
function speciesBesideSheetPattern(): RegExp {
  if (speciesSheetRe) return speciesSheetRe;
  speciesSheetRe = new RegExp(speciesSheetSource(true), "i");
  return speciesSheetRe;
}

function blankSpeciesWords(chunk: string): string {
  let out = chunk;
  for (const { alias } of ALIAS_INDEX) {
    out = out.replace(new RegExp(aliasToRegExp(alias).source, "gi"), (w) => " ".repeat(w.length));
  }
  return out;
}

/**
 * Blank every species word a negation lead-in reaches: the species in a species-plywood phrase ("no pine plywood doors", "don't use birch plywood"),
 * and a bare species ("no walnut", "without cedar", "no pine boards"), including a list ("no birch or pine plywood") and a trailing
 * "birch plywood is not wanted". The sheet word stays, so "no birch plywood" is still plywood and is not birch.
 */
export function dropNegatedSpeciesSheets(text: string): string {
  const src = text || "";
  const cuts: { start: number; end: number }[] = [];
  const sheetRe = new RegExp(speciesSheetSource(false), "gi");
  for (const m of src.matchAll(sheetRe)) {
    const at = m.index ?? 0;
    if (speciesPhraseNegated(src, at)) cuts.push({ start: at, end: at + m[0].length });
  }
  const wordRe = new RegExp(String.raw`\b(?:${speciesAliasAlt()})\b`, "gi");
  for (const m of src.matchAll(wordRe)) {
    const at = m.index ?? 0;
    if (/\d/.test(m[0])) continue;
    if (speciesPhraseNegated(src, at) || speciesNotWantedAfter(src, at + m[0].length)) cuts.push({ start: at, end: at + m[0].length });
  }
  if (!cuts.length) return src;
  let out = src;
  const done = new Set<number>();
  for (const c of cuts.sort((a, b) => b.start - a.start)) {
    if (done.has(c.start)) continue;
    done.add(c.start);
    out = out.slice(0, c.start) + blankSpeciesWords(out.slice(c.start, c.end)) + out.slice(c.end);
  }
  return out;
}

/** The species words a negation reaches in this text ("no birch plywood" → ["birch"]), as typed. */
export function negatedSpeciesWords(text: string): string[] {
  const src = text || "";
  const dropped = dropNegatedSpeciesSheets(src);
  if (dropped === src) return [];
  const out: string[] = [];
  const wordRe = new RegExp(String.raw`\b(?:${speciesAliasAlt()})\b`, "gi");
  for (const m of src.matchAll(wordRe)) {
    const at = m.index ?? 0;
    if (!dropped.slice(at, at + m[0].length).trim() && !out.includes(m[0].toLowerCase())) out.push(m[0].toLowerCase());
  }
  return out;
}

/** "birch plywood is not wanted" / "pine isn't needed": the negation follows the species phrase. */
function speciesNotWantedAfter(text: string, end: number): boolean {
  return /^(?:\s+(?:plywood|ply|sheets?|lumber|wood|boards?))?\s+(?:(?:is|are)\s+)?(?:not|isn'?t|aren'?t)\s+(?:wanted|needed|allowed|ok|okay|acceptable)\b/i.test((text || "").slice(end));
}

/** True when a species word and a sheet-form word (plywood, ply, sheet) name one stock. */
export function speciesBesideSheet(text: string): boolean {
  return speciesBesideSheetPattern().test(dropNegatedSpeciesSheets(text || ""));
}

/** The species named against a sheet-form word, in order ("maple top, pine plywood carcass" is pine), not the first species anywhere in the prompt. */
export function speciesOfSheetPhrase(text: string): NamedLumberSpecies[] {
  const re = new RegExp(speciesBesideSheetPattern().source, "gi");
  const out: NamedLumberSpecies[] = [];
  // A negated species phrase is not asked. A species bound to one part ("doors from pine plywood") is that part's, not the build's.
  for (const m of maskPartSpecies(dropNegatedSpeciesSheets(text || "")).matchAll(re)) {
    const hit = ALIAS_INDEX.find(({ alias }) => new RegExp("\\b" + alias.split(/\s+/).map(escapeRe).join("\\s+") + "\\b", "i").test(m[0]));
    if (hit && !out.includes(hit.species)) out.push(hit.species);
  }
  return out;
}

/** The text with each species-against-sheet phrase said as the plain sheet ("cedar plywood" → "plywood"). */
export function withoutSpeciesSheet(text: string): string {
  const re = new RegExp(speciesBesideSheetPattern().source, "gi");
  return dropNegatedSpeciesSheets(text || "").replace(re, " plywood ");
}

/** The prompt named sheet stock: the word plywood, or a species against a sheet-form word. */
export function promptTypedSheet(prompt: string): boolean {
  return /\bplywood\b/i.test(prompt || "") || speciesBesideSheet(prompt || "");
}

/** Spoken-stock test used by followOnNamesStock / explicit-stock paths. */
export function namedLumberSpokenTest(): RegExp {
  const alts = ALIAS_INDEX.map(({ alias }) => {
    const bits = alias.trim().split(/\s+/).map(escapeRe);
    return bits.length === 1 ? `\\b${bits[0]}\\b` : `\\b${bits.join("\\s+")}\\b`;
  });
  const seen = new Set<string>();
  const uniq: string[] = [];
  for (const a of alts) {
    if (seen.has(a)) continue;
    seen.add(a);
    uniq.push(a);
  }
  return new RegExp(uniq.join("|"));
}

const SPOKEN_TEST = namedLumberSpokenTest();

export function promptNamesNamedLumber(prompt: string): boolean {
  return SPOKEN_TEST.test(dropNegatedSpeciesSheets((prompt || "").toLowerCase()));
}

/** "walnut legs" / "legs of walnut" / "with walnut table legs" — the species typed for the legs. */
export function legPhraseFor(alias: string): RegExp {
  const hit = LEG_RE.get(alias);
  if (hit) return hit;
  const src = aliasToRegExp(alias).source;
  const re = new RegExp(`${src}\\s+(?:table\\s+)?legs?\\b|\\blegs?\\s+(?:in|of|made\\s+of|from)\\s+${src}`);
  LEG_RE.set(alias, re);
  return re;
}

/**
 * The longest species alias that ends this text ("1x12 pine" → pine).
 * Aliases that already name a board size ("pine 1x4") are not a species word.
 */
export function speciesAliasAtEnd(text: string): { species: NamedLumberSpecies; raw: string } | null {
  const lower = (text || "").toLowerCase();
  for (const { alias, species } of ALIAS_INDEX) {
    if (/\d/.test(alias) || alias.length > lower.length) continue;
    const at = lower.length - alias.length;
    if (lower.slice(at) !== alias) continue;
    if (at > 0 && /[a-z0-9]/i.test(lower[at - 1]!)) continue;
    return { species, raw: text.slice(at) };
  }
  return null;
}

/** Species typed specifically for the legs ("oak table with walnut legs" → walnut), else null. */
export function spokenLegSpecies(prompt: string): { species: NamedLumberSpecies; phrase: string } | null {
  const lower = (prompt || "").toLowerCase();
  for (const { alias, species } of ALIAS_INDEX) {
    const m = lower.match(legPhraseFor(alias));
    if (m) return { species, phrase: m[0] };
  }
  return null;
}

/** Stock clauses that name the body, not "legs from walnut". */
export function bodyStockClauses(prompt: string): StockClause[] {
  const leg = spokenLegSpecies(prompt);
  const lower = (prompt || "").toLowerCase();
  const legAt = leg ? lower.indexOf(leg.phrase) : -1;
  return stockClauses(prompt).filter((c) => {
    if (!tailLooksLikeStock(c.tail)) return false;
    if (legAt >= 0 && c.start >= legAt && c.end <= legAt + (leg?.phrase.length ?? 0) + 1) return false;
    return true;
  });
}

/**
 * Match spoken alias → pack row (longest alias wins).
 * The last stock clause wins: "pine desk from oak" is oak, "oak desk from plywood" is not a species,
 * and "cedar bench from 2x4" stays cedar (the clause names only the board size).
 * A species typed only for the legs ("oak table with walnut legs", "legs from walnut") does not take the body.
 */
export function namedLumberFromPrompt(prompt: string): NamedLumberSpecies | null {
  // A negated species-plywood phrase is not a species. A species inside a part-bound stock phrase belongs to that part.
  const text = maskPartSpecies(dropNegatedSpeciesSheets(prompt || ""));
  const clauses = bodyStockClauses(text);
  if (clauses.length) {
    const tail = clauses[clauses.length - 1].tail;
    // "cedar bench from 2x4": the clause names only the board size, so the species typed with the noun still holds.
    return speciesInText(tail, text) ?? (LUMBER_NOMINAL.test(tail) && !OTHER_STOCK.test(tail) ? speciesInText(text) : null);
  }
  return speciesInText(text) ?? spokenLegSpecies(text)?.species ?? null;
}

/** Species for the legs: the one typed for the legs, else the body species. */
export function namedLegLumberFromPrompt(prompt: string): NamedLumberSpecies | null {
  return spokenLegSpecies(prompt)?.species ?? namedLumberFromPrompt(prompt);
}

export function densifyLabelForPrompt(prompt: string): string | null {
  return namedLumberFromPrompt(prompt)?.densifyLabel ?? null;
}

export function isNamedLumberSpeciesId(id: string): boolean {
  return NAMED_LUMBER_ID_SET.has(id.toLowerCase());
}
