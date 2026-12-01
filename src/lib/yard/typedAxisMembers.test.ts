/**
 * A typed axis (wide / deep / tall / long) is the outside the members are built to.
 * A synonym of the same axis is the same size. A count or a mattress pair is not an axis.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { headerTitle } from "./pdf.ts";
import { buildPlan } from "./report.ts";
import { drawnExtent } from "./pdfDraw.ts";

const drawn = (q: string) => {
  const p = generateFromPrompt(q);
  const e = drawnExtent(p)!;
  return {
    p,
    w: e.max.x - e.min.x,
    d: e.max.z - e.min.z,
    h: e.max.y - Math.min(0, e.min.y),
    header: headerTitle(p, { features: false }),
    steps: buildPlan(p).instructions,
    notes: (p.notes ?? []).join("\n"),
  };
};

const near = (a: number, b: number, q: string) => assert.ok(Math.abs(a - b) < 0.2, `${q}: ${a} vs ${b}`);

describe("typed axes size the members", () => {
  it("a small swing set's splay stays inside the typed width and meets the beam", () => {
    const s = drawn("swing set 12 wide 12 tall 8 deep");
    near(s.w, 12, "swing width");
    near(s.d, 8, "swing depth");
    near(s.h, 12, "swing height");
    const legs = s.p.panels.filter((p) => /A-frame 1 leg/.test(p.name));
    const beam = s.p.panels.find((p) => p.name === "Top beam outer")!;
    assert.equal(legs.length, 2);
    assert.ok(legs[0].position.x !== legs[1].position.x, "the two legs are not one slab");
    for (const leg of legs) {
      const top = leg.position.y + leg.size.height;
      assert.ok(Math.abs(top - beam.position.y) < 0.2, `leg top ${top} meets beam ${beam.position.y}`);
    }
    assert.match(s.steps[0].description, /Unit 12" wide × 8" deep × 12" high/);
  });

  it("a stepped-down swing beam is never spliced", () => {
    const s = drawn("a-frame swing 18 tall");
    assert.equal(s.steps.filter((x) => /splice/i.test(x.title)).length, 0);
    assert.ok(!(s.p.notes ?? []).some((n) => /doubled 2×8/.test(n)), "a 10 ft beam stays on a 10 ft board");
  });

  it("a synonym phrasing is the same swing", () => {
    const a = drawn("swing set 12 wide 12 tall 8 deep");
    const b = drawn("a-frame swing 12 inches wide 12 inches tall 8 inches deep");
    near(a.w, b.w, "synonym width");
    near(a.d, b.d, "synonym depth");
    near(a.h, b.h, "synonym height");
  });

  it("a count is not a width", () => {
    const plain = drawn("swing set");
    const counted = drawn("swing set with 2 swings");
    near(counted.w, plain.w, "count width");
    near(counted.d, plain.d, "count depth");
    near(counted.h, plain.h, "count height");
    assert.equal(counted.steps.length, plain.steps.length);
  });

  it("a porch swing's typed depth is the stand, including a plan pair", () => {
    const pair = drawn("porch swing 60x24");
    near(pair.w, 60, "pair width");
    near(pair.d, 24, "pair depth");
    assert.doesNotMatch(pair.notes, /typed size wins/i);
    const deep = drawn("porch swing 20 deep");
    near(deep.d, 20, "20 deep");
    assert.doesNotMatch(deep.notes, /typed size wins/i);
    const words = drawn("porch swing 60 wide 24 deep");
    near(words.d, 24, "words depth");
    near(words.w, 60, "words width");
  });

  it("a popsicle ferris wheel's typed width is the wheel", () => {
    const s = drawn("popsicle ferris wheel 12 wide");
    near(s.w, 12, "ferris width");
    const synonym = drawn("ferris wheel 12 inches wide");
    near(synonym.w, 12, "ferris synonym");
    const plain = drawn("ferris wheel");
    assert.equal(plain.header, 'Ferris wheel · 18" W × 8" D × 18 3/4" H (size assumed)');
    assert.equal(plain.steps.length, 15);
    assert.equal(plain.steps.filter((x) => x.title === "Set the Axle").length, 0);
  });

  it("a gondola count is not a width", () => {
    const plain = drawn("ferris wheel");
    const counted = drawn("ferris wheel 8 gondolas");
    near(counted.w, plain.w, "gondola width");
    near(counted.h, plain.h, "gondola height");
    assert.equal(counted.steps.length, plain.steps.length);
  });

  it("a typed bed length equal to the named mattress is the mattress, and a mattress pair is not", () => {
    const typed = drawn("twin platform bed 75 long");
    near(typed.w, 82, "mattress long frames around it");
    assert.match(typed.notes, /Fits a 75" twin mattress, 82" outside/);
    const queen = drawn("queen platform bed 60 wide");
    near(queen.d, 67, "mattress wide frames around it");
    const pair = drawn("platform bed twin 39 by 75");
    assert.equal(pair.header, 'Platform bed 82" long x 39" wide x 14" tall · 82" W × 39" D × 14" H (H assumed)');
    const tall = drawn("platform bed 75 tall");
    near(tall.h, 75, "guard height");
    const guards = tall.p.panels.filter((p) => /guard/i.test(p.name));
    assert.ok(guards.length > 0);
    for (const g of guards) assert.ok(g.position.y + g.size.height <= 75.05, g.name);
  });
});
