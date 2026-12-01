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

  it("on whole sticks across is the width: a face that stands up is never stretched", () => {
    const susan = usd('lazy susan 18" across');
    assert.ok(susan.p.overall.width >= 17.75 && susan.p.overall.width <= 19.5, `susan width ${susan.p.overall.width}`);
    const clock = usd("wall clock 14 inches across");
    assert.ok(clock.p.overall.width >= 13.75 && clock.p.overall.width <= 15.5, `clock width ${clock.p.overall.width}`);
    assert.ok(clock.p.overall.height < 18, `wall clock height ${clock.p.overall.height}`);
    assert.ok(clock.p.overall.depth < 14, `wall clock depth ${clock.p.overall.depth}`);
    const mirror = usd("round mirror 24 inches across");
    assert.ok(mirror.p.overall.height < 24, `mirror height ${mirror.p.overall.height}`);
  });

  it("a typed diameter the rotor cannot keep is not named on the header", () => {
    const { p } = usd("water wheel 24 inches across");
    const ext = (k: "x" | "y" | "z", s: "width" | "height" | "depth") =>
      Math.max(...p.panels.map((q) => q.position[k] + q.size[s])) - Math.min(...p.panels.map((q) => q.position[k]));
    assert.ok(Math.abs(p.overall.height - ext("y", "height")) < 0.75, `height ${p.overall.height} vs drawn ${ext("y", "height")}`);
    assert.ok(Math.abs(p.overall.depth - ext("z", "depth")) < 0.75, `depth ${p.overall.depth} vs drawn ${ext("z", "depth")}`);
  });

  it('six spoken wine columns keep every opening wide enough for a bottle', () => {
    const { p } = usd('wine rack 6 across 6 high');
    assert.match(p.notes?.[0] ?? "", /Holds 36 bottles/);
    const m = (p.notes ?? []).join(" ").match(/Each opening is (\d+)(?: (\d+)\/(\d+))?" wide/);
    assert.ok(m, "opening width named");
    const w = Number(m![1]) + (m![2] ? Number(m![2]) / Number(m![3]) : 0);
    assert.ok(w >= 3.5, `opening ${w}`);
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

  it('unitless across on a wine rack is columns by rows', () => {
    const g = countGrid('wine rack 5 across 3 high');
    assert.equal(g?.cols, 5);
    assert.equal(g?.rows, 3);
    const { p } = usd('wine rack 5 across 3 high');
    assert.notEqual(p.overall.height, 3);
    assert.notEqual(p.overall.width, 5);
    const dividers = p.panels.filter((x) => /bottle divider/i.test(x.name));
    const rails = p.panels.filter((x) => /bottle rail/i.test(x.name));
    assert.equal(dividers.length, 4);
    assert.equal(rails.length, 3);
    assert.match(p.notes?.[0] ?? "", /15 bottles|5/);
  });
});

describe("spoken counts never override a typed size or another count", () => {
  it('spoken wine columns keep a typed height', () => {
    const { p } = usd('wine rack 4 across 3 high 36 tall');
    near(p.overall.height, 36, "typed height");
    near(Math.max(...p.panels.map((x) => x.position.y + x.size.height)), 36, "drawn height");
    assert.match(p.notes?.[0] ?? "", /Holds 12 bottles/);
  });

  it("bookshelf 3 across 4 high with 2 drawers keeps its 2 drawers", () => {
    const { p } = usd("bookshelf 3 across 4 high with 2 drawers");
    assert.equal(countGrid("bookshelf 3 across 4 high with 2 drawers"), null);
    const slides = buildPlan(p).bom.filter((b) => /drawer slides/i.test(b.name)).reduce((n, b) => n + b.quantity, 0);
    assert.equal(slides, 2);
  });

  it("a unitless fraction below a build's scale is not a width", () => {
    const { p } = usd("shelf 1/2 across");
    assert.ok(p.overall.width >= 6, `width ${p.overall.width}`);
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
