// Buy list: a row whose four stores carry one identical estimate shows one "Typical price" plus store search links;
// rows where the stores differ keep per-store rows. Prices, totals and link targets are untouched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BuyList } from "../src/components/workspace/buy-list";
import { typicalPrice } from "../src/components/workspace/typical-price";
import { generateFromPrompt } from "../src/lib/yard/prompt";
import { buildPlan } from "../src/lib/yard/report";

const rows = (html: string) => html.split('<li class="border-b').slice(1);
const plan = buildPlan(generateFromPrompt("pine 1x4 stick bookshelf"));
const html = renderToStaticMarkup(createElement(BuyList, { plan }));

test("identical four-store estimate: one typical price, four search links, no per-store price rows", () => {
  const pine = rows(html).find((r) => /Pine 1×4/.test(r))!;
  assert.equal((pine.match(/data-yard-typical-price/g) ?? []).length, 1);
  assert.match(pine, /Typical price/);
  assert.match(pine, /24 × ~\$4\.00 · ~\$4\.00\/ea/);
  for (const s of ["amazon", "homedepot", "lowes", "walmart"]) assert.equal((pine.match(new RegExp(`data-yard-shop="${s}"`, "g")) ?? []).length, 1, s);
  assert.doesNotMatch(pine, /×1×4 Board/);
  assert.match(pine, /Pine%201x4/);
  const kit = rows(html).find((r) => /anti-tip kit/.test(r))!;
  assert.match(kit, /Typical price/);
  assert.match(kit, /\$9\.98/);
});

test("stores that differ keep per-store rows; real totals are unchanged", () => {
  const screws = rows(html).find((r) => /wood screws/.test(r))!;
  assert.doesNotMatch(screws, /Typical price/);
  assert.match(screws, /\$8\.47/);
  assert.match(screws, /\$9\.29/);
  assert.equal(plan.bom.find((b) => /Pine 1×4/.test(b.name))!.estimatedCost, 96);
});

test("typicalPrice is conservative: product links, a differing store or a missing store keep the rows", () => {
  const o = (retailer: string, href: string, price = 4) => ({ retailer, label: retailer, title: "t", href, packQty: 1, packPrice: price, unitPrice: price, packsNeeded: 2, lineTotal: price * 2, best: false, checkedAt: "" });
  const four = (over: Record<string, unknown> = {}) => [
    o("amazon", "https://www.amazon.com/s?k=x"), o("homedepot", "https://www.homedepot.com/s/x"),
    o("lowes", "https://www.lowes.com/search?searchTerm=x"), o("walmart", "https://www.walmart.com/search?q=x"),
  ].map((x, i) => (i === 3 ? { ...x, ...over } : x));
  assert.ok(typicalPrice(four()));
  assert.equal(typicalPrice(four({ packPrice: 4.01, unitPrice: 4.01, lineTotal: 8.02 })), null);
  assert.equal(typicalPrice(four({ href: "https://www.walmart.com/ip/123" })), null);
  assert.equal(typicalPrice(four().slice(0, 3)), null);
  assert.equal(typicalPrice(undefined), null);
});
