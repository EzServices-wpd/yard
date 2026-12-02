/**
 * Ideas cards are one per (build type, named stock). A bookcase in pine, PVC and the plain one are three cards; the same
 * stock in other words, another size, or a bare board size is not. typeKey (drawings) still folds the stock away.
 * Seams: liveFeed / groupRows / feedViolations / searchPool / publicRows on built snapshots, and the real recordFromPrompt.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { curatedFeed, searchCards, searchPool, type DrawingRef, type IdeaCard } from "../src/lib/ideas/feed";
import { TEST_CUTOFF, feedViolations, groupRows, liveFeed, publicRows, typeKey } from "../src/lib/ideas/liveFeed";
import { stockOfText, stockOfRow, stockNote, variantPrompt, variantTitle, recipeStockNote } from "../src/lib/ideas/stockId";
import { withStock } from "../src/lib/ideas/groups";
import { logKey, type IdeasSnapshot, type SnapshotRow } from "../src/lib/yard/ideaLog";
import { recordFromPrompt } from "../src/lib/yard/ideaLog.server";
import { generateFromPrompt } from "../src/lib/yard/promptMain";
import { offline } from "./eval-gate-lib";
import RECIPES from "../src/lib/ideas/recipes.json";
import YARD_RECIPES from "../src/lib/yard/recipes.json";

const NOW = new Date("2026-11-01T12:00:00Z");
const T = new Date(Date.parse(TEST_CUTOFF) + 3_600_000).toISOString();
const drawAny = (t: string): DrawingRef => ({ src: `/ideas/drawings/${t}.0a.svg`, w: 480, h: 360, parts: 1, v: "0a" });
let n = 0;
const row = (prompt: string, resultKey: string, count = 1, status: SnapshotRow["status"] = "Trusted", size = "36×12×72"): SnapshotRow => ({ key: `s${n++}`, prompt, size, resultKey, status, count, lastSeen: T });
const feedOf = (rows: SnapshotRow[]) => liveFeed({ at: NOW.toISOString(), live: true, popular: [], recent: [], rows } as IdeasSnapshot, curatedFeed(RECIPES), NOW, TEST_CUTOFF, drawAny);
const cardsOf = (f: ReturnType<typeof feedOf>, type: string) => (f.all ?? []).filter((c) => c.buildType === type);

test("pine toolbox is its own card beside toolbox; typeKey still folds the stock away for drawings", () => {
  assert.equal(typeKey("builtin:pine-toolbo"), "toolbox");
  assert.equal(typeKey("builtin:cedar-birdhouse"), "birdhouse");
  const f = feedOf([row("toolbox", "builtin:toolbo", 5), row("pine toolbox", "builtin:pine-toolbo", 2)]);
  const [plain, pine] = cardsOf(f, "toolbox");
  assert.deepEqual([plain.stockId, plain.variant, plain.count], [undefined, undefined, 5]);
  assert.deepEqual([pine.stockId, pine.variant, pine.count, pine.title, pine.stock, pine.slug, pine.drawing], ["pine", true, 2, "Pine toolbox", "from pine 1× boards", "toolbox-pine", null]);
  assert.match(pine.examplePrompt, /from pine 1× boards$/);
  assert.deepEqual(feedViolations(f), []);
  // Variants are rows (All ideas, search, See all), never a picture section card.
  assert.ok(!f.sections.some((s) => s.cards.some((c) => c.variant)));
});

test("plywood, pine and PVC bookcase: the plain card holds plywood; pine and PVC are variants; sizes and wording fold", () => {
  const rows = [
    row("bookcase 36 wide 72 tall 12 deep", "builtin:bookcase", 9), row("plywood bookcase", "builtin:bookcase", 2),
    row("pine bookcase", "builtin:pine-bookcase", 3), row("bookshelf 30 wide out of 1x10 pine", "builtin:pine-bookcase", 1, "Trusted", "30×12×72"),
    row("bookcase from 3/4 inch PVC pipe", "builtin:bookcase", 1),
  ];
  const cards = cardsOf(feedOf(rows), "bookcase");
  assert.deepEqual(cards.map((c) => [c.stockId ?? null, c.count]), [[null, 11], ["pine", 4], ["pvc", 1]]);
  assert.deepEqual(cards.slice(1).map((c) => c.title), ["Pine bookcase", "PVC bookcase"]);
  assert.deepEqual(cards.slice(1).map((c) => c.stock), ["from pine 1× boards", "from ¾″ PVC"]);
  assert.equal(new Set(cards.map((c) => c.slug)).size, 3);
});

test("synonym: bookshelf and bookcase are one object; pine 1x6 and from pine 1× boards are one stock", () => {
  assert.equal(typeKey("builtin:bookshelf"), typeKey("builtin:bookcase"));
  assert.equal(stockOfText("bookshelf 36 wide out of 1x6 pine"), "pine");
  assert.equal(stockOfText("pine 1x6 bookcase"), stockOfText("bookcase from pine 1× boards"));
  assert.equal(stockOfText(variantPrompt("bookcase 36 wide 72 tall 12 deep", "pine")), "pine");
  const f = feedOf([row("bookcase", "builtin:bookcase"), row("pine 1x6 bookcase", "builtin:pine-bookcase"), row("bookshelf from pine 1× boards", "builtin:pine-bookcase")]);
  assert.equal(cardsOf(f, "bookcase").length, 2);
});

test("near-miss: no stock without a named one; a bare board size, the legs, a part and a word that only contains one are not stock", () => {
  for (const q of ["bookcase", "bookcase 2x4", "bookcase from 1x6", "pineapple rack", "round table", "table with walnut legs", "drawer with dowel pins", "box with a plywood top"]) assert.equal(stockOfText(q), null, q);
  assert.equal(stockOfText("oak table with walnut legs"), "oak");
  assert.equal(stockOfText("oak plywood bookcase"), "plywood");
  // 2x4 and 1x6 give no variant: the rows fold into the plain card.
  assert.equal(cardsOf(feedOf([row("bookcase", "builtin:bookcase"), row("bookcase from 2x4", "builtin:bookcase"), row("bookcase 1x6", "builtin:bookcase")]), "bookcase").length, 1);
  // An Unverified row never makes a variant, and a type with only stocked rows keeps one plain card.
  assert.equal(cardsOf(feedOf([row("bookcase", "builtin:bookcase"), row("pine bookcase", "builtin:pine-bookcase", 1, "Unverified")]), "bookcase").length, 1);
  const only = cardsOf(feedOf([row("pine toolbox", "builtin:pine-toolbo", 4)]), "toolbox");
  assert.deepEqual(only.map((c) => [c.title, c.variant]), [["Toolbox", undefined]]);
  assert.equal(stockOfRow({ resultKey: "builtin:pine-toolbo", prompt: "" }), "pine");
  assert.equal(stockOfRow({ stockId: "pvc", resultKey: "builtin:bookcase", prompt: "bookcase" }), "pvc");
});

test("a curated or recipe card's own stock is its type's plain card; another stock is a variant of it", () => {
  const goal = (f: ReturnType<typeof feedOf>) => cardsOf(f, "soccer-goal");
  const f = feedOf([row("goal", "recipe:pvc-soccer-goal", 6), row("pvc soccer goal", "recipe:pvc-soccer-goal", 2), row("soccer goal from pine boards", "builtin:pine-soccer-goal", 1)]);
  assert.deepEqual(goal(f).map((c) => [c.stockId ?? null, c.stock ?? null, c.count, c.variant ?? false]), [["pvc", "from ¾″ PVC", 8, false], ["pine", "from pine 1× boards", 1, true]]);
  assert.ok(withStock(f.all!, "¾″ PVC").some((c) => c.buildType === "soccer-goal" && !c.variant), "PVC Soccer Goal is under the PVC chip");
  assert.equal(withStock(f.all!, "Pine 1× boards").length, 1);
  // Only pine rows for a curated popsicle card: the curated card stays the type's card, pine is its variant.
  const eiffel = cardsOf(feedOf([row("pine eiffel tower", "builtin:pine-eiffel-tower", 3)]), "eiffel-tower");
  assert.deepEqual(eiffel.map((c) => [c.stockId, c.variant ?? false, c.count]), [["pine", true, 3], ["popsicle", false, 0]]);
  // The curated card's own note is not overwritten, and the garden bed's recipe stock does not make a second card.
  assert.equal(cardsOf(f, "raised-garden-bed").filter((c) => c.stock === "from 2× lumber").length, 1);
  assert.equal(cardsOf(f, "raised-garden-bed").length, 1);
  assert.deepEqual(feedViolations(f), []);
});

test("recipes.json carries a recipe's stock note only when the tap builds from that stock (primary material), as the recipe says it", () => {
  const by = new Map((YARD_RECIPES as unknown as { recipes: { key: string; stock?: string }[] }).recipes.map((r) => [`recipe-${r.key}`, r.stock]));
  for (const r of [...RECIPES.popular, ...RECIPES.fresh] as { id: string; prompt: string; stock?: string }[]) {
    const built = offline(() => generateFromPrompt(r.prompt).primaryMaterialId);
    assert.equal(r.stock ?? null, by.get(r.id) === built ? recipeStockNote(built) : null, `${r.id}: note vs "${built}"`);
  }
  // The three the first cut baked that the build contradicts: a plywood cart on 2×2 posts, a box and a feeder bought mostly as 1×6.
  for (const id of ["recipe-utility-cart", "recipe-jewelry-box", "recipe-bird-feeder"]) assert.equal((RECIPES.popular as { id: string; stock?: string }[]).concat(RECIPES.fresh as never).find((r) => r.id === id)?.stock, undefined, id);
  assert.equal(recipeStockNote("pvc-3-4-sch40"), "from ¾″ PVC");
  assert.equal(recipeStockNote("lumber-1x6-8"), "from 1×6");
});

test("logKey with no stock is the same hash as before this PR (pinned: every stored key keeps its count)", () => {
  assert.deepEqual([logKey("bookshelf", "builtin:bookshelf", "36×12×72"), logKey("pine bookcase", "builtin:pine-bookcase", "36×12×72"), logKey("goal", "recipe:pvc-soccer-goal", "48×18×36")], ["2b76bef1", "a40bf3f8", "2d59ff67"]);
});

test("a catalog prompt naming a stock is a variant only when its type has another stock's card", () => {
  const f = feedOf([row("bridge", "builtin:bridge", 3)]);
  const bridges = cardsOf(f, "bridge");
  assert.deepEqual(bridges.map((c) => [c.stockId ?? null, c.variant ?? false]), [["straws", false], ["dowel", true]]);
  assert.deepEqual([bridges[1].title, bridges[1].stock, bridges[1].examplePrompt, bridges[1].drawing], ["Dowel bridge", "from dowels", "bridge from 3/8 inch dowels", null]);
  assert.deepEqual(feedViolations(f), []);
  // The page's lazy catalog merge and search both see it.
  assert.ok(searchCards(searchPool(f), "dowel bridge").some((c) => c.slug === "bridge-dowel"));
});

test("feedViolations: the same type twice is fine with different stocks, an error with the same; a variant must name its stock", () => {
  const f = feedOf([row("toolbox", "builtin:toolbo"), row("pine toolbox", "builtin:pine-toolbo")]);
  const [plain, pine] = cardsOf(f, "toolbox");
  const twice = (all: IdeaCard[]) => feedViolations({ ...f, all });
  assert.deepEqual(twice([plain, pine]), []);
  assert.match(twice([plain, { ...pine, slug: "x", stockId: undefined, variant: undefined, stock: undefined }]).join("\n"), /build type toolbox twice/);
  assert.match(twice([plain, { ...pine, slug: "x" }, { ...pine, slug: "y" }]).join("\n"), /build type toolbox\+pine twice/);
  assert.match(twice([plain, { ...pine, stock: undefined }]).join("\n"), /variant without its stock/);
  assert.match(twice([plain, { ...pine, examplePrompt: "toolbox 22 long" }]).join("\n"), /variant without its stock/);
});

test("privacy: no variant carries a visitor's words; the public snapshot carries the stock id and no prompt", () => {
  const typed = "zq my nan's pine toolbox for jam";
  const rows = [row("toolbox", "builtin:toolbo"), row(typed, "builtin:pine-toolbo")];
  assert.ok(!JSON.stringify(feedOf(rows).all).toLowerCase().includes("nan"));
  const pub = publicRows(rows.map((r) => ({ ...r, lastSeen: T })));
  assert.deepEqual(pub.map((r) => r.stockId), [undefined, "pine"]);
  assert.ok(!JSON.stringify(pub).includes("jam"));
  assert.equal(groupRows(rows).length, 2);
});

test("the log: stockId is written and keyed only when a stock is named, so every old key keeps its count", async () => {
  assert.equal(logKey("a", "builtin:b", "1×1×1"), logKey("a", "builtin:b", "1×1×1", undefined));
  assert.notEqual(logKey("a", "builtin:b", "1×1×1"), logKey("a", "builtin:b", "1×1×1", "pine"));
  const plain = (await recordFromPrompt("bookcase 36 wide 72 tall 12 deep"))!, pvc = (await recordFromPrompt("pvc bookcase"))!;
  assert.equal(plain.stockId, undefined);
  assert.deepEqual([pvc.stockId, pvc.resultKey], ["pvc", "builtin:bookcase"]);
  assert.equal((await recordFromPrompt("pvc bookcase"))!.key, pvc.key, "the same prompt keeps one key");
  assert.equal(stockNote("pvc"), "from ¾″ PVC");
  assert.equal(variantTitle("PVC soccer goal", "pvc"), "PVC soccer goal");
  assert.equal(variantTitle("Soccer goal", "pine"), "Pine soccer goal");
});
