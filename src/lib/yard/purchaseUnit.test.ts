/**
 * Buy quantity follows the purchase unit (row 808).
 * A pack offer buys ceil(pieces / packQty) packs. A line that already counts packs is not divided again.
 * A continuous hinge buys ceil(span / stock length) per hinged edge. The only catalog piano hinge is 48".
 */
import assert from "node:assert/strict";
import { it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { catalogLengthIn, decorateBom, offersFor, packsForPieces, purchasePackQty } from "./listings.ts";
import { continuousHingeQty } from "./hingedLeaf.ts";

const r2 = (n: number) => Math.round(n * 100) / 100;

it("a named pack is the purchase unit, including knobs and handles", () => {
  assert.equal(purchasePackQty({ packQty: 1, title: "Cabinet bar pulls, 5 pack" }), 5);
  assert.equal(purchasePackQty({ packQty: 1, title: "Cabinet knobs, 4-pack" }), 4);
  assert.equal(purchasePackQty({ packQty: 1, title: "Door handles, pack of 5" }), 5);
  assert.equal(packsForPieces(6, 4), 2);
  assert.equal(packsForPieces(5, 5), 1);
  assert.equal(packsForPieces(6, 5), 2);
  // A row that already records its pack keeps it.
  assert.equal(purchasePackQty({ packQty: 50, title: '3/16" shelf pins, 50 pack' }), 50);
  assert.equal(purchasePackQty({ packQty: 8, title: "PVC cross, 8 pack" }), 8);
});

it("a title with no pack word is one purchase, and a pack item's offers share that pack", () => {
  assert.equal(purchasePackQty({ packQty: 1, title: "Cabinet pull" }), 1);
  assert.equal(packsForPieces(1, 1), 1);
  assert.equal(packsForPieces(3, 1), 3);
  // A lid stay is sold each. Three stays are three purchases.
  const stay = offersFor("lid-stay", 3);
  assert.ok(stay.length);
  for (const o of stay) {
    assert.equal(o.packQty, 1);
    assert.equal(o.packsNeeded, 3);
    assert.equal(r2(o.lineTotal), r2(3 * o.packPrice));
  }
  // Both bar-pull offers are the 5-pack. The store that omits the word pack is not priced per piece.
  const pulls = offersFor("cabinet-bar-pulls", 3);
  assert.ok(pulls.length >= 2);
  for (const o of pulls) {
    assert.equal(o.packQty, 5);
    assert.equal(o.packsNeeded, 1);
    assert.equal(r2(o.lineTotal), r2(o.packPrice));
  }
});

it("the 5-pack pull buys ceil(pulls / 5) packs", () => {
  const pack = (n: number) => offersFor("cabinet-bar-pulls", n).find((o) => /5 pack/i.test(o.title))!;
  assert.equal(pack(1).packQty, 5);
  assert.equal(pack(1).packsNeeded, 1);
  assert.equal(r2(pack(1).lineTotal), 12.98);
  assert.equal(pack(2).packsNeeded, 1);
  assert.equal(pack(5).packsNeeded, 1);
  assert.equal(pack(6).packsNeeded, 2);
  assert.equal(r2(pack(6).lineTotal), 25.96);
  assert.equal(pack(8).packsNeeded, 2);
});

it("shelf pins: 2 packs price as 2, and 1 pack stays 1", () => {
  const line = (packs: number) =>
    decorateBom([{
      name: '3/16" shelf pins',
      quantity: packs,
      unit: packs === 1 ? "pack" : "packs",
      catalogId: "shelf-pins",
      searchQuery: '3/16" shelf pins',
      estimatedCost: 6.49 * packs,
    }])[0];
  const one = line(1);
  const two = line(2);
  assert.equal(one.quantity, 1);
  assert.equal(r2(one.estimatedCost ?? 0), 6.49);
  assert.equal(one.offers?.find((o) => o.best)?.packsNeeded, 1);
  assert.equal(two.quantity, 2);
  assert.equal(r2(two.estimatedCost ?? 0), 12.98);
  assert.equal(two.offers?.find((o) => o.best)?.packsNeeded, 2);
  assert.equal(two.offers?.find((o) => o.best)?.packQty, 50);
});

it("a 30 inch lid buys 1 hinge and a 72 inch lid buys 2", () => {
  assert.equal(catalogLengthIn("piano-hinge"), 48);
  assert.equal(continuousHingeQty(30), 1);
  assert.equal(continuousHingeQty(48), 1);
  assert.equal(continuousHingeQty(72), 2);
  const hinge = (q: string) => buildPlan(generateFromPrompt(q)).bom.find((b) => /piano hinge/i.test(b.name))!;
  const narrow = hinge("toy chest 30 wide");
  const wide = hinge("toy chest 72 wide");
  assert.equal(narrow.quantity, 1);
  assert.equal(r2(narrow.estimatedCost ?? 0), 14.98);
  assert.equal(wide.quantity, 2);
  assert.equal(r2(wide.estimatedCost ?? 0), 29.96);
});

it("linen buys one 5-pack for two doors; a wide chest buys two hinges; parts and steps stay", () => {
  const linen = buildPlan(generateFromPrompt("linen closet 31.5 wide 78 tall 16 deep"));
  const pulls = linen.bom.find((b) => /bar pull/i.test(b.name))!;
  assert.equal(pulls.quantity, 2);
  assert.equal(r2(pulls.estimatedCost ?? 0), 12.98);
  assert.equal(pulls.offers?.find((o) => o.best)?.packsNeeded, 1);
  assert.equal(linen.totals.pieces, 11);
  assert.equal(linen.bom.length, 8);
  assert.equal(linen.instructions.length, 9);
  assert.equal(linen.totals.estCostUsd, 180.7);
  const chest = buildPlan(generateFromPrompt("toy chest 72 wide"));
  const hinge = chest.bom.find((b) => /piano hinge/i.test(b.name))!;
  assert.equal(hinge.quantity, 2);
  assert.equal(r2(hinge.estimatedCost ?? 0), 29.96);
});
