/**
 * All ideas (Chief 10-25, Direction A catalog PR 1): every listed build type once, drawn or not, searchable, from the
 * prompt-free snapshot. listRule keeps held and generic types off every surface. Unverified-only types stay off
 * picture sections and show up as catalog rows (search and See all).
 * Seams: liveFeed's output on the saved 10-25 /api/ideas-snapshot, and the Ideas page's server markup.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IdeasPageView } from "../src/components/ideas/IdeasPageView";
import { IdeaRow } from "../src/components/ideas/IdeaCard";
import { groupCards, groupView } from "../src/lib/ideas/groups";
import { ALL_SHOW, cardKey, curatedFeed, searchCards, searchPool, type IdeasFeed } from "../src/lib/ideas/feed";
import { GENERIC_TYPES, feedViolations, gradedTypes, heldOffIdeas, liveFeed, type PublicSnapshot } from "../src/lib/ideas/liveFeed";
import RECIPES from "../src/lib/ideas/recipes.json";
import LIVE from "./fixtures/ideas-snapshot-2026-10-25.json";
import type { IdeasSnapshot, SnapshotRow } from "../src/lib/yard/ideaLog";

const PUB = LIVE as unknown as PublicSnapshot;
const rows = (rs: PublicSnapshot["rows"]): SnapshotRow[] => rs.map((r, i) => ({ key: `p${i}`, prompt: "", resultKey: `${r.recipe ? "recipe" : "builtin"}:${r.buildType}`, size: r.size, status: r.status, count: r.count, lastSeen: r.lastSeen }));
const snap: IdeasSnapshot = { ...PUB, rows: rows(PUB.rows), popular: rows(PUB.popular), recent: rows(PUB.recent) };
const base = curatedFeed(RECIPES);
const feed = liveFeed(snap, base, new Date(snap.at));
const all = feed.all ?? [];
const page = (f: IdeasFeed, incoming = "") => renderToStaticMarkup(createElement(IdeasPageView, { incoming, learned: [], onBuild: () => {}, feed: f })).replace(/&amp;/g, "&");

// Straight from the snapshot rows (not through the feed's grouping): types with a Trusted build, and Unverified-only types.
const trusted = new Set(PUB.rows.filter((r) => r.status === "Trusted").map((r) => r.buildType));
const unverifiedOnly = [...new Set(PUB.rows.map((r) => r.buildType))].filter((t) => !trusted.has(t));

test("All ideas lists every Trusted, unheld, non-generic build type exactly once, plus each curated idea nobody built", () => {
  const want = [...trusted].filter((t) => !heldOffIdeas(t, null) && !GENERIC_TYPES.has(t));
  const types = all.map((c) => c.buildType), keys = all.map(cardKey);
  assert.deepEqual(keys.filter((t, i) => keys.indexOf(t) !== i), [], "one row per build type and stock");
  for (const t of want) assert.ok(types.includes(t), `${t} is missing`);
  const curatedOnly = all.filter((c) => !trusted.has(c.buildType) && !c.unverified && !c.variant);
  const variants = all.filter((c) => c.variant);
  const unvRows = all.filter((c) => c.unverified);
  for (const c of curatedOnly) assert.equal(c.count, 0, `${c.slug} has builds but no Trusted row`);
  assert.equal(all.length, want.length + curatedOnly.length + unvRows.length + variants.length);
  // 10-25 Trusted types, minus held synonyms the engine now builds (planter box stays off Ideas), plus curated ideas
  // nobody has built, the gate catalog (its dowel bridge is the one stock variant, a row with no drawing), and 5 Unverified-only rows.
  assert.deepEqual([want.length, all.filter((c) => !c.drawing).length, curatedOnly.length, unvRows.length], [85, 37, 57, 5]);
  assert.deepEqual(feedViolations(feed, snap, gradedTypes(base)), []);
});

test("one rule: held and generic types are nowhere; Unverified-only types are catalog rows, not picture cards", () => {
  assert.deepEqual(unverifiedOnly.sort(), ["bird-feeder", "colosseum", "compost-bin", "ferris-wheel", "glider", "jewelry-box", "outdoor-storage-bench", "pergola", "picnic-table", "taj-mahal", "utility-cart"]);
  const shown = [...feed.sections.flatMap((s) => s.cards), ...all];
  const rowOnly = unverifiedOnly.filter((t) => !heldOffIdeas(t, null));
  assert.deepEqual(rowOnly.sort(), ["bird-feeder", "jewelry-box", "outdoor-storage-bench", "picnic-table", "utility-cart"]);
  for (const c of shown) assert.ok(!heldOffIdeas(c.buildType, c.recipeKey) && !GENERIC_TYPES.has(c.buildType), `${c.slug} held or generic`);
  for (const c of feed.sections.flatMap((s) => s.cards)) assert.ok(!c.unverified && !rowOnly.includes(c.buildType), `${c.slug} Unverified on a picture section`);
  for (const t of rowOnly) {
    const c = all.find((x) => x.buildType === t);
    assert.ok(c && c.unverified && !c.drawing, `${t} is not an undrawn catalog row`);
  }
  for (const t of unverifiedOnly.filter((t) => heldOffIdeas(t, null))) assert.ok(!shown.some((c) => c.buildType === t), `${t} held type shows`);
  // The guard names a generic that slips into the catalog, and an Unverified card that grows a drawing.
  const bad: IdeasFeed = { ...feed, all: [...all, { ...all[0], slug: "storage-unit", buildType: "storage-unit", title: "Storage unit" }] };
  assert.ok(feedViolations(bad, snap).some((v) => v.includes("storage-unit") && /held or generic|not in the catalog/.test(v)));
  const drawn = { ...feed, all: all.map((c) => (c.buildType === "utility-cart" ? { ...c, drawing: all.find((x) => x.drawing)!.drawing } : c)) };
  assert.ok(feedViolations(drawn, snap).some((v) => v.includes("Unverified row has a drawing")));
});

test("ungraded types are marked new and stay out of Popular and the hero; undrawn ones keep the engine title and size", () => {
  const graded = gradedTypes(base);
  for (const c of all) if (!graded.has(c.buildType)) assert.equal(c.status, "new", c.slug);
  assert.ok(feed.sections.find((s) => s.id === "popular")!.cards.every((c) => c.status === "checked"));
  assert.ok(feed.hero && graded.has(feed.hero.slug));
  const goal = all.find((c) => c.buildType === "soccer-goal")!;
  assert.equal(goal.title, "PVC soccer goal");
  assert.equal(goal.slug, "soccer-goal");
  assert.equal(goal.status, "new");
  assert.ok(goal.drawing, "the recipe card draws the goal");
  assert.ok(goal.aliases?.includes("recipe-goal") || goal.aliases?.includes("pvc-soccer-goal"));
});

test("a type's size is its most-built size; a tie goes to the newest", () => {
  // Sideboard now has a baked drawing, so its card size is that drawing. Ottoman is still a log-only undrawn type.
  const r = (size: string, count: number, lastSeen: string): SnapshotRow => ({ key: size + lastSeen, prompt: "", resultKey: "builtin:ottoman", size, status: "Trusted", count, lastSeen });
  const at = (s: IdeasSnapshot["rows"]) => liveFeed({ ...snap, rows: [...snap.rows.filter((x) => x.resultKey !== "builtin:ottoman"), ...s] }, base, new Date(snap.at)).all!.find((c) => c.buildType === "ottoman")!.size;
  assert.equal(at([r("54×18×34", 2, "2026-10-20T00:00:00Z"), r("60×18×34", 2, "2026-10-24T00:00:00Z")]), "60 × 18 × 34 in");
  assert.equal(at([r("60×18×34", 2, "2026-10-20T00:00:00Z"), r("54×18×34", 2, "2026-10-24T00:00:00Z")]), "54 × 18 × 34 in");
  assert.equal(at([r("54×18×34", 3, "2026-10-20T00:00:00Z"), r("60×18×34", 2, "2026-10-24T00:00:00Z")]), "54 × 18 × 34 in");
});

test("privacy: no word a visitor typed reaches All ideas", () => {
  const typed = ["my nan's wobbly sideboard 61 wide", "rocket for my son 30 tall"];
  const raw: IdeasSnapshot = { ...snap, rows: [...snap.rows, { ...snap.rows[0], key: "t1", prompt: typed[0], resultKey: "builtin:sideboard", lastSeen: snap.at }, { ...snap.rows[0], key: "t2", prompt: typed[1], resultKey: "builtin:rocket", lastSeen: snap.at }] };
  const body = JSON.stringify(liveFeed(raw, base, new Date(snap.at)).all).toLowerCase();
  for (const t of typed) assert.ok(!body.includes(t) && !body.includes(t.split(" ").slice(1, 3).join(" ")), t);
});

// 12a (Ezra via Chief 10-26): the flat All ideas list is no longer the page; each group's See all is that list, in place.
test("the page: no flat list; every listed type is one link in its group (card or See all row), never an empty picture box", () => {
  const html = page(feed);
  assert.doesNotMatch(html, /id="ideas-all"|>All ideas</, "no flat All ideas section");
  const groups = groupCards(all);
  const reach = groups.flatMap((g) => { const v = groupView(g.cards, true, Infinity); return [...v.top, ...v.rows]; });
  assert.deepEqual(reach.map((c) => c.slug).sort(), all.map((c) => c.slug).sort(), "each listed type reachable once");
  // The labels add up to the catalog: every group’s See all count, including the new illustrated cards.
  const labels = [...html.matchAll(/data-ideas-show-all="See all (\d+)"/g)].reduce((n, m) => n + Number(m[1]), 0);
  assert.equal(labels, all.length);
  assert.equal(all.length, 148);
  for (const [, href] of html.matchAll(/<a href="([^"]+)"[^>]*data-idea="/g)) assert.match(href, /^\/workspace\?q=/);
  assert.doesNotMatch(html, /data-idea-no-drawing/, "a card always has its drawing");
  // An undrawn type is a row once See all opens, title, New mark and size kept (the flat list's row).
  const toys = renderToStaticMarkup(createElement(IdeaRow, { card: all.find((c) => c.buildType === "soccer-goal")!, href: "/workspace?q=x", onOpen: () => {} }));
  assert.match(toys, /data-idea-row="soccer-goal"[^>]*>.*?PVC soccer goal.*?New, not checked yet/);
  assert.equal(ALL_SHOW, 24);
  // The fallback feed (store down) groups its sections the same way, with no rows until a See all opens.
  assert.match(page(base), /data-ideas-group="furniture"/);
  assert.doesNotMatch(page(base), /data-idea-row=/);
});

test("search reaches every listed type with the page's aliases; an undrawn hit is a row, not a blank card", () => {
  const pool = searchPool(feed);
  for (const [q, t] of [["soccer", "soccer-goal"], ["soccer goal", "soccer-goal"], ["toolbox", "toolbox"], ["utility cabinet", "utility-cabinet"], ["bookshelf", "bookcase"], ["wardrobe", "wardrobe"]]) assert.equal(searchCards(pool, q)[0]?.buildType, t, q);
  assert.equal(searchCards(pool, "utility cart")[0]?.buildType, "utility-cart", "an Unverified-only type is searchable");
  assert.ok(searchCards(pool, "picnic table").some((c) => c.buildType === "picnic-table" && c.unverified && !c.drawing));
  // One card per build type in search too: the corner shelf's near-variant "Too small for books" never rides along.
  for (const f of [feed, base]) {
    const types = searchPool(f).map(cardKey);
    assert.deepEqual(types.filter((t, i) => types.indexOf(t) !== i), [], "one search card per build type and stock");
    assert.ok(!searchCards(searchPool(f), "bookshelf").some((c) => c.title === "Too small for books"));
  }
  const html = page(feed, "soccer goal");
  const res = html.slice(html.indexOf("data-ideas-results"));
  assert.match(res, /data-idea="soccer-goal"/);
  assert.ok(!res.includes("data-idea-no-drawing"));
  // A drawn log type (the baked rocket) is a card with its own drawing, not a row.
  const hit = page(feed, "rocket");
  const card = hit.slice(hit.indexOf("data-ideas-results"));
  assert.match(card, /data-idea="rocket"[^>]*>.*?<img src="\/ideas\/drawings\/rocket\.[0-9a-f]{8}\.svg"/);
  assert.ok(!card.includes('data-idea-row="rocket"'));
  // Unverified-only: a row labeled Unverified, never a picture, and the search list is not cut at 24.
  const cart = page(feed, "utility cart");
  const cartRes = cart.slice(cart.indexOf("data-ideas-results"));
  assert.match(cartRes, /data-idea-row="utility-cart"[^>]*>.*?Utility cart.*?Unverified/);
  assert.doesNotMatch(cartRes, /data-idea="utility-cart"/);
  const proto = all[0];
  const racks = Array.from({ length: 30 }, (_, i) => ({ ...proto, slug: `rack-${i}`, buildType: `rack-${i}`, title: `Rack ${i}`, examplePrompt: `rack ${i}`, drawing: null, status: "new" as const, unverified: false, blurb: "", stock: undefined, section: "Store" }));
  const wide: IdeasFeed = { ...feed, sections: [{ id: "racks", title: "Racks", order: 0, total: racks.length, cards: racks }], all: racks };
  const n = searchCards(searchPool(wide), "rack").length;
  assert.ok(n > 24, `rack search only found ${n}`);
  const many = page(wide, "rack");
  const manyRes = many.slice(many.indexOf("data-ideas-results"));
  assert.equal((manyRes.match(/data-idea-row="rack-/g) ?? []).length, 30);
  assert.match(manyRes, new RegExp(`>${n} ideas\\. Enter opens the first\\.<`));
});
