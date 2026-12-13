/**
 * Ideas 12a (Ezra via Chief, 10-26): the page explores builds by kind, not one flat list. UI-side table: build type →
 * group. scripts/ideas-groups.test.ts fails when a listed type is in no group or in two, so a new type must be placed
 * here before it ships. Pure: no engine import.
 */
import { SECTION_SHOW, type IdeaCard } from "./feed";

export const GROUPS: { id: string; title: string; line: string; types: string }[] = [
  { id: "furniture", title: "Furniture", line: "Cabinets, shelves and beds, fitted to the room you typed.", types: "linen bookcase dresser pantry corner-bookshelf sloped-ceiling-bookcase shoe-rack bathroom-pocket-vanity wardrobe sideboard spice-cabinet over-toilet bunk-bed tv-console medicine-cabinet wine-rack coat-rack nightstand spice-rack desk dog-crate closet coat-closet floating-shelves window-seat mudroom-bench vanity andersen magazine-rack sofa-table hall-tree ottoman l-shaped-corner-desk under-stairs-shelves ironing-cabinet record-shelf butcher-block-cart dining-table kitchen-island coffee-table platform-bed radiator-cover headboard folding-table daybed round-table round-coffee-table wall-cabinet range-hood kitchen-base jar-rack utility-cabinet laptop-stand standing-desk-converter cat-tree shelf towel-ladder laundry-sorter utility-cart cabinet wine-cabinet file-cabinet stool console-table shoe-shelf-unit floating-shelf credenza entryway-cabinet buffet-cabinet" },
  { id: "landmarks", title: "Landmarks and models", line: "Towers and bridges from sticks and straws.", types: "eiffel-tower lattice-tower brooklyn-bridge bridge lighthouse windmill white-house empire-state-building space-needle covered-bridge barn water-wheel" },
  { id: "weekend", title: "Weekend projects", line: "Out in the yard by Sunday.", types: "birdhouse ladder garden-arch garden-arch-base-molding raised-garden-bed dog-house bike-rack deck-box trellis chicken-coop mailbox-post firewood-unit workbench toolbox bird-feeder outdoor-storage-bench picnic-table sawhorse" },
  { id: "toys", title: "Toys and games", line: "Things to play with.", types: "soccer-goal rocket dollhouse abacus catapult swing-set sailboat dinosaur viking-ship train-engine cardboard-robot toy-chest" },
  { id: "crafts", title: "Crafts", line: "Small makes for a table and an afternoon.", types: "picture-frame dog wall-mounted-mail-organizer key-holder-wall-mounted guitar-hanger jewelry-box cutting-board" },
];
/** Where a type no row names lands on the page (never hidden); the coverage test keeps it empty. */
export const OTHER = { id: "more", title: "More builds", line: "", types: "" };

const GROUP_OF = new Map(GROUPS.flatMap((g) => g.types.split(" ").map((t) => [t, g.id] as const)));
/** A type no row names yet, from its words. Explicit rows win. "zz-new-type" matches nothing and stays in More builds. */
const FALLBACK: [RegExp, string][] = [
  [/\b(?:toy|doll|ship|train|fort)\b/, "toys"],
  [/\b(?:windmill|pisa|ben|submarine|tower|bridge|barn|lighthouse|castle|needle|empire)\b/, "landmarks"],
  [/\b(?:trellis|planter|farm|lemonade|potting|snack|firewood|garden|plant|sawhorse)\b/, "weekend"],
  [/\b(?:easel|pegboard|box|frame|organizer|hanger)\b/, "crafts"],
  [/\b(?:chair|cabinet|bench|chest|console|stand|stool|bed|table|rack|cart|closet|shelf|desk|seat)\b/, "furniture"],
];
export const groupOf = (buildType: string): string | undefined => {
  const named = GROUP_OF.get(buildType);
  if (named) return named;
  const words = ` ${buildType.replace(/-/g, " ")} `;
  return FALLBACK.find(([re]) => re.test(words))?.[1];
};

/** Hand-picked (Chief 10-26): checked, drawn builds that show what Yard does. A missing or unchecked one is skipped. */
export const FEATURED = ["eiffel-tower", "bathroom-pocket-vanity", "bridge", "abacus", "bunk-bed"];

/** The stock a card names ("from popsicle sticks" → "Popsicle sticks"); null when its note is not a stock.
 * A species plus member size ("from pine 2×4") chips as the species ("Pine"), one chip per species, not per board size.
 * A bare 2× board ("from 2×4") and "from 2× lumber" are one chip, "2× lumber".
 */
export function stockOf(c: Pick<IdeaCard, "stock">): string | null {
  const m = /^from (.+)$/.exec(c.stock ?? "");
  if (!m) return null;
  if (/^2×(?:\d+| lumber)$/.test(m[1])) return "2× lumber";
  const sized = /^([a-z][a-z-]*)(?:\s+\d+×(?:\d+| boards))?$/i.exec(m[1]);
  if (sized) return sized[1][0].toUpperCase() + sized[1].slice(1);
  return m[1][0].toUpperCase() + m[1].slice(1);
}

/** Chip order: the stock families, in the order the chips show. A stock no rule names (a species, a board size) is lumber. */
export const STOCK_FAMILIES = ["sheet", "lumber", "sticks", "pipe", "other"] as const;
export type StockFamily = (typeof STOCK_FAMILIES)[number];
export const stockFamily = (chip: string): StockFamily =>
  /plywood/i.test(chip) ? "sheet" : /sticks?$/i.test(chip) ? "sticks" : /pvc|pipe/i.test(chip) ? "pipe" : /^(?:dowels?|cardboard|drinking straws|bamboo skewers)$/i.test(chip) ? "other" : "lumber";
/** Chips grouped by family (sheet goods, lumber, craft sticks, pipe, other); each family keeps the feed's own order. */
export const orderStocks = (chips: string[]): string[] => [...chips].sort((a, b) => STOCK_FAMILIES.indexOf(stockFamily(a)) - STOCK_FAMILIES.indexOf(stockFamily(b)));

export type Group = { id: string; title: string; line: string; cards: IdeaCard[] };
/** Every card once, in its group, in feed order (most built first); empty groups are dropped. */
export function groupCards(cards: IdeaCard[]): Group[] {
  return [...GROUPS, OTHER]
    .map((g) => ({ id: g.id, title: g.title, line: g.line, cards: cards.filter((c) => (groupOf(c.buildType) ?? OTHER.id) === g.id) }))
    .filter((g) => g.cards.length > 0);
}

/** The stock chip: only cards whose note names that stock; null shows all. */
export const withStock = (cards: IdeaCard[], stock: string | null) => (stock ? cards.filter((c) => stockOf(c) === stock) : cards);

/**
 * What a group shows: up to SECTION_SHOW drawn cards, then (once "See all" is open, or at once when none is drawn) the
 * rest as rows, `n` at a time. `button`: whether "See all" is offered; `shown` of `cards.length` is the count line.
 */
export function groupView(cards: IdeaCard[], open: boolean, n: number) {
  // An Unverified-only type is a row even when a drawing is baked. It never takes a picture slot.
  const top = cards.filter((c) => c.drawing && !c.unverified).slice(0, SECTION_SHOW);
  const more = cards.filter((c) => !top.includes(c));
  const rows = open || top.length === 0 ? more.slice(0, n) : [];
  return { top, rows, left: more.length - rows.length, button: top.length > 0 && more.length > 0, label: `See all ${cards.length}`, shown: top.length + rows.length };
}
