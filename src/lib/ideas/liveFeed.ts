/**
 * The live Ideas feed (REVIEW.md (a)–(e), PR-PLAN.md (a)): the visitor log grouped by build type, test traffic
 * dropped, then today's curated sections. Built on the server from the store snapshot (never in the browser),
 * served by /api/ideas behind the CDN. No store. Deletes nothing: test rows are only skipped.
 * A log-only card's title is the build page's header name (headerName, read-only) of Yard's own prompt for
 * that type. Never the result key with its numbers stripped (that left "Step stool with"), and never words
 * a visitor typed.
 */
import type { IdeasSnapshot, SnapshotRow } from "@/lib/yard/ideaLog";
import { IDEAS } from "@/lib/yard/ideas";
import { generateFromPrompt } from "@/lib/yard/promptMain";
import { buildInfo } from "@/lib/yard/buildInfo";
import { buildPlan } from "@/lib/yard/report";
import { nothingBuilt } from "@/lib/yard/stockPill";
import YARD_RECIPES from "@/lib/yard/recipes.json";
import TYPES from "./types.json";
import { isHeldType } from "./held";
import { cardKey, curatedFeed, drawingForType, endsOnJoiner, formerNames, ideasTitle, rememberIdeaSlug, sizeOf, slugifyTitle, titleFromHeader, titleHasMeasure, type DrawingRef, type IdeaCard, type IdeaHero, type IdeaSection, type IdeasFeed } from "./feed";
import { genericHeaderName, headerTitleFor } from "./ideaTitle";
import RECIPES from "./recipes.json";
import { isLoggedTest } from "./testTraffic";
import TWINS from "./typeTwins.json";
import LOG_PROMPTS from "./logPrompts.json";
import CATALOG from "./catalog.json";
import { SPECIES_LEAD, idOfNote, isMaterialStock, stockNote, stockOfRow, stockOfText, variantPrompt, variantTitle } from "./stockId";

/** #56 merged (2026-10-16 12:24 ET): from then the log records no offline, x-yard-test or preview traffic. */
export const TEST_CUTOFF = "2026-10-16T16:24:56Z";
/** Max cards sent per section (the UI shows 6–8 and "Show all"). */
export const SECTION_MAX = 24;
export const HERO_DAYS = 7;
export const HERO_MAX_PARTS = 150;
const DAY = 86_400_000;

/** Our own release prompts: scripts/weekend-canaries.ts CANARIES, the gate's linen closet and the Critic bookshelf. */
export const TEST_PROMPTS = new Set([
  "big ben", "eiffel tower", "brooklyn bridge", "trebuchet", "submarine", "water wheel",
  "linen closet 31.5 wide 78 tall 16 deep", "bookshelf 36x12x72",
]);

/** Build types that are the engine's generic fallback, not a thing anyone asked for by name. */
export const GENERIC_TYPES = new Set(["storage-unit", "storage", "thing", "box", "unit", "rough-block", "block"]);

/** Chained follow-ups ("birdhouse. Then: 3/8 dowel") are a test or a session, never an idea to build. */
export const isChained = (prompt: string) => /\bthen\s*:/i.test(prompt);

/**
 * Test traffic: a row the log stamped as test (the test=1 flag or x-yard-test header, src/lib/ideas/testTraffic.ts),
 * our exact release prompts, chained prompts, placeholders, or a row not seen since #56 (Critic before the filter).
 * Never a word in the prompt: "test tube rack" is a real build.
 */
export function isTestRow(r: Pick<SnapshotRow, "prompt" | "resultKey"> & { lastSeen?: string | null; source?: SnapshotRow["source"] }, cutoff = TEST_CUTOFF): boolean {
  const p = r.prompt.trim().toLowerCase();
  return isLoggedTest(r) || TEST_PROMPTS.has(p) || isChained(p) || /^unknown:|^failed$/.test(r.resultKey) || !r.lastSeen || r.lastSeen < cutoff;
}

/** Synonyms the engine names differently but a visitor sees as one build. */
const ALIAS: Record<string, string> = {
  bookshelf: "bookcase", "raised-bed": "raised-garden-bed", "garden-bed": "raised-garden-bed", "planter-bo": "planter-box", "jewelry-bo": "jewelry-box",
  // Near-duplicates the engine keys apart. The card's slug is the type; the other name stays an alias.
  "shelf-unit": "shelf", "pvc-soccer-goal": "soccer-goal",
  "record-shelf-unit": "record-shelf", "viking-longship": "viking-ship", longship: "viking-ship", "doll-house": "dollhouse",
};
for (const [from, to] of Object.entries(ALIAS)) rememberIdeaSlug(from, to);

/**
 * Drawn twins (I-draw): a log type the engine keys apart from a curated card that builds the same parts
 * ("pantry cabinet" and the Pantry card: uprights, back, top, bottom, shelves, door). Data next to drawings.json;
 * scripts/ideas-live-feed.test.ts checks that each target is a drawn type and the engine builds the same pieces.
 */
const TWIN = TWINS as Record<string, string>;
// A named lumber species leading the key is the stock, not the object ("pine-toolbo" is a toolbox): SPECIES_LEAD, stockId.ts.

/** One build type per result key: "builtin:bookcase-36" / "recipe:bookshelf" → "bookcase". */
export function typeKey(resultKey: string): string {
  // A leading stock size is not the object: "builtin:3-4-soccer-goal" (3/4 PVC) is a soccer goal, not type "3" (row 111).
  let k = resultKey.replace(/^[a-z]+:/, "").replace(/^(?:\d+-)+(?=[a-z])/, "").replace(SPECIES_LEAD, "").replace(/-\d.*$/, "").replace(/-(?:along|to|wide|tall|long|for)(?:-.*)?$/, "");
  k = ALIAS[k] ?? k;
  // Quick win (e): the log's 40-char result keys cut "box" to "bo" ("Pine toolbo"): any key ending "bo" is a box.
  if (/bo$/.test(k) && !/(?:^|-)(?:jum|gum|com|ho|lim|bim|ram|dum)bo$/.test(k)) k = `${k}x`;
  k = TWIN[k] ?? k;
  return k || "thing";
}

/**
 * The shared card-quality rule (row 111): a card title needs at least MIN_TITLE_LETTERS letters, so a title that is
 * only digits, a fraction or a stub ("3", "3/4", "X") never renders in any section. liveFeed drops such cards and
 * feedViolations reports one if it ever gets through.
 */
export const MIN_TITLE_LETTERS = 3;
export const isJunkTitle = (title: string) => (title.match(/[a-z]/gi)?.length ?? 0) < MIN_TITLE_LETTERS;

const titleOf = (k: string) => k.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Authored card titles (curated ideas and recipe cards). First section wins, same as liveFeed's curated map. */
let authoredTitles: Map<string, string> | null = null;
function authoredTitle(type: string): string | undefined {
  if (!authoredTitles) {
    authoredTitles = new Map();
    for (const s of curatedFeed(RECIPES).sections) for (const c of s.cards) if (!authoredTitles.has(c.buildType)) authoredTitles.set(c.buildType, c.title);
  }
  return authoredTitles.get(type);
}

const logName = new Map<string, { title: string; slug: string; aka?: string; aliases?: string[] }>();
/**
 * Title and slug for a log-only type. The title is the header name of Yard's prompt, with measurements
 * removed and a count kept after a comma. A generic stand-in header ("Storage unit") does not replace
 * a real type name. The slug stays the build type when the title still slugifies to it; a renamed
 * title keeps the old slug as an alias. Memoized by type and logged W×D×H.
 */
export function logOnlyName(type: string, dims: IdeaCard["dims"]): { title: string; slug: string; aka?: string; aliases?: string[] } {
  const key = dims ? `${type}:${dims.width}:${dims.depth}:${dims.height}` : `${type}:`;
  const hit = logName.get(key);
  if (hit) return hit;
  const plain = titleOf(type);
  const prompt = logCardPrompt(type, dims);
  const header = headerTitleFor(prompt);
  const raw = header && !(genericHeaderName(header) && !genericHeaderName(plain)) ? header : plain;
  const before = titleFromHeader(raw);
  const title = ideasTitle(raw, { type, prompt });
  const next = slugifyTitle(title);
  const prev = slugifyTitle(before);
  const titled = next && next !== type && title.toLowerCase() !== plain.toLowerCase() ? next : type;
  // A title slug that is only another name of this type (shelf-unit, pvc-soccer-goal) is not a second card.
  const slug = titled !== type && typeKey(`builtin:${titled}`) === type ? type : titled;
  const aliases = [...new Set([titled, prev, type].filter((s) => s && s !== slug))];
  for (const s of aliases) rememberIdeaSlug(s, slug);
  if (slug !== type) rememberIdeaSlug(type, slug);
  const aka = formerNames(before, title, type);
  const out = { title, slug, ...(aka ? { aka } : {}), ...(aliases.length ? { aliases } : {}) };
  logName.set(key, out);
  return out;
}

/** The title a card of this type shows: the authored label, else the header name. */
export function ideaRowTitle(type: string, dims: IdeaCard["dims"]): string {
  return authoredTitle(type) ?? logOnlyName(type, dims).title;
}

export function dimsOf(size: string): IdeaCard["dims"] {
  const m = /^(\d+(?:\.\d+)?)×(\d+(?:\.\d+)?)×(\d+(?:\.\d+)?)$/.exec(size.trim());
  return m ? { width: +m[1], depth: +m[2], height: +m[3] } : null; // recordFromPrompt stores W×D×H
}

/**
 * Critic-graded build types (row 169): the base feed's checked cards, i.e. the curated ideas and the trusted recipes
 * Critic walked. A built-in shape is Trusted by default (buildInfo), so "Trusted" alone let ungraded builds reach
 * Popular: the cardboard dollhouse (a sealed box) and "shoe rack by the door" (a prehung door). A log build counts as
 * checked only when its type is graded; Popular and the hero take checked cards only.
 */
export function gradedTypes(base: IdeasFeed): Set<string> {
  const out = new Set<string>();
  for (const s of base.sections) for (const c of s.cards) if (c.status === "checked") out.add(c.buildType);
  return out;
}

/** One card's rows: a build type and its stock. `variant`: a stock other than the one the type's own card has. */
type Group = { type: string; stock: string | null; variant: boolean; count: number; lastSeen: string; trusted: boolean; rows: SnapshotRow[] };

const HELD_KEYS = new Set(
  (YARD_RECIPES as { recipes: { key: string; synonyms?: string[]; held?: string }[] }).recipes
    .filter((r) => r.held)
    .flatMap((r) => [r.key, ...(r.synonyms ?? [])].map((s) => slugifyTitle(s))),
);
const builtInOk = new Map<string, boolean>();

/** Catalog id a prompt actually builds. Memoized by the prompt. Material stocks skip the engine: stockNote ignores the id. */
const materialOf = new Map<string, string>();
function primaryMaterialOf(prompt: string): string | undefined {
  const hit = materialOf.get(prompt);
  if (hit !== undefined) return hit;
  const id = generateFromPrompt(prompt).primaryMaterialId;
  materialOf.set(prompt, id);
  return id;
}

/** The spoken name now builds a real built-in: not the held recipe, and not a 1-part stub. */
function realBuiltIn(type: string): boolean {
  const hit = builtInOk.get(type);
  if (hit !== undefined) return hit;
  const project = generateFromPrompt(type.replace(/-/g, " "));
  const info = buildInfo(project);
  let ok = false;
  if (info.source === "Built-in shape" && !nothingBuilt(project) && !project.unmatched && !project.displayOnly && !project.standIn) {
    const plan = buildPlan(project);
    ok = plan.totals.pieces >= 3 && plan.cutList.length >= 2;
  }
  builtInOk.set(type, ok);
  return ok;
}

/**
 * Held for listing. The static set still names every held key and synonym. A recipe row (resultKey `recipe:`)
 * stays held. A held key and every synonym stay off Ideas, including a synonym the engine now builds itself
 * (planter box, router bench, knife holder, compost tumbler stand, barn-style birdhouse, nest box).
 */
export function heldOffIdeas(type: string, recipeKey?: string | null): boolean {
  if (recipeKey && (isHeldType(recipeKey) || isHeldType(type))) return true;
  if (!isHeldType(type)) return false;
  if (HELD_KEYS.has(slugifyTitle(type))) return true;
  return !realBuiltIn(type);
}

/**
 * The one listing rule (Chief 10-25 (b), opened for rows 11-07): a held recipe or a generic fallback renders nowhere
 * on Ideas. A held key and its synonyms stay off the page, even when that name now builds a real built-in.
 * A type the log has only ever seen Unverified stays off picture sections (`sections`: Popular,
 * Popular recently, curated). `catalog` lets that type through as a search / See-all row. Its rows stay in the log.
 */
export function listRule(groups: Pick<Group, "type" | "trusted">[], where: "sections" | "catalog" = "sections"): (type: string, recipeKey?: string | null) => boolean {
  const unverified = new Set(groups.filter((g) => !g.trusted).map((g) => g.type));
  return (type, recipeKey) => !GENERIC_TYPES.has(type) && !heldOffIdeas(type, recipeKey) && (where === "catalog" || !unverified.has(type));
}

/** The row the card is named from. A recipe result keeps the type held even when the name is only a synonym. */
function recipeKeyFor(g: Pick<Group, "type" | "rows">): string | null {
  const top = [...g.rows].sort((a, b) => b.count - a.count)[0];
  return top?.resultKey.startsWith("recipe:") ? g.type : null;
}

/**
 * Log rows that are real visitor builds, folded by build type and named stock. `home` is the stock the type's own card
 * has (a curated or recipe card's). A row with no stock, or home's, folds into that card; plywood folds in when the card
 * names none (the usual carcass); a stock only a Trusted row names makes a variant (a type with no card of its own keeps its busiest
 * group as the card); sizes stay folded.
 */
export function groupRows(rows: SnapshotRow[], cutoff = TEST_CUTOFF, home: (type: string) => string | null = () => null): Group[] {
  const by = new Map<string, Group>();
  for (const r of rows) {
    if (isTestRow(r, cutoff)) continue;
    const type = typeKey(r.resultKey);
    const own = home(type);
    let named = r.status === "Trusted" ? stockOfRow(r) : null;
    if (named === "plywood" && !own) named = null;
    const stock = named ?? own;
    const k = `${type}+${stock ?? ""}`;
    const g = by.get(k) ?? { type, stock, variant: stock !== own, count: 0, lastSeen: "", trusted: false, rows: [] };
    g.count += r.count;
    if ((r.lastSeen ?? "") > g.lastSeen) g.lastSeen = r.lastSeen!;
    g.trusted ||= r.status === "Trusted";
    g.rows.push(r);
    by.set(k, g);
  }
  // A type whose rows all name a stock, and has no curated card, has no plain card to vary: its busiest group is the type's card, as before this split.
  const out = [...by.values()];
  for (const t of new Set(out.map((g) => g.type))) {
    const of = out.filter((g) => g.type === t);
    if (!home(t) && of.every((g) => g.variant)) Object.assign(of.sort((x, y) => y.count - x.count)[0], { variant: false, stock: null });
  }
  return out;
}

/** Yard's own prompt per engine build type (types.json maps each idea slug to its type); first idea wins. */
const YARD_PROMPT = new Map<string, string>();
for (const d of IDEAS) { const t = (TYPES as Record<string, string>)[d.id]; if (t && !YARD_PROMPT.has(t)) YARD_PROMPT.set(t, d.prompt); }

/**
 * Log types whose type-and-logged-size prompt builds the wrong thing (Chief 10-26: "soccer goal 48 wide 36 tall 12 deep"
 * built a generic Storage unit, the Brooklyn bridge 7194 parts at 1731 in): Yard's own prompt and the engine's W×D×H for
 * it. scripts/ideas-tap-prompts.test.ts builds every card's prompt and checks these dims.
 */
export const LOG_PROMPT = LOG_PROMPTS as Record<string, { prompt: string; dims: NonNullable<IdeaCard["dims"]> }>;

/**
 * What a log-only card builds when tapped: Yard's own prompt for that build type (an idea's, else LOG_PROMPT's), else the
 * engine's type and logged W×D×H ("mailbox 8 wide 18 tall 8 deep"). Never the words a visitor typed: the privacy page
 * says the Ideas library never keeps them, so no feed field may carry them.
 */
export function logCardPrompt(type: string, dims: IdeaCard["dims"]): string {
  const yard = YARD_PROMPT.get(type) ?? LOG_PROMPT[type]?.prompt;
  if (yard) return yard;
  const t = type.replace(/-/g, " ");
  return dims ? `${t} ${dims.width} wide ${dims.height} tall ${dims.depth} deep` : t;
}

/** A /api/ideas-snapshot row: the engine's build type, title and logged W×D×H plus counts. No visitor's typed words. */
export type PublicRow = { buildType: string; stockId?: string; recipe: boolean; title: string; size: string; status: SnapshotRow["status"]; count: number; lastSeen: string };
export type PublicSnapshot = { at: string; live: boolean; rows: PublicRow[]; popular: PublicRow[]; recent: PublicRow[] };

/** Log rows as the public snapshot serves them: test traffic dropped as the feed drops it, titles as the cards title them. */
export function publicRows(rows: SnapshotRow[], cutoff = TEST_CUTOFF): PublicRow[] {
  return rows.filter((r) => !isTestRow(r, cutoff)).map((r) => {
    const buildType = typeKey(r.resultKey);
    const stockId = r.status === "Trusted" ? stockOfRow(r) : null;
    return { buildType, ...(stockId ? { stockId } : {}), recipe: r.resultKey.startsWith("recipe:"), title: ideaRowTitle(buildType, dimsOf(r.size)), size: r.size, status: r.status, count: r.count, lastSeen: r.lastSeen! };
  }).filter((r) => !isJunkTitle(r.title));
}

/** The privacy page: the Ideas library never keeps the words people typed, so the public snapshot never serves them. */
export const publicSnapshot = (s: IdeasSnapshot): PublicSnapshot =>
  ({ at: s.at, live: s.live, rows: publicRows(s.rows), popular: publicRows(s.popular), recent: publicRows(s.recent) });

/** Count desc, then lastSeen desc (null last), then the source order. */
export function sortCards(cards: IdeaCard[]): IdeaCard[] {
  return cards.map((c, i) => ({ c, i })).sort((a, b) => b.c.count - a.c.count || (b.c.lastSeen ?? "").localeCompare(a.c.lastSeen ?? "") || a.i - b.i).map((x) => x.c);
}

/** Draws a build type: the baked drawing of that type, or null (the card is then not shown). */
export type DrawType = (type: string) => DrawingRef | null;

function cardFor(g: Group, curated: Map<string, IdeaCard>, graded: Set<string>, draw: DrawType): IdeaCard {
  const top = [...g.rows].sort((a, b) => b.count - a.count)[0];
  // The most-built size; a tie goes to the size built most recently.
  const sizes = new Map<string, { n: number; last: string }>();
  for (const r of g.rows) {
    const s = sizes.get(r.size) ?? { n: 0, last: "" };
    s.n += r.count;
    if ((r.lastSeen ?? "") > s.last) s.last = r.lastSeen!;
    sizes.set(r.size, s);
  }
  const size = [...sizes].sort((a, b) => b[1].n - a[1].n || b[1].last.localeCompare(a[1].last))[0]?.[0] ?? "";
  // Checked = graded by Critic (row 169): a curated card keeps its own status, and a log-only type is checked only when
  // Critic graded it too. The engine's own Trusted never makes a card checked.
  const status: IdeaCard["status"] = g.trusted && graded.has(g.type) ? "checked" : "new";
  const c = g.variant ? undefined : curated.get(g.type);
  if (c) return { ...c, count: g.count, lastSeen: g.lastSeen, status: c.status === "checked" ? "checked" : "new", dims: c.dims ?? dimsOf(size) };
  const recipe = top.resultKey.startsWith("recipe:");
  const drawing = draw(g.type);
  const logged = LOG_PROMPT[g.type]?.dims ?? dimsOf(size);
  const named = logOnlyName(g.type, logged);
  // Another stock of a type that has a card: Yard's own prompt for the type with the stock named, never the visitor's words, no drawing of its own.
  if (g.variant) {
    const stock = g.stock!;
    // The tap is "<prompt> from <species>": the note names the size that tap really builds. A typed "1×4" in the tap would
    // read as a 1 ft × 4 ft size (a 48"-deep birdhouse, 8 boards), so the size stays in the note, never the prompt.
    const examplePrompt = variantPrompt(logCardPrompt(g.type, logged), stock);
    const built = isMaterialStock(stock) ? undefined : primaryMaterialOf(examplePrompt);
    return {
      slug: `${g.type}-${stock}`, buildType: g.type, title: variantTitle(named.title, stock), count: g.count, lastSeen: g.lastSeen, examplePrompt,
      recipeKey: null, dims: logged, ...sizeOf(drawing?.dims ?? logged), status: "new", stock: stockNote(stock, built), stockId: stock, variant: true, section: "Popular", drawing: null,
    };
  }
  // The size is the engine's: the drawing's own labels when there is a drawing, else the logged W×D×H.
  return {
    slug: named.slug, buildType: g.type, title: named.title, ...(named.aka ? { aka: named.aka } : {}), ...(named.aliases?.length ? { aliases: named.aliases } : {}),
    count: g.count, lastSeen: g.lastSeen, examplePrompt: logCardPrompt(g.type, logged),
    recipeKey: recipe ? g.type : null, dims: logged, ...sizeOf(drawing?.dims ?? logged), status, section: "Popular", drawing,
  };
}

/** Home "People are making right now" rows (MakingNow.tsx). `q` is what a tap builds. */
export type MakingNowItem = { slug: string; title: string; size: string; sizeAria: string; q: string };
export const MAKING_NOW_MAX = 12;

/**
 * The home strip: the live feed's counted, drawn cards, newest build first. Each row is a card's display title and engine
 * size, so it carries no visitor's typed words (privacy page) and drops what the feed drops (test traffic, generic,
 * held, junk titles). The fallback feed has no live rows → no strip.
 */
export function makingNow(feed: IdeasFeed, cap = MAKING_NOW_MAX): MakingNowItem[] {
  if (!feed.live) return [];
  return feed.sections.flatMap((s) => s.cards)
    // A drawn card is a build Yard authored, so a tap builds what the row names (an undrawn log type's fallback prompt can drop its stock).
    .filter((c) => c.count > 0 && c.lastSeen && c.drawing && !isJunkTitle(c.title))
    .sort((a, b) => b.lastSeen!.localeCompare(a.lastSeen!))
    .slice(0, cap)
    .map((c) => ({ slug: c.slug, title: c.title, size: c.size, sizeAria: c.sizeAria, q: c.examplePrompt }));
}

/** Most-built checked idea over the last 7 days that is cheap to turn live on a phone, else null. */
export function pickHero(cards: IdeaCard[], now: Date): IdeaHero | null {
  const since = new Date(now.getTime() - HERO_DAYS * DAY).toISOString();
  const ok = sortCards(cards.filter((c) => c.status === "checked" && c.lastSeen && c.lastSeen >= since && c.drawing && c.drawing.parts <= HERO_MAX_PARTS && c.count > 0));
  const h = ok[0];
  return h ? { slug: h.slug, examplePrompt: h.examplePrompt, title: h.title, count: h.count } : null;
}

/**
 * The feed: Popular (Trusted types by real count), Popular recently (built in the last 7 days), then the curated
 * sections. One card per build type across the page (first section wins). Not live, or no real rows → `base`.
 */
export function liveFeed(snap: IdeasSnapshot, base0: IdeasFeed, now = new Date(), cutoff = TEST_CUTOFF, draw: DrawType = drawingForType): IdeasFeed {
  // A curated or recipe card's own "from ..." note names its stock; that is the stock its type's log rows fold into.
  const base = { ...base0, sections: base0.sections.map((s) => ({ ...s, cards: s.cards.map((c) => { const stockId = c.stockId ?? idOfNote(c.stock); return stockId ? { ...c, stockId } : c; }) })) };
  const curated = new Map<string, IdeaCard>();
  for (const s of base.sections) for (const c of s.cards) if (!curated.has(c.buildType)) curated.set(c.buildType, c);
  const groups = groupRows(snap.rows, cutoff, (t) => curated.get(t)?.stockId ?? null);
  if (!snap.live || !groups.length) {
    const allow = listRule([], "catalog");
    const sections = base.sections.map((s) => ({ ...s, cards: s.cards.filter((c) => allow(c.buildType, c.recipeKey)) })).filter((s) => s.cards.length);
    const all = appendCatalog(mergeAliases(sections.flatMap((s) => s.cards)), allow, draw);
    stampSearchAliases([...sections.flatMap((s) => s.cards), ...all]);
    return { ...base, live: false, sections, all };
  }
  const graded = gradedTypes(base);
  const inSections = listRule(groups);
  const inCatalog = listRule(groups, "catalog");
  const cards = groups.filter((g) => inCatalog(g.type, recipeKeyFor(g))).map((g) => {
    const c = cardFor(g, curated, graded, draw);
    // Unverified-only: a titled row. Drop the drawing so it cannot take a picture slot.
    return g.trusted ? c : { ...c, drawing: null, status: "new" as const, unverified: true };
  });
  const since = new Date(now.getTime() - HERO_DAYS * DAY).toISOString();
  const used = new Set<string>();
  // Only a card a section actually renders is used (Critic row 111: Popular marked every Trusted card used, not just
  // the SECTION_MAX it shows, so low-count builds like the mail organizer and under-stairs shelves showed nowhere).
  // I-draw: a card with no baked drawing of its own build is never shown (25 of 82 live cards were a grey title).
  const take = (id: string, title: string, list: IdeaCard[]): IdeaSection => {
    const all = sortCards(list).filter((c) => c.drawing && !isJunkTitle(c.title) && !used.has(c.slug) && !used.has(c.buildType));
    const shown = all.slice(0, SECTION_MAX);
    shown.forEach((c) => { used.add(c.slug); used.add(c.buildType); });
    return { id, title, order: 0, total: all.length, cards: shown.map((c) => ({ ...c, section: title })) };
  };
  const sections = [
    // Popular: Trusted builds Critic graded (row 169), never a type the engine called Trusted on its own.
    take("popular", "Popular", cards.filter((c) => inSections(c.buildType, c.recipeKey) && c.status === "checked" && graded.has(c.buildType))),
    take("recent", "Popular recently", cards.filter((c) => inSections(c.buildType, c.recipeKey) && (c.lastSeen ?? "") >= since)),
    ...base.sections.map((s) => {
      const counted = s.cards.filter((c) => inSections(c.buildType, c.recipeKey)).map((c) => cards.find((x) => x.slug === c.slug) ?? c);
      return take(s.id, s.title, counted);
    }),
  ].filter((s) => s.cards.length).map((s, order) => ({ ...s, order }));
  // All ideas (Chief 10-25): every catalog type once, drawn or not, then each curated idea nobody has built yet.
  // Gate cards (section Catalog) come last, status new, and never enter a picture section. No cap.
  const listed = sortCards([...cards, ...base.sections.flatMap((s) => s.cards).filter((c) => inCatalog(c.buildType, c.recipeKey))]);
  const all = appendCatalog(mergeAliases(listed.filter((c) => !isJunkTitle(c.title))), inCatalog, draw);
  stampSearchAliases([...sections.flatMap((s) => s.cards), ...all]);
  return { at: snap.at || now.toISOString(), live: true, countsLive: true, hero: pickHero(cards, now), sections, all };
}

/** Names the alias map folds into this type, so search for "doll house" or "longship" hits the card. */
function searchAliases(type: string, card: IdeaCard): void {
  const extra = Object.entries(ALIAS).filter(([, to]) => to === type).map(([from]) => from).filter((s) => s !== card.slug && !(card.aliases ?? []).includes(s) && !(s in TWIN));
  if (extra.length) card.aliases = [...(card.aliases ?? []), ...extra];
}
function stampSearchAliases(cards: IdeaCard[]): void {
  for (const c of cards) searchAliases(c.buildType, c);
}

function appendCatalog(all: IdeaCard[], allow: (type: string, recipeKey?: string | null) => boolean, draw: DrawType): IdeaCard[] {
  const taken = new Set(all.map((c) => c.title.toLowerCase()));
  for (const c of catalogCards(draw)) {
    if (!allow(c.buildType, c.recipeKey)) continue;
    // A catalog prompt that names a stock the type's cards do not have is that stock's variant, not a duplicate.
    const variant = !!c.stockId && all.some((x) => x.buildType === c.buildType) && !all.some((x) => x.buildType === c.buildType && x.stockId === c.stockId);
    const prev = variant ? undefined : all.find((x) => x.buildType === c.buildType || x.slug === c.slug);
    if (prev) {
      // The log card stays. Its search names include the catalog's (doll house finds the dollhouse).
      const extra = (c.aliases ?? []).filter((s) => s !== prev.slug && !(prev.aliases ?? []).includes(s) && !(s in (TWINS as Record<string, string>)));
      if (extra.length) prev.aliases = [...(prev.aliases ?? []), ...extra];
      for (const s of extra) rememberIdeaSlug(s, prev.slug);
      continue;
    }
    // A slug another card already publishes (the Mudroom bench is "bench") is not a second card.
    const card: IdeaCard = variant ? { ...c, slug: `${c.buildType}-${c.stockId}`, title: variantTitle(c.title, c.stockId!), variant: true, drawing: null } : c;
    if (isJunkTitle(card.title) || taken.has(card.title.toLowerCase())) continue;
    taken.add(card.title.toLowerCase());
    all.push(card);
  }
  return all;
}

function dimsAgree(a?: { width: number; height: number; depth: number } | null, b?: { width: number; height: number; depth: number } | null): boolean {
  if (!a || !b) return false;
  const near = (x: number, y: number) => Math.abs(x - y) < 1 / 8;
  return (near(a.width, b.width) && near(a.depth, b.depth) && near(a.height, b.height)) || (near(a.width, b.depth) && near(a.depth, b.width) && near(a.height, b.height));
}

type CatalogFile = { cards: { buildType: string; prompt: string; title: string; dims: { width: number; height: number; depth: number }; recipe: boolean; aliases?: string[]; drawing?: IdeaCard["drawing"] }[] };

/** Passing gate builds baked by scripts/gen-idea-drawings.ts. Status stays new; Popular never sees them.
 * Their drawings stay on the card, not in drawings.json, so a log row of the same type does not suddenly
 * take a picture slot. */
export function catalogCards(draw: DrawType = drawingForType): IdeaCard[] {
  return ((CATALOG as CatalogFile).cards ?? []).map((c) => {
    const own = c.drawing ?? null;
    const shared = own ? null : draw(c.buildType);
    const stockId = stockOfText(c.prompt);
    // A borrowed picture is this card's only when it is the same size the example prompt builds.
    const drawing = own ?? (shared && dimsAgree(shared.dims, c.dims) ? shared : null);
    const built = stockId && !isMaterialStock(stockId) ? primaryMaterialOf(c.prompt) : undefined;
    for (const a of c.aliases ?? []) if (!(a in (TWINS as Record<string, string>))) rememberIdeaSlug(a, c.buildType);
    return {
      slug: c.buildType, buildType: c.buildType, title: c.title, ...(c.aliases?.length ? { aliases: c.aliases } : {}),
      count: 0, lastSeen: null, examplePrompt: c.prompt, recipeKey: c.recipe ? c.buildType : null,
      dims: c.dims, ...sizeOf(drawing?.dims ?? c.dims), ...(stockId ? { stock: stockNote(stockId, built), stockId } : {}), status: "new" as const, section: "Catalog", drawing,
    };
  });
}

/** One card per build type and stock. A later card's slug and aliases stick to the one that stays, so recipe-goal still resolves. */
function mergeAliases(list: IdeaCard[]): IdeaCard[] {
  const out: IdeaCard[] = [];
  const by = new Map<string, IdeaCard>();
  for (const c of list) {
    const prev = by.get(cardKey(c));
    if (!prev) { by.set(cardKey(c), c); out.push(c); continue; }
    const extra = [c.slug, ...(c.aliases ?? [])].filter((s) => s !== prev.slug && !(prev.aliases ?? []).includes(s));
    if (extra.length) prev.aliases = [...(prev.aliases ?? []), ...extra];
    for (const s of extra) rememberIdeaSlug(s, prev.slug);
  }
  return out;
}

/**
 * The invariant (REVIEW.md (e)): every way the feed can go wrong, as messages. Empty = good. With the snapshot, a
 * counted card whose example is a row the log stamped as test traffic is a violation too. With `graded` (the live
 * feed's gradedTypes(base)), a counted checked card or any Popular card whose type Critic never graded fails (row 169).
 */
export function feedViolations(feed: IdeasFeed, snap?: Pick<IdeasSnapshot, "rows">, graded?: Set<string>): string[] {
  const out: string[] = [];
  const loggedTest = new Set((snap?.rows ?? []).filter(isLoggedTest).map((r) => r.prompt.trim().toLowerCase()));
  const seenSlug = new Map<string, string>(), seenType = new Map<string, string>();
  for (const s of feed.sections) {
    if (s.cards.length > SECTION_MAX) out.push(`${s.id}: ${s.cards.length} cards (max ${SECTION_MAX})`);
    if (s.total < s.cards.length) out.push(`${s.id}: total ${s.total} < ${s.cards.length} cards`);
    if (!s.title.trim()) out.push(`${s.id}: no title`);
    const sorted = sortCards(s.cards);
    if (feed.countsLive && sorted.some((c, i) => c.slug !== s.cards[i].slug)) out.push(`${s.id}: not sorted by count, then lastSeen`);
    for (const c of s.cards) {
      if (seenSlug.has(c.slug)) out.push(`slug ${c.slug} in ${seenSlug.get(c.slug)} and ${s.id}`);
      if (seenType.has(c.buildType)) out.push(`build type ${c.buildType} in ${seenType.get(c.buildType)} and ${s.id}`);
      seenSlug.set(c.slug, s.id); seenType.set(c.buildType, s.id);
      const p = c.examplePrompt.trim().toLowerCase();
      if (!p || isChained(p) || /placeholder|learner/i.test(p)) out.push(`${c.slug}: example prompt "${c.examplePrompt}" is not buildable`);
      // A counted card from the log never shows a test prompt: our release prompts, or a row logged as test traffic.
      if (c.count > 0 && (TEST_PROMPTS.has(p) || loggedTest.has(p))) out.push(`${c.slug}: test prompt "${c.examplePrompt}"`);
      if (!c.title.trim() || c.title.trim() === c.examplePrompt.trim() || /^[a-z]/.test(c.title)) out.push(`${c.slug}: title "${c.title}" is not a display title`);
      if (endsOnJoiner(c.title)) out.push(`${c.slug}: title "${c.title}" ends on a joining word`);
      if (titleHasMeasure(c.title)) out.push(`${c.slug}: title "${c.title}" carries a size`);
      if (isJunkTitle(c.title)) out.push(`${c.slug}: junk title "${c.title}" (fewer than ${MIN_TITLE_LETTERS} letters)`);
      if (c.status !== "checked" && c.status !== "new") out.push(`${c.slug}: status ${c.status}`);
      if (graded && ((c.count > 0 && c.status === "checked") || s.id === "popular") && !graded.has(c.buildType)) out.push(`${c.slug}: not graded by Critic, in ${s.id} as ${c.status}`);
      if (s.id === "popular" && c.status !== "checked") out.push(`${c.slug}: Popular shows only checked cards (${c.status})`);
      if (GENERIC_TYPES.has(c.buildType)) out.push(`${c.slug}: generic fallback card`);
      if (heldOffIdeas(c.buildType, c.recipeKey)) out.push(`${c.slug}: held recipe on Ideas (${s.id})`);
      if (/bo$/.test(c.title) && !/(?:jum|gum|com|ho|lim|bim|ram|dum)bo$/i.test(c.title)) out.push(`${c.slug}: cut-off title "${c.title}"`);
      if (!c.drawing) out.push(`${c.slug}: no drawing in ${s.id}`);
      if (c.drawing && !/^\/ideas\/drawings\/[\w-]+\.[0-9a-f]+(?:\.\w+)?\.svg$/.test(c.drawing.src)) out.push(`${c.slug}: drawing ${c.drawing.src}`);
      for (const k of Object.keys(c)) if (/href|store|offer|affiliate|price|shop/i.test(k)) out.push(`${c.slug}: store field ${k}`);
    }
  }
  // All ideas: one row per build type, display titles, nothing held or generic. Picture sections also drop
  // Unverified-only types; the catalog may keep those as rows (no drawing).
  const listed = snap && listRule(groupRows(snap.rows));
  const catalog = snap && listRule(groupRows(snap.rows), "catalog");
  const allTypes = new Set<string>();
  for (const c of feed.all ?? []) {
    // One card per build type and stock. A second card of a type is a variant: its own stock, a "from" note and a prompt that names it.
    if (allTypes.has(cardKey(c))) out.push(`all: build type ${cardKey(c)} twice`);
    allTypes.add(cardKey(c));
    if (c.variant && (!c.stockId || !/^from /.test(c.stock ?? "") || stockOfText(c.examplePrompt) !== c.stockId)) out.push(`all: ${c.slug} is a variant without its stock in the note and prompt`);
    if (isJunkTitle(c.title) || /^[a-z]/.test(c.title) || endsOnJoiner(c.title) || titleHasMeasure(c.title)) out.push(`all: ${c.slug} title "${c.title}"`);
    if (GENERIC_TYPES.has(c.buildType) || heldOffIdeas(c.buildType, c.recipeKey)) out.push(`all: ${c.slug} is held or generic`);
    if (c.unverified && c.drawing) out.push(`${c.slug}: Unverified row has a drawing`);
  }
  for (const s of feed.sections) for (const c of s.cards) if (c.unverified) out.push(`${c.slug}: Unverified on a picture section (${s.id})`);
  if (listed) for (const c of feed.sections.flatMap((s) => s.cards)) if (!listed(c.buildType, c.recipeKey)) out.push(`${c.slug}: ${c.buildType} is not listed (held, generic or Unverified only)`);
  if (catalog) for (const c of feed.all ?? []) if (!catalog(c.buildType, c.recipeKey)) out.push(`${c.slug}: ${c.buildType} is not in the catalog (held or generic)`);
  if (!feed.live && feed.hero) out.push("hero on the fallback feed");
  if (feed.hero) {
    const h = feed.sections.flatMap((s) => s.cards).find((c) => c.slug === feed.hero!.slug);
    if (!h || h.status !== "checked" || (h.drawing?.parts ?? Infinity) > HERO_MAX_PARTS) out.push(`hero ${feed.hero.slug} is not a checked card with ≤${HERO_MAX_PARTS} parts`);
  }
  return out;
}
