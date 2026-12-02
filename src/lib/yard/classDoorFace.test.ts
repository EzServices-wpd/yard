/** Door face: sliding doors get a track, glass doors get a catalog lite. A sliding drawer or a glass top does not. */
import test from "node:test";
import assert from "node:assert/strict";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { doorFaceAsk } from "./hingedLeaf.ts";

const solidSlab = (q: string) =>
  generateFromPrompt(q).panels.filter((p) => p.type === "door" && !p.leaf && /plywood|lumber/.test(p.materialId ?? ""));

test("sliding and glass doors are a track or a catalog lite, never a solid wood slab", () => {
  const sliding = generateFromPrompt("cabinet with sliding doors");
  assert.ok(sliding.panels.some((p) => p.name === "Sliding track"));
  assert.equal(solidSlab("cabinet with sliding doors").length, 0);
  assert.equal(buildPlan(sliding).bom.some((b) => /concealed cabinet hinges/i.test(b.name)), false);

  const bypass = generateFromPrompt("cabinet with bypass doors");
  assert.ok(bypass.panels.some((p) => p.name === "Sliding track"));
  assert.equal(solidSlab("cabinet with bypass doors").length, 0);

  for (const q of ["glass-front cabinet", "bookcase with glass doors", "display cabinet glass doors"]) {
    const p = generateFromPrompt(q);
    assert.ok(p.panels.some((x) => x.type === "glass_panel" && (x.materialId === "frame-glass" || x.materialId === "acrylic-sheet")), q);
    assert.equal(solidSlab(q).length, 0, q);
    assert.ok(buildPlan(p).bom.some((b) => b.catalogId === "frame-glass" || b.catalogId === "acrylic-sheet"), q);
  }

  const both = generateFromPrompt("media console with sliding glass doors");
  assert.ok(both.panels.some((p) => p.name === "Sliding track"));
  assert.ok(both.panels.some((p) => p.type === "glass_panel"));
  assert.equal(solidSlab("media console with sliding glass doors").length, 0);
});

test("a sliding drawer and a glass top are not door faces", () => {
  assert.deepEqual(doorFaceAsk("sliding drawer cabinet"), { sliding: false, glass: false });
  assert.deepEqual(doorFaceAsk("glass top table"), { sliding: false, glass: false });
  assert.equal(doorFaceAsk("cabinet with bypass doors").sliding, true);
  assert.equal(doorFaceAsk("glass-front cabinet").glass, true);
  const drawer = generateFromPrompt("sliding drawer cabinet");
  const table = generateFromPrompt("glass top table");
  assert.equal(drawer.panels.some((p) => p.name === "Sliding track" || p.type === "glass_panel"), false);
  assert.equal(table.panels.some((p) => p.name === "Sliding track" || p.type === "glass_panel"), false);
  assert.equal(buildPlan(drawer).totals.estCostUsd, 192.2);
  assert.equal(buildPlan(table).totals.estCostUsd, 68.88);
  const frame = buildPlan(generateFromPrompt("picture frame from 1x2 for an 8x10 photo with glass"));
  const glaze = frame.bom.find((b) => /glass|acrylic/i.test(b.name));
  assert.match(glaze?.notes ?? "", /8"? × 10"/);

  const frames: [string, number][] = [
    ["picture frame from 1x2 for an 8x10 photo with glass", 45.42],
    ["picture frame from 1x2 for an 8x10 photo", 48.42],
    ["picture frame from 1x2 for an 8 by 10 photo", 48.42],
    ["picture frame from plywood for a 5x7 photo", 69.94],
  ];
  for (const [q, usd] of frames) {
    const plan = buildPlan(generateFromPrompt(q));
    const lines = plan.bom.filter((b) => /glass|acrylic/i.test(b.name));
    assert.equal(lines.length, 1, q);
    assert.equal(plan.totals.estCostUsd, usd, q);
  }
  const misses: [string, number][] = [
    ["glass cabinet knobs", 152.74],
    ["sliding shelf", 83.35],
  ];
  for (const [q, usd] of misses) {
    assert.deepEqual(doorFaceAsk(q), { sliding: false, glass: false }, q);
    const p = generateFromPrompt(q);
    assert.equal(p.panels.some((x) => x.name === "Sliding track" || x.name === "Door glass"), false, q);
    assert.equal(buildPlan(p).totals.estCostUsd, usd, q);
  }
});
