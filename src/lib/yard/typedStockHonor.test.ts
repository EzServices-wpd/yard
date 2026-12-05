/**
 * Typed stock is one early read: material, a finished section, and a trailing thickness.
 * A flat board is a slab before the stick body. A material with no sheet is said, never swapped in silence.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { generateFromPrompt } from "./promptMain";
import { buildPlan } from "./report";
import { stockSwapNotes } from "./typedAsk";

const build = (q: string) => {
  const p = generateFromPrompt(q);
  const plan = buildPlan(p);
  return { p, plan, notes: (p.notes ?? []).join(" \n "), text: [...(p.notes ?? []), ...plan.instructions.map((s) => `${s.title} ${s.description}`), ...plan.cutList.map((c) => `${c.notes ?? ""} ${c.material}`), ...plan.bom.map((b) => b.name)].join(" \n ") };
};

const near = (a: number, b: number) => Math.abs(a - b) < 0.08;

describe("typed stock is resolved once", () => {
  it("a cutting board typed 20 x 14 x 1.5 is that board, with food-safe glue and oil", () => {
    const { p, plan, text } = build("cutting board 20 x 14 x 1.5");
    assert.ok(near(p.overall.width, 20) && near(p.overall.depth, 14) && near(p.overall.height, 1.5), JSON.stringify(p.overall));
    assert.equal(p.panels.length, 1);
    assert.ok(!/popsicle|stick/.test(p.primaryMaterialId));
    assert.match(text, /food-safe/i);
    assert.match(text, /mineral oil|board butter/i);
    assert.match(text, /glue/i);
    assert.ok(plan.bom.some((b) => /mineral oil|board butter/i.test(b.name)));
    assert.ok(plan.bom.some((b) => /glue/i.test(b.name)));
  });

  it("1.5x1.5 legs are that square stock; a stool with no section typed keeps its legs", () => {
    const typed = build("stool with 1.5x1.5 legs");
    const legs = typed.p.panels.filter((x) => /\bleg\b/i.test(x.name));
    assert.ok(legs.length >= 4);
    for (const leg of legs) {
      const faces = [leg.size.width, leg.size.height, leg.size.depth].sort((a, b) => a - b);
      assert.ok(near(faces[0], 1.5) && near(faces[1], 1.5), JSON.stringify(leg.size));
      assert.equal(leg.materialId, "lumber-2x2-8");
    }
    assert.ok(typed.plan.bom.some((b) => b.catalogId === "lumber-2x2-8"));
    const plain = build("stool");
    const plainLegs = plain.p.panels.filter((x) => /\bleg\b/i.test(x.name));
    assert.ok(plainLegs.length && plainLegs.every((x) => x.materialId === "lumber-2x4-8"));
  });

  it("a serving board is a slab before any stick body", () => {
    const { p, text, plan } = build("serving board");
    assert.ok(!/popsicle|stick/.test(p.primaryMaterialId), p.primaryMaterialId);
    assert.ok(p.panels.length >= 1 && p.instances.length === 0);
    assert.doesNotMatch(text, /lies along|no arches|not a standing frame/i);
    assert.ok(plan.bom.some((b) => /mineral oil|board butter/i.test(b.name)));
    assert.match(text, /glue/i);
  });

  it("a size run that ends in a stock thickness keeps the footprint", () => {
    const { p } = build("bookcase 14x10x1.5");
    assert.ok(p.panels.length > 0, p.refused ?? "empty");
    assert.ok(near(p.overall.width, 14), JSON.stringify(p.overall));
    assert.ok(near(p.overall.depth, 10), JSON.stringify(p.overall));
    assert.ok(p.overall.height > 24, JSON.stringify(p.overall));
  });

  it("a material with no sheet is named, including a synonym, and a near-miss is not that material", () => {
    for (const [q, said] of [
      ["mdf bookcase", "MDF"],
      ["medium density fiberboard bookcase", "medium density fiberboard"],
      ["osb doghouse", "OSB"],
      ["metal frame side table", "Metal"],
      ["steel frame side table", "Steel"],
      ["glass top coffee table", "Glass"],
      ["acrylic side table", "Acrylic"],
    ] as const) {
      const { notes, plan } = build(q);
      assert.match(notes, new RegExp(`${said} isn't a stock Yard can buy`, "i"), q);
      assert.match(notes, /cut from/i, q);
      assert.ok(plan.bom.some((b) => /plywood|board|stud/i.test(b.name)), q);
    }
    const water = build("glass of water holder");
    assert.doesNotMatch(water.notes, /isn't a stock Yard can buy/i);
    assert.ok(!/glass|acrylic/.test(water.p.primaryMaterialId));
    assert.ok(!water.p.panels.some((x) => /glass|acrylic/.test(x.materialId)));
  });

  it("the stock swap note is on the plan the maker reads", () => {
    const { p } = build("mdf bookcase");
    assert.ok(stockSwapNotes(p.notes).some((n) => /MDF isn't a stock Yard can buy/i.test(n)));
    const kept = build("step stool 2 steps pine 1x10");
    assert.ok(stockSwapNotes(kept.p.notes).some((n) => /\bNot /.test(n)));
    const drawer = readFileSync(new URL("../../components/workspace/plan-drawer.tsx", import.meta.url), "utf8");
    assert.match(drawer, /stockSwapNotes/);
    const page = readFileSync(new URL("../../routes/plans/$slug.tsx", import.meta.url), "utf8");
    assert.match(page, /stockNotes/);
  });
});
