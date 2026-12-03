/**
 * Ideas feed memo: the same prompt or type+dims is not rebuilt, and cards/notes/variants stay identical
 * across a second liveFeed. Seams: liveFeed / logOnlyName / stockNote on a built snapshot.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { curatedFeed, type DrawingRef } from "../src/lib/ideas/feed";
import { TEST_CUTOFF, liveFeed, logOnlyName } from "../src/lib/ideas/liveFeed";
import { stockNote } from "../src/lib/ideas/stockId";
import type { IdeasSnapshot, SnapshotRow } from "../src/lib/yard/ideaLog";
import RECIPES from "../src/lib/ideas/recipes.json";

const NOW = new Date("2026-11-01T12:00:00Z");
const T = new Date(Date.parse(TEST_CUTOFF) + 3_600_000).toISOString();
const drawAny = (t: string): DrawingRef => ({ src: `/ideas/drawings/${t}.0a.svg`, w: 480, h: 360, parts: 1, v: "0a" });
let n = 0;
const row = (prompt: string, resultKey: string, count = 1, stockId?: string): SnapshotRow =>
  ({ key: `m${n++}`, prompt, size: "36×12×72", resultKey, status: "Trusted", count, lastSeen: T, ...(stockId ? { stockId } : {}) });

const snap: IdeasSnapshot = {
  at: NOW.toISOString(), live: true, popular: [], recent: [],
  rows: [
    row("bookcase", "builtin:bookcase", 9),
    row("pine bookcase", "builtin:pine-bookcase", 3, "pine"),
    row("cedar bookcase", "builtin:cedar-bookcase", 2, "cedar"),
    row("bookcase from 3/4 inch PVC pipe", "builtin:bookcase", 1, "pvc"),
  ],
};
const feedOf = () => liveFeed(snap, curatedFeed(RECIPES), NOW, TEST_CUTOFF, drawAny);
const pick = (c: { slug: string; buildType: string; title: string; examplePrompt: string; stock?: string; stockId?: string; variant?: boolean; count: number }) =>
  ({ slug: c.slug, buildType: c.buildType, title: c.title, examplePrompt: c.examplePrompt, stock: c.stock ?? null, stockId: c.stockId ?? null, variant: c.variant ?? false, count: c.count });

test("a second liveFeed of the same snapshot is the same cards, notes, variants and order", () => {
  const a = feedOf(), b = feedOf();
  const cards = (f: ReturnType<typeof feedOf>) => ({
    sections: f.sections.map((s) => ({ id: s.id, order: s.order, total: s.total, cards: s.cards.map(pick) })),
    all: (f.all ?? []).map(pick),
    hero: f.hero ?? null,
  });
  assert.deepEqual(cards(b), cards(a));
  const book = (a.all ?? []).filter((c) => c.buildType === "bookcase");
  assert.deepEqual(book.map((c) => [c.stockId ?? null, c.variant ?? false]), [[null, false], ["pine", true], ["cedar", true], ["pvc", true]]);
  assert.equal(book.find((c) => c.stockId === "pine")!.stock, "from pine 1×4");
  assert.match(book.find((c) => c.stockId === "cedar")!.stock ?? "", /^from cedar/);
  // A material variant's note is stockNote with no catalog id (the engine is not consulted).
  assert.equal(book.find((c) => c.stockId === "pvc")!.stock, stockNote("pvc"));
});

test("memo keys do not leak: pine and cedar notes stay distinct, and the same type+dims name is stable", () => {
  const f = feedOf();
  const pine = (f.all ?? []).find((c) => c.slug === "bookcase-pine")!;
  const cedar = (f.all ?? []).find((c) => c.slug === "bookcase-cedar")!;
  assert.equal(pine.stock, "from pine 1×4");
  assert.match(cedar.stock ?? "", /^from cedar/);
  assert.notEqual(pine.stock, cedar.stock);
  const dims = { width: 36, depth: 12, height: 72 };
  assert.deepEqual(logOnlyName("bookcase", dims), logOnlyName("bookcase", dims));
  assert.notEqual(logOnlyName("bookcase", dims).title, logOnlyName("nightstand", dims).title);
});
