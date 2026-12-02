/**
 * Hardware pack rounding (row 814). Every hardware id has one pack count and one price basis.
 * Buy quantity is ceil(pieces / pack count), priced on that basis.
 * An exact multiple, one piece over, a synonym name, and a near-miss sold per piece.
 */
import assert from "node:assert/strict";
import { it } from "node:test";
import { HARDWARE_SALE, hardwareSale } from "./catalog.ts";
import { decorateBom, LISTINGS, listedHardwarePack, offersFor, purchasePackQty } from "./listings.ts";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { hardwareCatalogIdFromHay } from "./voiceHonesty.ts";

const r2 = (n: number) => Math.round(n * 100) / 100;

it("the catalog sale is the pack the listings already name, and nothing else", () => {
  const ids = [...new Set(LISTINGS.map((o) => o.catalogId))];
  for (const id of ids) {
    const n = listedHardwarePack(id);
    const sale = HARDWARE_SALE[id];
    if (n == null) {
      assert.equal(sale, undefined, id);
      continue;
    }
    const already = LISTINGS.filter((o) => o.catalogId === id).every((o) => purchasePackQty(o) === n);
    if (already) assert.equal(sale, undefined, id);
    else {
      assert.equal(sale?.piecesPerPack, n, id);
      assert.equal(sale?.basis, "pack", id);
    }
  }
  for (const [id, sale] of Object.entries(HARDWARE_SALE)) {
    assert.equal(sale.basis, "pack");
    assert.equal(listedHardwarePack(id), sale.piecesPerPack, id);
  }
});

it("cup pulls: an exact 5 is one pack, one over is two, and both offers use that pack", () => {
  const line = (n: number) => offersFor("cup-pulls", n);
  const five = line(5);
  const six = line(6);
  assert.ok(five.length >= 2 && six.length >= 2);
  for (const o of five) {
    assert.equal(o.packQty, 5);
    assert.equal(o.packsNeeded, 1);
    assert.equal(r2(o.unitPrice), r2(o.packPrice / 5));
    assert.equal(r2(o.lineTotal), r2(o.packPrice));
  }
  for (const o of six) {
    assert.equal(o.packQty, 5);
    assert.equal(o.packsNeeded, 2);
    assert.equal(r2(o.lineTotal), r2(2 * o.packPrice));
  }
  // One basis: the two stores agree on the count and the packs to buy.
  assert.equal(five[0].packQty, five[1].packQty);
  assert.equal(six[0].packsNeeded, six[1].packsNeeded);
  assert.equal(r2(five.find((o) => o.best)!.lineTotal), 12.98);
  assert.equal(r2(six.find((o) => o.best)!.lineTotal), 25.96);
});

it("a synonym name buys the same pack, and a near-miss name stays one each", () => {
  assert.equal(hardwareCatalogIdFromHay("cup pull"), "cup-pulls");
  assert.equal(hardwareCatalogIdFromHay("drawer cup pulls"), "cup-pulls");
  assert.equal(hardwareCatalogIdFromHay("cup hinge"), "cabinet-hinges");
  const synonym = decorateBom([{ name: "Cup pull", quantity: 6, unit: "pulls", searchQuery: "cup pull" }])[0];
  assert.equal(synonym.catalogId, "cup-pulls");
  assert.equal(r2(synonym.estimatedCost ?? 0), 25.96);
  const best = synonym.offers?.find((o) => o.best);
  assert.equal(best?.packQty, 5);
  assert.equal(best?.packsNeeded, 2);
  // "Cup hinge" shares the word cup and is a different item, sold one purchase per pair.
  const hinge = decorateBom([{ name: "Cup hinge", quantity: 3, unit: "each", searchQuery: "cup hinge" }])[0];
  assert.equal(hinge.catalogId, "cabinet-hinges");
  assert.equal(hardwareSale("cabinet-hinges").basis, "each");
  assert.equal(hardwareSale("cabinet-hinges").piecesPerPack, 1);
  for (const o of hinge.offers ?? []) {
    assert.equal(o.packQty, 1);
    assert.equal(o.packsNeeded, 3);
    assert.equal(r2(o.lineTotal), r2(3 * o.packPrice));
  }
});

it("a 6-drawer dresser buys two cup-pull packs, not one pack per drawer", () => {
  const plan = buildPlan(generateFromPrompt("walnut dresser 6 drawers 60 wide"));
  const cups = plan.bom.find((b) => /cup pulls/i.test(b.name))!;
  assert.equal(cups.quantity, 6);
  assert.equal(cups.unit, "pulls");
  const offers = cups.offers ?? [];
  assert.ok(offers.length >= 2);
  for (const o of offers) {
    assert.equal(o.packQty, 5);
    assert.equal(o.packsNeeded, 2);
  }
  assert.equal(r2(cups.estimatedCost ?? 0), 25.96);
});
