/** A feature the person asked for is built, or a note names it. It never vanishes. */
import test from "node:test";
import assert from "node:assert/strict";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { askedFeatures } from "./featureContract.ts";
import { isCasterPart } from "./casterParts.ts";

globalThis.fetch = (() => Promise.reject(new Error("offline"))) as typeof fetch;

const of = (q: string) => generateFromPrompt(q);

test("features are read once: wheels means casters, knobs means pulls, a near-miss is not the feature", () => {
  assert.deepEqual(askedFeatures("cutting board with feet"), ["feet"]);
  assert.deepEqual(askedFeatures("tray with handles"), ["handles"]);
  assert.deepEqual(askedFeatures("kitchen cart with casters"), ["casters"]);
  assert.deepEqual(askedFeatures("kitchen cart with wheels"), ["casters"]);
  assert.deepEqual(askedFeatures("cabinet with knobs"), ["pulls"]);
  assert.deepEqual(askedFeatures("cabinet with sliding doors"), ["sliding doors"]);
  assert.deepEqual(askedFeatures("file cabinet with drawer rails"), ["drawer rails"]);
  assert.deepEqual(askedFeatures("table for my feet"), []);
  assert.deepEqual(askedFeatures("handle with care box"), []);
  assert.deepEqual(askedFeatures("sliding shelf"), []);
  assert.deepEqual(askedFeatures("rolling pin"), []);
  assert.deepEqual(askedFeatures("glass cabinet knobs"), []);
  assert.deepEqual(askedFeatures("cutting board 2 feet wide"), []);
  assert.deepEqual(askedFeatures("stool with four feet"), []);
  assert.deepEqual(askedFeatures("end table with 1 shelf, six feet tall"), ["shelf"]);
  assert.deepEqual(askedFeatures("coffee table with four feet"), []);
  assert.deepEqual(askedFeatures("pantry with slide-out baskets"), []);
  assert.deepEqual(askedFeatures("coffee table with 0 shelves"), []);
  assert.deepEqual(askedFeatures("dresser with slides"), ["drawer rails"]);
});

test("cutting board with feet is a board on four feet, with a step", () => {
  const p = of("cutting board with feet");
  const feet = p.panels.filter((x) => /^Foot \d+$/.test(x.name));
  assert.equal(feet.length, 4);
  assert.ok(p.panels.some((x) => x.name === "Board"));
  assert.ok(buildPlan(p).instructions.some((s) => /feet/i.test(s.title)));
  assert.equal(p.notes.some((n) => /built without them/i.test(n) && /feet/i.test(n)), false);
});

test("tray with handles has two handle parts and a step", () => {
  const p = of("tray with handles");
  assert.equal(p.panels.filter((x) => /^Handle \d+$/.test(x.name)).length, 2);
  const pl = buildPlan(p);
  assert.ok(pl.instructions.some((s) => /handle/i.test(s.title)));
  assert.equal(pl.bom.some((b) => b.name === "Handles"), false);
});

test("kitchen cart with casters or wheels buys four casters", () => {
  for (const q of ["kitchen cart with casters", "kitchen cart with wheels"]) {
    const p = of(q);
    assert.equal(p.panels.filter(isCasterPart).length, 4, q);
    assert.ok(buildPlan(p).bom.some((b) => /caster/i.test(b.name)), q);
  }
});

test("file cabinet buys drawer slides", () => {
  const p = of("file cabinet");
  assert.ok(p.panels.some((x) => /drawer/i.test(x.name)));
  assert.ok(buildPlan(p).bom.some((b) => /slide/i.test(b.name)));
});

test("cabinet with sliding doors hangs in a track and is not hinged", () => {
  const p = of("cabinet with sliding doors");
  const pl = buildPlan(p);
  assert.ok(p.panels.some((x) => x.name === "Sliding track"));
  assert.ok(p.panels.some((x) => x.name === "Sliding door"));
  assert.equal(pl.bom.some((b) => /concealed cabinet hinges/i.test(b.name)), false);
  assert.ok(pl.bom.some((b) => /track/i.test(b.name)));
  assert.ok(pl.instructions.some((s) => /sliding track/i.test(s.title)));
});

test("a storage unit and a cabinet keep their shelves and doors", () => {
  const storage = of("storage unit");
  assert.ok(storage.panels.some((x) => x.type === "shelf"));
  assert.equal(buildPlan(storage).totals.estCostUsd, 83.35);
  const cab = of("cabinet");
  assert.ok(cab.panels.some((x) => x.type === "shelf"));
  assert.ok(cab.panels.some((x) => x.type === "door"));
});

test("a near-miss is not feet or a handle", () => {
  const table = of("table for my feet");
  assert.equal(table.panels.some((x) => /^Foot \d+$/.test(x.name)), false);
  assert.match(table.name, /table/i);
  assert.equal(buildPlan(table).totals.estCostUsd, 68.88);
  const box = of("handle with care box");
  assert.equal(box.panels.some((x) => /^Handle \d+$/.test(x.name)), false);
});

test("a feature the piece cannot take is named, not dropped", () => {
  const p = of("cutting board with a shelf");
  assert.equal(p.panels.some((x) => x.type === "shelf"), false);
  assert.ok(p.notes.some((n) => /you asked for a shelf/i.test(n) && /without one/i.test(n)));
});
