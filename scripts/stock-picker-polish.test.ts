/** YS-14 12b: the Stock picker leads with the build's own stock family, Escape closes it, and each stock shows one price (the one Buy uses). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CatalogPanel } from "../src/components/workspace/catalog-panel";
import { CATALOG_CATEGORIES } from "../src/lib/yard/catalog";
import { useYard } from "../src/lib/yard/store";

const open = (stockId: string) => {
  // The server render reads the store's initial state, so the build's stock goes in there.
  useYard.getInitialState().project.primaryMaterialId = stockId;
  return renderToStaticMarkup(createElement(CatalogPanel, { onClose: () => {} }));
};
const groups = (html: string) => [...html.matchAll(/data-yard-stock-group="([^"]+)"/g)].map((m) => m[1]);
const rows = (html: string) => html.split("<li").slice(1);

test("a plywood build opens the picker on Sheet goods; every other group follows once, in its old order", () => {
  const g = groups(open("plywood-3-4-4x8"));
  assert.equal(g[0], "sheet_goods");
  const rest = g.slice(1);
  assert.deepEqual(rest, CATALOG_CATEGORIES.map((c) => c.id).filter((id) => rest.includes(id) && id !== "sheet_goods"));
  assert.equal(new Set(g).size, g.length);
});

test("a lumber build leads with Lumber; a popsicle build leads with Craft sticks (the old first group)", () => {
  assert.equal(groups(open("lumber-2x4-8"))[0], "lumber");
  assert.equal(groups(open("popsicle-standard"))[0], "craft_wood");
});

test("no own stock (wire-frame, nothing named) keeps today's order", () => {
  const g = groups(open("wire-frame"));
  assert.deepEqual(g, CATALOG_CATEGORIES.map((c) => c.id).filter((id) => g.includes(id)));
});

test("one price per stock: a 1x6 shows the price Buy uses ($14.68) once; every row has at most one price", () => {
  const html = open("plywood-3-4-4x8");
  const row = rows(html).find((r) => r.includes("1×6 Board"))!;
  assert.equal((row.match(/\$\d/g) ?? []).length, 1);
  assert.match(row, /\$14\.68/);
  for (const r of rows(html)) assert.ok((r.match(/\$\d/g) ?? []).length <= 1);
});

test("Escape closes the panel and gives the focus back to the control that opened it", () => {
  const src = readFileSync(new URL("../src/components/workspace/catalog-panel.tsx", import.meta.url), "utf8");
  assert.match(src, /e\.key !== "Escape" \|\| e\.defaultPrevented/);
  assert.match(src, /onClose\(\)/);
  assert.match(src, /opener\.current\.focus\(\)/);
  const shell = readFileSync(new URL("../src/components/workspace/shell.tsx", import.meta.url), "utf8");
  assert.match(shell, /<CatalogPanel onClose=\{closeSide\} \/>/);
});
