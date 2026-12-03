/** Critic: a glass door holds its glass, its Buy line is true, and no door is screwed shut. */
import test from "node:test";
import assert from "node:assert/strict";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { BUY_JOINTS } from "./stepJointScrews.ts";

const DOORS = ["cabinet with glass doors", "bookcase with glass doors", "wall cabinet with glass doors", "bathroom vanity with glass doors", "media console with sliding glass doors"];

test("the glass sits 3/8 inch into a groove in the stiles and rails", () => {
  for (const q of DOORS) {
    const p = generateFromPrompt(q);
    const glass = p.panels.filter((x) => /^(?:Door glass|Glass pane)$/.test(x.name));
    assert.ok(glass.length, q);
    for (const g of glass) {
      const frame = p.panels.filter((x) => x.leaf && g.leaf && x.leaf.id === g.leaf.id && x !== g);
      const lo = Math.max(...frame.filter((f) => f.position.x + f.size.width <= g.position.x + g.size.width / 2).map((f) => f.position.x + f.size.width));
      assert.ok(lo - g.position.x >= 0.374, `${q}: glass edge ${lo - g.position.x}" in the stile`);
    }
  }
});

test("no step or Buy line says the stock glass comes cut from a glass shop", () => {
  for (const q of DOORS) {
    const plan = buildPlan(generateFromPrompt(q));
    const text = JSON.stringify([plan.bom, plan.instructions]);
    assert.doesNotMatch(text, /glass shop/i, q);
    assert.match(text, /groove/i, q);
    // Only the glued-up door takes hinges: no hinge line for a rail or the glass on its own.
    for (const m of text.matchAll(/Hinge centers [^(]*\((\d+)/g)) assert.ok(Number(m[1]) >= 12, `${q}: ${m[0]}`);
  }
});

test("sliding doors are never screwed to the box or a track", () => {
  for (const q of ["cabinet with sliding doors", "bookcase with bypass doors", "wardrobe with sliding doors"]) {
    const p = generateFromPrompt(q);
    buildPlan(p);
    const name = (id: string) => p.panels.find((x) => x.id === id)?.name ?? "";
    const shut = (BUY_JOINTS.get(p) ?? []).filter((j: { a: string; b: string; screws: number }) => j.screws > 0 && /sliding/i.test(name(j.a) + name(j.b)));
    assert.equal(shut.length, 0, q);
  }
});
