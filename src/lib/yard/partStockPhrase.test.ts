/**
 * A stock phrase tied to a part (board, thickness, species, sheet — any order)
 * changes that part only. Synonyms follow the same reader. A species or a stock
 * that is not tied to a part stays the whole build.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

const build = (q: string) => {
  const p = generateFromPrompt(q);
  const plan = buildPlan(p);
  const cost = Math.round(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0) * 100) / 100;
  return { p, plan, cost, notes: (p.notes ?? []).join("\n"), buy: plan.bom.map((b) => b.name).join(" | ") };
};

const thick = (x: { size: { width: number; height: number; depth: number } }) => Math.min(x.size.width, x.size.height, x.size.depth);
const near = (a: number, b: number) => Math.abs(a - b) < 0.08;
describe("part-bound stock phrases", () => {
  it("1x12 pine sides, and the upright synonym, stay on the sides", () => {
    for (const q of ["bookcase with 1x12 pine sides", "bookcase with pine 1x12 uprights", "bookcase with sides of 1x12 pine"]) {
      const { p, buy, notes } = build(q);
      assert.equal(p.primaryMaterialId, "plywood-3-4-4x8", q);
      const sides = p.panels.filter((x) => x.type === "upright");
      assert.ok(sides.length >= 2 && sides.every((x) => x.materialId === "lumber-1x12-8"), `${q} ${sides.map((x) => x.materialId).join()}`);
      assert.ok(sides.every((x) => near(x.size.depth, 11.25)), `${q} side depth ${sides[0]?.size.depth}`);
      const kept = p.panels.filter((x) => x.type === "top" || x.type === "bottom" || x.type === "shelf" || x.type === "divider");
      assert.ok(kept.length >= 4 && kept.every((x) => x.materialId === "plywood-3-4-4x8"), q);
      assert.ok(p.panels.some((x) => x.type === "back" && x.materialId === "plywood-1-4-4x8"), q);
      assert.match(buy, /Pine 1×12/, q);
      assert.match(buy, /3\/4" Plywood/, q);
      assert.match(notes, /11 1\/4"/, q);
      assert.doesNotMatch(p.name, /^Pine /, q);
    }
  });

  it("a sized bookcase keeps 3/4 inch plywood and puts 1x12 only on the sides", () => {
    const { p, buy } = build("bookcase 36 wide 72 tall 12 deep with 1x12 pine sides");
    assert.equal(p.primaryMaterialId, "plywood-3-4-4x8");
    assert.ok(near(p.overall.width, 36) && near(p.overall.height, 72) && near(p.overall.depth, 12), JSON.stringify(p.overall));
    const sides = p.panels.filter((x) => x.type === "upright");
    // A typed 12" depth wins: the sides are glued up to 12", as the whole-build read does.
    assert.ok(sides.every((x) => x.materialId === "lumber-1x12-8" && near(x.size.depth, 12)));
    assert.ok(p.panels.filter((x) => x.type === "top" || x.type === "shelf").every((x) => x.materialId === "plywood-3-4-4x8" && thick(x) > 0.7));
    assert.match(buy, /Pine 1×12/);
    assert.match(buy, /3\/4" Plywood/);
  });

  it("a plywood back, in every spelling, is the only 1/2 inch sheet", () => {
    for (const q of [
      "bookcase 36 wide 72 tall 12 deep with 1/2 inch plywood back",
      "bookcase 36 wide 72 tall 12 deep with 1/2\" plywood back",
      "bookcase 36 wide 72 tall 12 deep with plywood 1/2 inch back",
      "cabinet with 1/2 inch plywood back",
      "cabinet with 1/2 inch ply back",
    ]) {
      const { p, buy } = build(q);
      assert.equal(p.primaryMaterialId, "plywood-3-4-4x8", q);
      const back = p.panels.find((x) => x.type === "back" && !x.drawerPart);
      assert.ok(back && back.materialId === "plywood-1-2-4x8" && near(thick(back), 0.5), `${q} ${back?.materialId} ${back && thick(back)}`);
      const carcase = p.panels.filter((x) => x.type === "upright" || x.type === "top" || x.type === "bottom" || x.type === "shelf" || x.type === "divider");
      assert.ok(carcase.every((x) => x.materialId === "plywood-3-4-4x8" && near(thick(x), 0.75)), q);
      assert.match(buy, /1\/2" Plywood/, q);
      assert.match(buy, /3\/4" Plywood/, q);
      assert.match(buy, /#8 x 1-1\/4" wood screws/, q);
    }
  });

  it("a named top, doors, and an MDF back stay on that part", () => {
    const dresser = build("dresser with 1x12 pine top");
    assert.equal(dresser.p.primaryMaterialId, "plywood-3-4-4x8");
    assert.ok(dresser.p.panels.some((x) => x.type === "top" && x.materialId === "lumber-1x12-8"));
    assert.ok(dresser.p.panels.filter((x) => x.type === "upright").every((x) => x.materialId === "plywood-3-4-4x8"));
    assert.match(dresser.buy, /Pine 1×12/);

    const night = build("nightstand with a 1x12 oak top");
    assert.equal(night.p.primaryMaterialId, "plywood-3-4-4x8");
    assert.ok(night.p.panels.some((x) => x.type === "top" && x.materialId === "lumber-1x12-8"));
    assert.ok(night.p.panels.filter((x) => x.type === "upright").every((x) => /^plywood-3-4/.test(x.materialId)));
    assert.match(night.buy, /Oak 1×12/);

    const doors = build("cabinet with oak plywood doors");
    assert.equal(doors.p.primaryMaterialId, "plywood-3-4-4x8");
    assert.ok(doors.p.panels.filter((x) => x.type === "door").every((x) => /^plywood-3-4/.test(x.materialId)));
    assert.ok(doors.p.panels.filter((x) => x.type === "upright").every((x) => /^plywood-3-4/.test(x.materialId)));
    assert.doesNotMatch(doors.buy, /Oak 1×4/);
    assert.match(doors.notes, /doors/i);
    assert.match(doors.notes, /oak/i);

    const mdf = build('bookcase with 1/2" mdf back');
    const back = mdf.p.panels.find((x) => x.type === "back");
    assert.equal(mdf.p.primaryMaterialId, "plywood-3-4-4x8");
    assert.ok(back && /^plywood-1-2/.test(back.materialId) && near(thick(back), 0.5));
    assert.ok(mdf.p.panels.filter((x) => x.type === "upright").every((x) => /^plywood-3-4/.test(x.materialId)));
    assert.match(mdf.notes, /MDF/);
    assert.match(mdf.notes, /back/i);

    const desk = build("desk with a 1 inch thick oak top");
    assert.equal(desk.p.primaryMaterialId, "plywood-3-4-4x8");
    const top = desk.p.panels.find((x) => x.type === "counter" || x.type === "top");
    assert.ok(top && top.materialId === "lumber-1x4-8", top?.materialId);
    assert.ok(desk.p.panels.filter((x) => x.type === "upright").every((x) => /^plywood-3-4/.test(x.materialId)));
    assert.match(desk.buy, /Oak 1×4/);
    assert.match(desk.notes, /Not 1 inch/);
  });

  it("a stock that is not tied to one part stays the whole build", () => {
    const pine = build("pine bookcase");
    assert.equal(pine.p.primaryMaterialId, "lumber-1x4-8");
    assert.match(pine.p.name, /Pine/);

    const from = build("bookcase from 1x12 pine");
    assert.equal(from.p.primaryMaterialId, "lumber-1x12-8");
    assert.ok(from.p.panels.filter((x) => thick(x) > 0.5).every((x) => x.materialId === "lumber-1x12-8"));

    const legs = build("oak bookcase with 2x2 legs");
    assert.equal(legs.p.primaryMaterialId, "lumber-2x2-8");
    assert.match(legs.p.name, /Oak/);

    const pineLegs = build("pine bookcase with 2x4 legs");
    assert.equal(pineLegs.p.primaryMaterialId, "lumber-2x4-8");
    assert.match(pineLegs.p.name, /Pine/);

    const wb = build("2x4 workbench");
    assert.equal(wb.p.primaryMaterialId, "lumber-2x4-8");
    assert.ok(wb.p.panels.every((x) => x.materialId === "lumber-2x4-8"));

    const half = build("bookcase from 1/2 inch plywood");
    assert.equal(half.p.primaryMaterialId, "plywood-1-2-4x8");
    assert.ok(half.p.panels.filter((x) => x.type !== "back").every((x) => x.materialId === "plywood-1-2-4x8"));

    const sheet = build("half a sheet of plywood shelf");
    assert.equal(sheet.p.primaryMaterialId, "plywood-3-4-4x8");
    assert.ok(near(sheet.p.overall.width, 48));
    assert.equal(sheet.cost, 83.35);

    const tv = build("tv stand 60 x 20 x 16 from 2x4 and plywood");
    assert.equal(tv.p.primaryMaterialId, "lumber-2x4-8");

    const table = build("oak table with a plywood top");
    assert.equal(table.p.primaryMaterialId, "lumber-1x4-8");
    assert.equal(table.cost, 193.45);

    const pineTop = build("coffee table with pine top and 2x4 legs");
    assert.match(pineTop.p.name, /Pine/);
    assert.equal(pineTop.cost, 50.05);

    const stools = build("bar stools 30 inch seat height pair");
    assert.equal(stools.p.panels.length > 0, true);
    assert.notEqual(stools.p.primaryMaterialId, "plywood-1-2-4x8");
  });
});
