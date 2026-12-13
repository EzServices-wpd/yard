/**
 * A bare triple on short standing storage stands up. "wardrobe 36x24x48" is a 48" tall wardrobe, not a 24" tall
 * box lying on its back with a 48" depth. Only the tallest number, when it is counter height or more and a foot over
 * the next, lifts out of the depth / height slot. Expected sizes come from the same build typed with axis words, not
 * from the triple reader. Tables, desks, benches, beds, dressers, nightstands and chests never take this read.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { generateFromPrompt } from "./promptMain";
import { buildPlan } from "./report";
import { checkBuild } from "./invariants";

const wdh = (q: string) => {
  const o = generateFromPrompt(q).overall;
  return [o.width, o.depth, o.height];
};

test("short standing storage typed as a bare triple stands upright, like the same size typed with axis words", () => {
  for (const [noun, w, d, h] of [
    ["wardrobe", 36, 24, 48],
    ["wardrobe", 40, 24, 54],
    ["closet", 36, 18, 48],
    ["closet", 36, 24, 54],
    ["pantry", 36, 24, 54],
    ["pantry", 30, 16, 60],
    ["linen cabinet", 36, 18, 48],
    ["pantry cabinet", 24, 16, 60],
    ["storage cabinet", 30, 16, 48],
  ] as const) {
    const q = `${noun} ${w}x${d}x${h}`;
    const p = generateFromPrompt(q);
    assert.deepEqual([p.overall.width, p.overall.depth, p.overall.height], [w, d, h], q);
    assert.deepEqual(wdh(q), wdh(`${noun} ${w} wide ${d} deep ${h} tall`), q);
    assert.ok(!p.refused, `${q}: ${p.refused}`);
    // I11 "closet wording" on a wardrobe rod is #660's class, not an axis read.
    const v = checkBuild(p, q, buildPlan(p)).filter((x) => !/closet wording/.test(x.msg));
    assert.deepEqual(v, [], q);
  }
  // Standing up, a 16" deep wardrobe gets the same honest refusal as the labeled size, instead of a 60" deep box.
  const p = generateFromPrompt("wardrobe 30x16x60");
  assert.deepEqual([p.overall.width, p.overall.depth, p.overall.height], [30, 16, 60]);
  assert.equal(p.refused, generateFromPrompt("wardrobe 30 wide 16 deep 60 tall").refused);
  assert.match(String(p.refused), /at least 22" deep/);
});

test("triples that already read right do not move: tall, typed-as-opening, first-number-tallest, and the linen closet", () => {
  assert.deepEqual(wdh("wardrobe 36x24x72"), [36, 24, 72]);
  assert.deepEqual(wdh("wardrobe 36x48x24"), [36, 24, 48]);
  assert.deepEqual(wdh("cabinet 48x18x36"), [48, 18, 36]);
  assert.deepEqual(wdh("hutch 36x18x60"), [36, 18, 60]);
  assert.deepEqual(wdh("bookcase 36x18x48"), [36, 18, 48]);
  const p = generateFromPrompt("linen closet 31.5x16x78");
  assert.deepEqual([p.overall.width, p.overall.depth, p.overall.height], [31.5, 16, 78]);
  assert.equal(buildPlan(p).totals.estCostUsd, 180.7);
  assert.equal(p.panels.length, 11);
});

test("horizontal furniture triples keep width x depth x height", () => {
  for (const [q, want] of [
    ["coffee table 48x24x18", [48, 24, 18]],
    ["dining table 72x36x30", [72, 36, 30]],
    ["desk 60x30x29", [60, 30, 29]],
    ["workbench 60x24x34", [60, 24, 34]],
    ["bench 48x16x18", [48, 16, 18]],
    ["dresser 36x18x48", [36, 18, 48]],
    ["nightstand 20x16x24", [20, 16, 24]],
    ["chest 36x18x24", [36, 18, 24]],
    ["toy chest 36x18x20", [36, 18, 20]],
    ["planter box 36x12x12", [36, 12, 12]],
  ] as const) {
    assert.deepEqual(wdh(q), want, q);
  }
});

test("a typed slot legend binds the triple to its axes, never the standing guess", () => {
  for (const [q, want] of [
    ["cabinet 24x36x18 (W x D x H)", [24, 36, 18]],
    ["storage cabinet 30x48x18 WxDxH", [30, 48, 18]],
    ["hutch 24x36x18 w x d x h", [24, 36, 18]],
    ["cabinet 24x36x18 (W x H x D)", [24, 18, 36]],
    ["wardrobe 36x24x48 (W x H x D)", [36, 48, 24]],
    ["pantry 36x24x48 WxHxD", [36, 48, 24]],
    ["cabinet 24 x 36 x 18 (LxWxH)", [24, 36, 18]],
    ["closet 36 x 24 x 48 (width x depth x height)", [36, 24, 48]],
  ] as const) {
    assert.deepEqual(wdh(q), want, q);
  }
});
