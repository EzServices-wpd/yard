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
import { stockOf, withStock } from "../src/lib/ideas/groups";
import { logKey, type IdeasSnapshot, type SnapshotRow } from "../src/lib/yard/ideaLog";
import { recordFromPrompt } from "../src/lib/yard/ideaLog.server";
import { generateFromPrompt } from "../src/lib/yard/promptMain";
import { buildPlan } from "../src/lib/yard/report";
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
  assert.deepEqual([pine.stockId, pine.variant, pine.count, pine.title, pine.stock, pine.slug, pine.drawing], ["pine", true, 2, "Pine toolbox", "from pine 1×6", "toolbox-pine", null]);
  assert.match(pine.examplePrompt, / from pine$/);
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
  assert.deepEqual(cards.slice(1).map((c) => c.stock), ["from pine 1×4", "from ¾″ PVC"]);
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

test("a stock word that is a part, a street, a tree, a name, a fruit or syrup is not stock; the real uses still are", () => {
  for (const q of [
    "pvc door", "pvc trim", "bookcase with pvc cement", "shelf with pvc feet",
    "Pine Street bench", "pine st bench", "my dog Pine", "a pine tree", "pine cone holder",
    "ash tray", "ashtray", "cherry tomato planter", "maple syrup shelf",
  ]) assert.equal(stockOfText(q), null, q);
  for (const [q, id] of [
    ["PVC pipe fort", "pvc"], ["pvc bookcase", "pvc"], ["bookcase from 3/4 inch PVC pipe", "pvc"], ["from ¾″ PVC", "pvc"],
    ["pine bookcase", "pine"], ["pine 1x6 bookcase", "pine"], ["bookcase from pine 1× boards", "pine"], ["pine toolbox", "pine"],
    ["ash bookcase", "ash"], ["from ash", "ash"], ["cherry bookcase", "cherry"], ["from cherry", "cherry"],
    ["maple bookcase", "maple"], ["from maple", "maple"],
  ] as const) assert.equal(stockOfText(q), id, q);
  // A typed street or fruit does not become a variant, even when the engine led the result key with the species.
  const f = feedOf([row("bench", "builtin:bench", 3), row("Pine Street bench", "builtin:pine-bench", 1), row("cherry tomato planter", "builtin:cherry-planter", 1)]);
  assert.equal(cardsOf(f, "bench").filter((c) => c.variant || c.stockId === "pine").length, 0);
  assert.equal((f.all ?? []).filter((c) => c.stockId === "cherry").length, 0);
});

test("a curated or recipe card's own stock is its type's plain card; another stock is a variant of it", () => {
  const goal = (f: ReturnType<typeof feedOf>) => cardsOf(f, "soccer-goal");
  const f = feedOf([row("goal", "recipe:pvc-soccer-goal", 6), row("pvc soccer goal", "recipe:pvc-soccer-goal", 2), row("soccer goal from pine boards", "builtin:pine-soccer-goal", 1)]);
  assert.deepEqual(goal(f).map((c) => [c.stockId ?? null, c.stock ?? null, c.count, c.variant ?? false]), [["pvc", "from ¾″ PVC", 8, false], ["pine", "from pine", 1, true]]);
  assert.ok(withStock(f.all!, "¾″ PVC").some((c) => c.buildType === "soccer-goal" && !c.variant), "PVC Soccer Goal is under the PVC chip");
  assert.equal(withStock(f.all!, "Pine").length, 1);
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

test("stockNote follows the build's catalog stock, never a fixed 1× suffix", () => {
  assert.equal(stockNote("pine", "lumber-2x4-8"), "from pine 2×4");
  assert.equal(stockNote("oak", "lumber-2x4-8"), "from oak 2×4");
  assert.equal(stockNote("cedar", "lumber-1x6-8"), "from cedar 1×6");
  assert.equal(stockNote("walnut", "lumber-2x6-8"), "from walnut 2×6");
  assert.equal(stockNote("pine"), "from pine");
  assert.equal(stockNote("walnut"), "from walnut");
  assert.equal(stockNote("pvc"), "from ¾″ PVC");
  assert.equal(stockNote("pvc", "lumber-2x4-8"), "from ¾″ PVC");
  assert.equal(stockNote("plywood"), "from ¾″ plywood");
  assert.equal(stockNote("popsicle"), "from popsicle sticks");
  assert.equal(stockOfText("sawhorse from pine 2×4"), "pine");
  assert.equal(stockOfText(variantPrompt("sawhorse", "pine")), "pine");
  assert.equal(variantPrompt("sawhorse 21 wide from pine 1× boards", "pine"), "sawhorse 21 wide from pine");
  // Near-miss: a bare size still is not a named stock; the old 1× boards suffix is gone.
  assert.equal(stockOfText("sawhorse from 2x4"), null);
  assert.equal(stockNote("pine"), "from pine");
  assert.notEqual(stockNote("pine"), "from pine 1× boards");
});

test("stock chips: one chip per species, whatever member size the note names", () => {
  assert.equal(stockOf({ stock: "from pine 2×4" }), "Pine");
  assert.equal(stockOf({ stock: "from pine 1×6" }), "Pine");
  assert.equal(stockOf({ stock: "from cedar 1×4" }), "Cedar");
  assert.equal(stockOf({ stock: "from pine" }), "Pine");
  assert.equal(stockOf({ stock: "from 2×4" }), "2× lumber");
  assert.equal(stockOf({ stock: "from 2× lumber" }), "2× lumber");
  assert.equal(stockOf({ stock: "from 1×6" }), "1×6");
  assert.equal(stockOf({ stock: "from popsicle sticks" }), "Popsicle sticks");
  assert.equal(stockOf({ stock: "from ¾″ PVC" }), "¾″ PVC");
  assert.equal(stockOf({ stock: "for a 36 × 48 double-hung" }), null);
  const f = feedOf([
    row("sawhorse", "builtin:sawhorse"), row("pine sawhorse", "builtin:pine-sawhorse"),
    row("birdhouse", "builtin:birdhouse"), row("pine birdhouse", "builtin:pine-birdhouse"),
  ]);
  assert.ok(withStock(f.all!, "Pine").some((c) => c.slug === "sawhorse-pine"));
  assert.ok(withStock(f.all!, "Pine").some((c) => c.slug === "birdhouse-pine"));
  assert.equal(withStock(f.all!, "Pine 1× boards").length, 0);
  assert.equal(withStock(f.all!, "Pine 2×4").length, 0);
});

test("a pine sawhorse card names 2×4, the stock the tap actually builds", () => {
  const f = feedOf([row("sawhorse", "builtin:sawhorse"), row("pine sawhorse", "builtin:pine-sawhorse")]);
  const pine = cardsOf(f, "sawhorse").find((c) => c.variant);
  assert.equal(pine?.stock, "from pine 2×4");
  assert.match(pine!.examplePrompt, / from pine$/);
  assert.equal(offline(() => generateFromPrompt(pine!.examplePrompt).primaryMaterialId), "lumber-2x4-8");
  const cedar = cardsOf(feedOf([row("birdhouse", "builtin:birdhouse"), row("cedar birdhouse", "builtin:cedar-birdhouse")]), "birdhouse").find((c) => c.variant);
  assert.equal(cedar?.stock, "from cedar 1×4");
  assert.equal(offline(() => generateFromPrompt(cedar!.examplePrompt).primaryMaterialId), "lumber-1x4-8");
  // Split-X #474: the tap never types the size. "birdhouse from cedar 1×4" read 1×4 as 1 ft × 4 ft: a 48"-deep
  // birdhouse with 8 boards ($136.94) where the card's own build is 2 boards ($64.94).
  for (const c of [cedar!, pine!]) assert.doesNotMatch(c.examplePrompt, /\d\s*[×x]\s*\d/, c.examplePrompt);
  const pineBird = cardsOf(feedOf([row("birdhouse", "builtin:birdhouse"), row("pine birdhouse", "builtin:pine-birdhouse")]), "birdhouse").find((c) => c.variant)!;
  for (const [card, typed] of [[cedar!, "cedar birdhouse"], [pineBird, "pine birdhouse"]] as const) {
    const [tap, own] = offline(() => [buildPlan(generateFromPrompt(card.examplePrompt)), buildPlan(generateFromPrompt(typed))]);
    assert.deepEqual(tap.bom.map((b) => [b.catalogId, b.quantity]), own.bom.map((b) => [b.catalogId, b.quantity]), card.examplePrompt);
    assert.equal(tap.totals.estCostUsd, own.totals.estCostUsd, card.examplePrompt);
  }
});

test("every stock-labelled Ideas card's note matches the tap's primary stock", () => {
  const f = feedOf([
    row("sawhorse", "builtin:sawhorse"), row("pine sawhorse", "builtin:pine-sawhorse"),
    row("birdhouse", "builtin:birdhouse"), row("pine birdhouse", "builtin:pine-birdhouse"), row("cedar birdhouse", "builtin:cedar-birdhouse"),
    row("nightstand", "builtin:nightstand"), row("pine nightstand", "builtin:pine-nightstand"),
    row("picture frame", "builtin:picture-frame"), row("pine picture frame", "builtin:pine-picture-frame"),
    row("toolbox", "builtin:toolbo"), row("pine toolbox", "builtin:pine-toolbo"),
    row("bookcase", "builtin:bookcase"), row("oak bookcase", "builtin:oak-bookcase"), row("walnut bookcase", "builtin:walnut-bookcase"),
    row("goal", "recipe:pvc-soccer-goal"),
    row("bridge", "builtin:bridge"),
  ]);
  const cards = f.all ?? [];
  const labelled = cards.filter((c) => c.stockId);
  assert.ok(labelled.length >= 8, `${labelled.length} stock-labelled cards`);
  const oldNote = (id: string) => {
    const mat: Record<string, string> = { plywood: "from ¾″ plywood", pvc: "from ¾″ PVC", jumbo: "from jumbo craft sticks", popsicle: "from popsicle sticks", straws: "from drinking straws", skewers: "from bamboo skewers", dowel: "from dowels", cardboard: "from cardboard" };
    return mat[id] ?? `from ${id} 1× boards`;
  };
  const changed: string[] = [];
  for (const c of labelled) {
    const built = offline(() => generateFromPrompt(c.examplePrompt).primaryMaterialId);
    const want = stockNote(c.stockId!, built);
    assert.equal(c.stock, want, `${c.slug}: note "${c.stock}" vs ${built}`);
    const before = oldNote(c.stockId!);
    if (c.stock !== before) changed.push(`${c.slug}: "${before}" → "${c.stock}" because the tap builds ${built}`);
  }
  assert.ok(changed.some((l) => l.startsWith("sawhorse-pine:")), changed.join("\n"));
  // Novel species on a bookcase: oak and walnut notes follow their 1×4 primary, not a 1× boards suffix.
  const oak = cardsOf(f, "bookcase").find((c) => c.stockId === "oak");
  const walnut = cardsOf(f, "bookcase").find((c) => c.stockId === "walnut");
  assert.equal(oak?.stock, "from oak 1×4");
  assert.equal(walnut?.stock, "from walnut 1×4");
});

