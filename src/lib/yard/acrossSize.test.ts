/**
 * 'across' in the shared size reader.
 * A length only when a unit (or a shop fraction) is present. On a round, wheel, disc,
 * circular or tabletop-round build that length is the diameter. A unitless number
 * before 'across' on a count noun is a count. 'across the 30 inch wall' is not a size.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { countGrid } from "./countGrid.ts";

const usd = (q: string) => {
  const p = generateFromPrompt(q);
  const price = p.refused ? 0 : Math.round(buildPlan(p).totals.estCostUsd * 100) / 100;
  return { p, price };
};

const near = (a: number, b: number, q: string) => assert.ok(Math.abs(a - b) < 0.25, `${q}: ${a} vs ${b}`);

describe("across is a length only with a unit, and a diameter on a round build", () => {
  it("ferris wheel 24 inches across is a 24 inch wheel, not 24 on one box axis", () => {
    const { p } = usd("ferris wheel 24 inches across");
    const rim = p.panels.find((x) => x.name === "Front rim")!;
    near(rim.size.width, 24, "rim width");
    near(rim.size.height, 24, "rim height");
    assert.ok(Math.abs(p.overall.height - 24) > 0.5 || Math.abs(p.overall.width - 24) > 0.5);
    const synonym = usd("ferris wheel 24 diameter");
    const rim2 = synonym.p.panels.find((x) => x.name === "Front rim")!;
    near(rim2.size.width, rim.size.width, "diameter synonym");
    near(rim2.size.height, rim.size.height, "diameter synonym height");
  });

  it("round table 36 inches across is a 36 inch diameter, same as 36 diameter", () => {
    const a = usd("round table 36 inches across");
    const b = usd("round table 36 diameter");
    near(a.p.overall.width, 36, "table width");
    near(a.p.overall.depth, 36, "table depth");
    near(a.p.overall.height, 30, "table height");
    near(b.p.overall.width, a.p.overall.width, "synonym width");
    near(b.p.overall.depth, a.p.overall.depth, "synonym depth");
    assert.equal(a.p.fitted?.unit?.shape, "round");
  });

  it("lazy susan 18\" across and clock 12 in across are diameters", () => {
    const susan = usd('lazy susan 18" across');
    near(susan.p.overall.width, 18, "susan width");
    near(susan.p.overall.depth, 18, "susan depth");
    const clock = usd("clock 12 in across");
    near(clock.p.overall.width, 12, "clock width");
    near(clock.p.overall.depth, 12, "clock depth");
  });

  it("a 2 ft across planter is 24 inches wide, the same as 24 wide", () => {
    const across = usd("a 2 ft across planter");
    const wide = usd("planter 24 wide");
    near(across.p.overall.width, 24, "planter across");
    near(across.p.overall.width, wide.p.overall.width, "wide synonym");
    assert.equal(across.p.overall.height, wide.p.overall.height);
    assert.notEqual(across.p.overall.height, 24);
  });

  it("octagon planter 2 ft across is 24 inches across the flats", () => {
    const { p } = usd("octagon planter 2 ft across");
    near(p.overall.width, 24, "octagon");
  });
});

describe("a unitless number before across on a count noun is a count", () => {
  it("cubby shelf 3 across 4 high is 3 columns by 4 rows, not 3 inches", () => {
    const g = countGrid("cubby shelf 3 across 4 high");
    assert.equal(g?.cols, 3);
    assert.equal(g?.rows, 4);
    const { p } = usd("cubby shelf 3 across 4 high");
    assert.notEqual(p.overall.width, 3);
    assert.notEqual(p.overall.height, 4);
    assert.equal(p.overall.width, 39);
    assert.equal(p.overall.height, 51.75);
    assert.match(p.notes?.[0] ?? "", /12 bays/);
    assert.equal(p.panels.filter((x) => /divider/i.test(x.name)).length, 2);
    assert.equal(p.panels.filter((x) => /shelf/i.test(x.name)).length, 3);
  });

  it("wine rack 5 across 3 high is 5 columns by 3 rows, not 3 inches tall", () => {
    const g = countGrid("wine rack 5 across 3 high");
    assert.equal(g?.cols, 5);
    assert.equal(g?.rows, 3);
    const { p } = usd("wine rack 5 across 3 high");
    assert.notEqual(p.overall.height, 3);
    assert.notEqual(p.overall.width, 5);
    const dividers = p.panels.filter((x) => /bottle divider/i.test(x.name));
    const rails = p.panels.filter((x) => /bottle rail/i.test(x.name));
    assert.equal(dividers.length, 4);
    assert.equal(rails.length, 3);
    assert.match(p.notes?.[0] ?? "", /15 bottles|5/);
  });
});

describe("across the wall is not a diameter or a count", () => {
  it("shelf to go across the 30 inch wall stays a 30 inch shelf", () => {
    const { p } = usd("shelf to go across the 30 inch wall");
    near(p.overall.width, 30, "wall shelf");
    assert.ok(p.overall.height < 12, "not a 30 inch tall or round shelf");
    assert.notEqual(p.overall.depth, 30);
    assert.equal(countGrid("shelf to go across the 30 inch wall"), null);
    assert.equal(p.fitted?.unit?.shape, undefined);
  });
});
