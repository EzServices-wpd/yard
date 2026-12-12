/**
 * Stock identity for Ideas cards: a card is (build type, stock). Only a stock somebody named counts: a lumber species or a
 * material below. A bare board size (2x4, 1x6) never makes a variant. Server and scripts only (it reads the species pack);
 * the browser gets the result as `IdeaCard.stockId` and the "from ..." note.
 */
import { NAMED_LUMBER_SPECIES, namedLumberFromPrompt, speciesBesideSheet, spokenLegSpecies } from "../yard/namedLumberSpecies";

/** Named materials. `note` is the card's "from ..." text (the stock chips match it as written); `word` leads a variant title. */
export const MATERIALS = [
  { id: "plywood", word: "Plywood", note: "from ¾″ plywood", re: /\bplywood\b(?!\s+(?:tops?|backs?|sides?|shel(?:f|ves)|bottoms?|doors?|drawers?|panels?|lids?|fronts?|seats?|floors?|legs?)\b)/i },
  { id: "pvc", word: "PVC", note: "from ¾″ PVC", re: /\bpvc\b/i },
  { id: "jumbo", word: "Jumbo-stick", note: "from jumbo craft sticks", re: /\bjumbo (?:craft )?sticks?\b/i },
  { id: "popsicle", word: "Popsicle", note: "from popsicle sticks", re: /\b(?:popsicle|craft) sticks?\b/i },
  { id: "straws", word: "Straw", note: "from drinking straws", re: /\b(?:drinking |plastic )?straws\b/i },
  { id: "skewers", word: "Bamboo", note: "from bamboo skewers", re: /\bbamboo skewers?\b|\bskewers\b/i },
  // Dowels only as the stock ("from 3/8 inch dowels"), never "dowel pins" or a dowel part.
  { id: "dowel", word: "Dowel", note: "from dowels", re: /\b(?:from|out of|made (?:of|from))\s+(?:[\d/.\s"-]*(?:inch(?:es)?|in)?\s*)?dowels?\b/i },
  { id: "cardboard", word: "Cardboard", note: "from cardboard", re: /\bcardboard\b/i },
];
const species = (id: string) => NAMED_LUMBER_SPECIES.find((s) => s.id === id);
export const isMaterialStock = (id: string) => MATERIALS.some((m) => m.id === id);

/** A named lumber species leading a result key is the stock, not the object: "pine-toolbo" is a toolbox in pine. */
export const SPECIES_LEAD = new RegExp(`^(?:${NAMED_LUMBER_SPECIES.map((s) => s.id).join("|")})-(?=[a-z])`);

/**
 * A stock word that is not the build's stock: PVC as a part or adhesive, pine as a street or a tree or a name,
 * ash as a tray, cherry as the fruit, maple as syrup. These stay in Ideas only (the engine's species pack is untouched).
 */
const NOT_STOCK = [
  /\bpvc\s+(?:doors?|trims?|cements?|glues?|adhesives?|feet|foot|caps?|fittings?|flanges?|primers?)\b/gi,
  /\bpine\s+(?:street|st\.?|avenue|ave\.?|road|rd\.?|boulevard|blvd\.?|lane|ln\.?|drive|dr\.?|court|ct\.?|way|place|pl\.?|highway|hwy\.?)\b/gi,
  /\bpine\s+(?:trees?|cones?|needles?|nuts?|forests?|groves?)\b/gi,
  /\b(?:dog|cat|horse|pet|named|called)\s+pine\b/gi,
  /\bash\s?(?:trays?|buckets?|cans?|pans?|pits?)\b/gi,
  /\bcherry\s+(?:tomato(?:es)?|pies?|blossoms?)\b/gi,
  /\bmaple\s+(?:syrups?|sugars?|leaves|leaf|cand(?:y|ies))\b/gi,
];
const withoutFalseStock = (text: string) => NOT_STOCK.reduce((s, re) => s.replace(new RegExp(re.source, "gi"), " "), text);

/** The stock a sentence names, or null. An oak plywood is plywood; a plywood part ("plywood top") is not the stock. */
export function stockOfText(text: string): string | null {
  const t = withoutFalseStock(text);
  if (speciesBesideSheet(t)) return "plywood";
  // A species typed only for the legs ("table with walnut legs") is not the build's stock.
  const leg = spokenLegSpecies(t)?.phrase;
  return MATERIALS.find((m) => m.re.test(t))?.id ?? namedLumberFromPrompt(leg ? t.toLowerCase().replace(leg, " ") : t)?.id ?? null;
}

/** A log row's stock: what the write stored, else what its own prompt names, else the species its result key leads with (prompt-stripped rows). */
export function stockOfRow(r: { stockId?: string; resultKey: string; prompt?: string }): string | null {
  if (r.stockId) return r.stockId;
  // The prompt wins: a species-leading key can be the engine reading a street or a fruit as stock ("Pine Street", "cherry tomato").
  if (r.prompt) return stockOfText(r.prompt);
  return SPECIES_LEAD.exec(r.resultKey.replace(/^[a-z]+:/, ""))?.[0].slice(0, -1) ?? null;
}

/** "from pine 2×4", "from ¾″ PVC". A species note uses the build's catalog stock, never a fixed "1× boards". */
const lumberSize = (catalogId?: string): string | null => {
  const m = /^lumber-(\d)x(\d+)-/.exec(catalogId ?? "");
  return m ? `${m[1]}×${m[2]}` : null;
};
export const stockNote = (id: string, catalogId?: string): string => {
  const mat = MATERIALS.find((m) => m.id === id);
  if (mat) return mat.note;
  const name = (species(id)?.display ?? id).toLowerCase();
  const size = lumberSize(catalogId);
  return size ? `from ${name} ${size}` : `from ${name}`;
};
/** The stock a card's own "from ..." note names (a bare size or a window note names none). */
export const idOfNote = (note?: string): string | null => MATERIALS.find((m) => m.note === note)?.id ?? null;

/** Yard's own prompt with the stock named: any stock clause it already had is replaced, never stacked. Never a board size:
 * the engine reads a typed "1×4" as a 1 ft × 4 ft size, so the size the build uses is only in the card's note. */
export const variantPrompt = (prompt: string, id: string): string => `${prompt.replace(/\s+(?:from|out of|made of)\s+.*$/i, "")} ${stockNote(id)}`;

/** "Pine bookcase", "PVC fort": the stock word, then the type's title in lower case (an acronym keeps its capitals). */
export function variantTitle(title: string, id: string): string {
  const word = MATERIALS.find((m) => m.id === id)?.word ?? species(id)?.display ?? id;
  return title.toLowerCase().startsWith(word.toLowerCase()) ? title : `${word} ${/^[A-Z][a-z]/.test(title) ? title[0].toLowerCase() + title.slice(1) : title}`;
}

/** A recipe's catalog stock as the card's note: "lumber-1x6-8" → "from 1×6"; null for a stock Ideas names no chip for. */
export function recipeStockNote(catalogId?: string): string | null {
  const size = lumberSize(catalogId);
  return size ? `from ${size}` : catalogId === "pvc-3-4-sch40" ? stockNote("pvc") : catalogId === "plywood-3-4-4x8" ? stockNote("plywood") : null;
}
