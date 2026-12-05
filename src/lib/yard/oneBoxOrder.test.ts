/**
 * One box, one order. An unlabeled size is width × depth × height on the name, the header,
 * the notes, and the parts. A synonym of the coffee table follows. A near-miss does not:
 * a trailing stock thickness is not a height, and a toolbox is not a table.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { headerTitle } from "./pdf.ts";
import { buildPlan } from "./report.ts";

const near = (a: number, b: number) => Math.abs(a - b) < 0.08;

function frame(q: string) {
  const p = generateFromPrompt(q);
  const legs = p.panels.filter((x) => /\bleg\b/i.test(x.name));
  const side = p.panels.find((x) => /left apron/i.test(x.name));
  const notes = (p.notes ?? []).join("\n");
  return { p, legs, side, notes, header: headerTitle(p, { features: false }) };
}

describe("one box, one order", () => {
  it("an unlabeled table triple is W × D × H on the name, the header, the notes, and the frame", () => {
    const coffee = frame("coffee table 40 x 20 x 18");
    const cocktail = frame("cocktail table 40 x 20 x 18");
    for (const got of [coffee, cocktail]) {
      assert.equal((got.p.name.match(/×/g) ?? []).length, 2, got.p.name);
      assert.ok(got.p.name.endsWith('40" × 20" × 18"'), got.p.name);
      assert.match(got.header, /40" W × 20" D × 18" H/, got.header);
      assert.match(got.notes, /Top 40" × 20"\. Height 18"\./, got.notes);
      assert.doesNotMatch(got.notes, /Height 20"|Top 40" × 18"/);
      assert.ok(got.legs.length >= 4, got.p.name);
      assert.ok(got.legs.every((leg) => near(leg.size.depth, leg.size.width) && leg.size.height > 16), JSON.stringify(got.legs[0]?.size));
      assert.ok(got.side && near(got.side.size.depth, 12), JSON.stringify(got.side?.size));
    }
    assert.ok(near(coffee.p.overall.height, cocktail.p.overall.height));
    assert.ok(near(coffee.legs[0].size.height, cocktail.legs[0].size.height));
    assert.ok(near(coffee.legs[0].size.depth, cocktail.legs[0].size.depth));
    const plan = buildPlan(coffee.p);
    assert.match(plan.instructions[0].description, /Top 40" × 20"/);
    assert.match(plan.instructions[0].description, /height 18"/);
  });

  it("a trailing thickness and a toolbox are not that swap", () => {
    const thin = frame("coffee table 40 x 20 x 1.5");
    const bare = frame("coffee table 40 x 20");
    assert.equal((thin.p.name.match(/×/g) ?? []).length, 2, thin.p.name);
    assert.ok(near(thin.p.overall.height, bare.p.overall.height), JSON.stringify(thin.p.overall));
    assert.ok(thin.legs.every((leg) => near(leg.size.depth, leg.size.width) && leg.size.height > 12));
    assert.match(thin.header, /40" W × 20" D × 18" H/);
    const box = generateFromPrompt("oak toolbox 40 x 34 x 22");
    assert.ok((box.name.match(/×/g) ?? []).length <= 2, box.name);
    assert.ok(near(box.overall.width, 40) && near(box.overall.height, 34) && near(box.overall.depth, 22), JSON.stringify(box.overall));
    assert.match(headerTitle(box, { features: false }), /40" W × 22" D × 34" H/);
  });
  it("a stock-member rack names its box in the same order as its envelope", () => {
    for (const q of ["pvc rack 36x18x60", "pvc rack"]) {
      const p = generateFromPrompt(q);
      const first = buildPlan(p).instructions[0];
      const text = `${first.title} ${first.description}`;
      const boxes = [...text.matchAll(/([\d /]+)" × ([\d /]+)" × ([\d /]+)"/g)].map((m) => m.slice(1).map((x) => x.trim()).join("|"));
      assert.ok(boxes.length >= 2, text);
      assert.equal(new Set(boxes).size, 1, text);
      assert.match(headerTitle(p, { features: false }), new RegExp(`${boxes[0].split("|")[0]}" W × ${boxes[0].split("|")[1]}" D × ${boxes[0].split("|")[2]}" H`));
    }
  });
});
