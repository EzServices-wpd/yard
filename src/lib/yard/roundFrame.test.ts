/**
 * Round and circular frames are one class: a ring of the stated diameter, with parts.
 * A round table and a square mirror are not that class.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { isRoundFrame } from "./roundFrame.ts";
import type { YardProject } from "./types.ts";

const near = (a: number, b: number, q: string) => assert.ok(Math.abs(a - b) < 0.25, `${q}: ${a} vs ${b}`);

/** Outer span of the rim segments, the larger plan axis. */
function outerDiameter(p: YardProject): number {
  const rims = p.panels.filter((x) => /^Rim \d+$/.test(x.name));
  const span = (axis: "x" | "z", size: "width" | "depth") =>
    Math.max(...rims.map((q) => q.position[axis] + q.size[size])) - Math.min(...rims.map((q) => q.position[axis]));
  return Math.max(span("x", "width"), span("z", "depth"));
}

describe("a round or circular frame is a ring of the stated diameter", () => {
  it("round mirror 24 across builds a 24 inch ring", () => {
    const p = generateFromPrompt("round mirror 24 across");
    assert.ok(p.panels.length > 0, "part count");
    near(outerDiameter(p), 24, "outer diameter");
    assert.ok(p.panels.some((x) => x.type === "mirror"), "mirror glass");
    const plan = buildPlan(p);
    assert.ok(plan.cutList.length > 0, "cut list");
    assert.ok(plan.totals.estCostUsd > 0, "buy list");
    assert.ok(p.overall.height < 24, "across is not stretched up the height");
  });

  it("a synonym is the same ring: circular mirror frame 30 inch diameter", () => {
    const p = generateFromPrompt("circular mirror frame 30 inch diameter");
    assert.ok(p.panels.length > 0, "part count");
    near(outerDiameter(p), 30, "outer diameter");
    const plan = buildPlan(p);
    assert.ok(plan.cutList.some((c) => /rim/i.test(c.name)), "segmented rim on the cut list");
    assert.ok(plan.bom.some((b) => /mirror/i.test(b.name)), "mirror on the buy list");
  });

  it("picture and wall frames are the same class", () => {
    for (const q of ["circular picture frame", "round wall frame", "round mirror frame"]) {
      const p = generateFromPrompt(q);
      assert.ok(isRoundFrame(q), q);
      assert.ok(p.panels.length > 0, q);
      near(outerDiameter(p), 24, q);
    }
    const picture = buildPlan(generateFromPrompt("circular picture frame"));
    assert.ok(picture.bom.some((b) => /acrylic/i.test(b.name)), "picture frame glazing");
  });

  it("a near-miss stays what it is: round table, square mirror", () => {
    assert.equal(isRoundFrame("round table 24 across"), false);
    assert.equal(isRoundFrame("square mirror 24 across"), false);
    const table = generateFromPrompt("round table 24 across");
    assert.equal(table.panels.some((x) => /^Rim \d+$/.test(x.name)), false);
    assert.match(table.name, /table/i);
    near(table.overall.height, 30, "table height");
    const square = generateFromPrompt("square mirror 24 across");
    assert.equal(square.panels.some((x) => /^Rim \d+$/.test(x.name)), false);
    assert.doesNotMatch(square.name, /frame/i);
  });
});
