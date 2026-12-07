/**
 * A stock or thickness named with a part applies to that part only.
 * Shown failing on release 692569a (the four live misses) and passing once
 * the shared stock pass binds the part.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

const build = (q: string) => {
  const p = generateFromPrompt(q);
  const plan = buildPlan(p);
  return { p, plan, notes: (p.notes ?? []).join("\n"), cost: Math.round(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0) * 100) / 100 };
};

const thick = (p: { size: { width: number; height: number; depth: number } }) => Math.min(p.size.width, p.size.height, p.size.depth);
const near = (a: number, b: number) => Math.abs(a - b) < 0.08;
const named = (p: { panels: { name: string }[] }, re: RegExp) => p.panels.filter((x) => re.test(x.name));

describe("part-bound stock and thickness", () => {
  it("bookcase from 1 inch thick oak keeps oak and says the 1 inch was not the board", () => {
    const { p, notes } = build("bookcase 30 x 12 x 48 from 1 inch thick oak");
    assert.ok(near(p.overall.width, 30) && near(p.overall.depth, 12) && near(p.overall.height, 48), JSON.stringify(p.overall));
    const wood = p.panels.filter((x) => x.materialId === "lumber-1x4-8");
    assert.ok(wood.length >= 4, wood.map((x) => x.name).join());
    const atInch = wood.every((x) => near(thick(x), 1));
    if (!atInch) {
      assert.match(notes, /Not 1 inch:/);
      assert.match(notes, /Oak 1×4/);
      assert.ok(wood.every((x) => near(thick(x), 0.75)));
    }
  });

  it("a 1 1/2 thick dining top is that thick, and the other spelling too", () => {
    for (const q of ["dining table 72 x 36 x 30 with a 1 1/2 thick top", "dining table 72 x 36 x 30 with a 1.5 inch thick top", 'dining table with a 1-1/2" thick top']) {
      const { p, plan } = build(q);
      const top = p.panels.find((x) => /^top$/i.test(x.name));
      assert.ok(top, q);
      assert.ok(near(thick(top), 1.5), `${q} ${JSON.stringify(top.size)}`);
      assert.equal(named(p, /\bleg\b/i).length, 4, q);
      assert.ok(plan.instructions.some((s) => s.title === "Glue up the thick parts"), q);
      const aprons = named(p, /apron/i);
      assert.ok(aprons.length >= 4 && aprons.every((x) => !near(thick(x), 1.5) || x.materialId !== top.materialId), q);
    }
  });

  it("2x4 and plywood is a 2x4 frame with plywood panels", () => {
    const { p } = build("tv stand 60 x 20 x 16 from 2x4 and plywood");
    const frame = named(p, /upright|divider|toekick/i);
    const panels = named(p, /shelf|^top$|bottom|^back$/i);
    assert.ok(frame.length >= 3 && frame.every((x) => x.materialId === "lumber-2x4-8"), frame.map((x) => `${x.name}:${x.materialId}`).join());
    assert.ok(panels.length >= 3 && panels.every((x) => /plywood/.test(x.materialId)), panels.map((x) => `${x.name}:${x.materialId}`).join());
  });

  it("2x2 legs stay on the legs, and a rectangle keeps 4", () => {
    for (const q of ["coffee table 40 x 20 x 16 with 2x2 legs", "coffee table with legs of 2x2"]) {
      const { p } = build(q);
      const legs = named(p, /\bleg\b/i);
      const top = p.panels.find((x) => /^top$/i.test(x.name));
      assert.equal(legs.length, 4, q);
      assert.ok(legs.every((x) => x.materialId === "lumber-2x2-8"), q);
      assert.ok(top && /plywood/.test(top.materialId), `${q} ${top?.materialId}`);
      const aprons = named(p, /apron/i);
      assert.ok(aprons.length >= 4 && aprons.every((x) => /^lumber-1x/.test(x.materialId)), q);
    }
    const sized = build("coffee table 40 x 20 x 16 with 2x2 legs");
    assert.ok(near(sized.p.overall.width, 40) && near(sized.p.overall.depth, 20) && near(sized.p.overall.height, 16), JSON.stringify(sized.p.overall));
  });

  it("a bench top, a stool's legs, and a desk with no legs each keep the ask on that part", () => {
    const bench = build("bench 48 x 14 x 18 with a 2x6 top");
    const seat = bench.p.panels.find((x) => /seat|^top$/i.test(x.name));
    assert.equal(seat?.materialId, "lumber-2x6-8");
    assert.ok(near(thick(seat!), 1.5));
    assert.ok(named(bench.p, /\bleg\b/i).every((x) => x.materialId === "lumber-2x4-8"));

    const stool = build("stool 14 x 14 x 18 with 1.5 inch legs");
    const legs = named(stool.p, /\bleg\b/i);
    assert.ok(legs.length >= 4);
    for (const leg of legs) {
      const faces = [leg.size.width, leg.size.height, leg.size.depth].sort((a, b) => a - b);
      assert.ok(near(faces[0], 1.5) && near(faces[1], 1.5), JSON.stringify(leg.size));
      assert.equal(leg.materialId, "lumber-2x2-8");
    }
    assert.match(stool.p.panels.find((x) => /seat/i.test(x.name))?.materialId ?? "", /plywood/);

    const desk = build("desk 48 x 24 x 30 with 2x4 legs");
    assert.ok(desk.p.panels.some((x) => /plywood-3-4/.test(x.materialId)));
    assert.match(desk.notes, /You asked for legs|Not 2×4/);
  });

  it("5/4 oak is said when it is not the board, and whole-build 2x4 stays whole-build", () => {
    const oak = build("bookcase from 5/4 oak");
    assert.match(oak.notes, /Not 5\/4:/);
    assert.match(oak.notes, /Oak 1×4/);
    assert.ok(oak.p.panels.filter((x) => x.materialId === "lumber-1x4-8").every((x) => near(thick(x), 0.75)));

    const wb = build("2x4 workbench");
    assert.equal(wb.p.primaryMaterialId, "lumber-2x4-8");
    assert.ok(wb.p.panels.every((x) => x.materialId === "lumber-2x4-8"));
    assert.match(wb.notes, /Stock: every board part is 2×4/);
  });

  it("coffee table 40 x 20 x 1.5 and the cutting board keep the thickness they already had", () => {
    const coffee = build("coffee table 40 x 20 x 1.5");
    assert.equal(named(coffee.p, /\bleg\b/i).length, 4);
    const top = coffee.p.panels.find((x) => /^top$/i.test(x.name));
    assert.ok(top && near(thick(top), 0.75));
    assert.match(coffee.notes, /Read 1 1\/2" as board thickness, not height\. The top is 3\/4" thick\./);
    assert.ok(named(coffee.p, /\bleg\b/i).every((x) => Math.max(x.size.width, x.size.height, x.size.depth) >= 12));

    const board = build("cutting board 20 x 14 x 1.5");
    assert.equal(board.p.panels.length, 1);
    assert.ok(near(board.p.overall.width, 20) && near(board.p.overall.depth, 14) && near(board.p.overall.height, 1.5));

    const linen = build("linen closet 31.5 wide 78 tall 16 deep");
    assert.equal(linen.p.panels.length, 11);
    assert.equal(linen.cost, 180.7);
    assert.equal(linen.plan.bom.length, 8);
    assert.equal(linen.plan.instructions.length, 9);
  });
});
