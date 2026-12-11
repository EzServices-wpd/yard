/** YS-19: /ideas stock chips come grouped by family (sheet goods, lumber, craft sticks, pipe, other), plywood first, and "2×4" is part of "2× lumber". */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IdeasPageView } from "../src/components/ideas/IdeasPageView";
import { curatedFeed } from "../src/lib/ideas/feed";
import { orderStocks, stockFamily, stockOf, withStock, type StockFamily } from "../src/lib/ideas/groups";
import { MATERIALS, stockNote } from "../src/lib/ideas/stockId";
import { NAMED_LUMBER_SPECIES } from "../src/lib/yard/namedLumberSpecies";
import RECIPES from "../src/lib/ideas/recipes.json";

const feed = curatedFeed(RECIPES);
const all = feed.all ?? feed.sections.flatMap((s) => s.cards);
const chipsOf = (html: string) => [...html.matchAll(/data-ideas-stock="([^"]+)"/g)].map((m) => m[1]);

test("the rendered chips: All first, then sheet goods, lumber, craft sticks, pipe, other, with 3/4 plywood leading", () => {
  const html = renderToStaticMarkup(createElement(IdeasPageView, { incoming: "", learned: [], onBuild: () => {}, feed })).replace(/&amp;/g, "&");
  assert.deepEqual(chipsOf(html), ["all", "¾″ plywood", "2× lumber", "1×6", "Popsicle sticks", "Jumbo craft sticks", "¾″ PVC", "Drinking straws", "Bamboo skewers"]);
});

test("orderStocks: families in order, each keeps its incoming order, nothing added or dropped", () => {
  const live = ["Pine", "Popsicle sticks", "Cardboard", "¾″ PVC", "Oak", "¾″ plywood", "1×6", "Dowels", "Jumbo craft sticks", "2× lumber", "Zzz new stock"];
  const out = orderStocks(live);
  assert.deepEqual(out, ["¾″ plywood", "Pine", "Oak", "1×6", "2× lumber", "Zzz new stock", "Popsicle sticks", "Jumbo craft sticks", "¾″ PVC", "Cardboard", "Dowels"]);
  assert.deepEqual([...out].sort(), [...live].sort());
});

test("every named material and every named lumber species is placed in its family", () => {
  const family: Record<string, StockFamily> = { plywood: "sheet", pvc: "pipe", jumbo: "sticks", popsicle: "sticks", straws: "other", skewers: "other", dowel: "other", cardboard: "other" };
  assert.deepEqual(MATERIALS.map((m) => m.id).filter((id) => !family[id]), [], "a new material needs a family here and in stockFamily");
  for (const m of MATERIALS) assert.equal(stockFamily(stockOf({ stock: m.note })!), family[m.id], m.id);
  for (const s of NAMED_LUMBER_SPECIES) for (const note of [stockNote(s.id), stockNote(s.id, "lumber-2x4-8")]) assert.equal(stockFamily(stockOf({ stock: note })!), "lumber", note);
});

test("2×4 joins 2× lumber: one chip, the union of both old chips, no card orphaned", () => {
  assert.equal(stockOf({ stock: "from 2×4" }), "2× lumber");
  assert.equal(stockOf({ stock: "from 2×6" }), "2× lumber");
  assert.equal(stockOf({ stock: "from 2× lumber" }), "2× lumber");
  assert.equal(stockOf({ stock: "from 1×6" }), "1×6");
  assert.equal(stockOf({ stock: "from pine 2×4" }), "Pine");
  const raw = all.filter((c) => c.stock === "from 2×4" || c.stock === "from 2× lumber").map((c) => c.buildType).sort();
  assert.deepEqual(raw, ["ladder", "raised-garden-bed"]);
  assert.deepEqual(withStock(all, "2× lumber").map((c) => c.buildType).sort(), raw);
  assert.equal(withStock(all, "2×4").length, 0);
  // Every card with a stock is under exactly one chip.
  const chips = [...new Set(all.map(stockOf).filter((s): s is string => !!s))];
  assert.equal(chips.reduce((n, s) => n + withStock(all, s).length, 0), all.filter((c) => stockOf(c)).length);
});
