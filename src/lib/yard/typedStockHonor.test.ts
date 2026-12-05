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
    ] as const) {
      const { notes, plan } = build(q);
      assert.match(notes, new RegExp(`${said} isn't a stock Yard can buy`, "i"), q);
      assert.match(notes, /cut from/i, q);
      assert.ok(plan.bom.some((b) => /plywood|board|stud/i.test(b.name)), q);
    }
    // Glass and acrylic are sold as panes, so the note says that, not that Yard cannot buy them.
    for (const [q, said] of [["glass top coffee table", "glass"], ["acrylic side table", "acrylic"]] as const) {
      const { notes } = build(q);
      assert.match(notes, new RegExp(`Yard buys ${said} only as`, "i"), q);
      assert.doesNotMatch(notes, /isn't a stock Yard can buy/i, q);
      assert.match(notes, /cut from/i, q);
    }
    // A build that already buys the pane, or names the material only on bought hardware, says nothing.
    for (const q of ["picture frame with glass", "cabinet with glass doors", "toy box with metal hinges", "tray with metal handles", "cabinet with stainless steel hinges"]) {
      assert.doesNotMatch(build(q).notes, /isn't a stock Yard can buy|Yard buys (?:glass|acrylic) only as/i, q);
    }
    assert.ok(build("picture frame with glass").plan.bom.some((b) => /glass/i.test(b.name)));
    // A typed part names the stock that part is cut from.
    assert.match(build("table with metal hairpin legs").notes, /the legs are cut from 2×2 lumber/);
    const water = build("glass of water holder");
    assert.doesNotMatch(water.notes, /isn't a stock Yard can buy/i);
    assert.ok(!/glass|acrylic/.test(water.p.primaryMaterialId));
    assert.ok(!water.p.panels.some((x) => /glass|acrylic/.test(x.materialId)));
  });

  it("a thin third number on a table or bench keeps the leg height", () => {
    for (const q of ["coffee table 40 x 20 x 1.5", "table top 48 x 30 x 1.5"]) {
      const legs = build(q).p.panels.filter((x) => /\bleg\b/i.test(x.name));
      assert.ok(legs.length >= 4, q);
      for (const leg of legs) assert.ok(Math.max(leg.size.width, leg.size.height, leg.size.depth) >= 12, `${q} ${JSON.stringify(leg.size)}`);
    }
  });

  it("an unsold leg section names the stock the legs are really cut from", () => {
    const { notes, p } = build("table with 2.5x2.5 legs");
    const legs = p.panels.filter((x) => /\bleg\b/i.test(x.name));
    assert.ok(legs.every((x) => x.materialId === "lumber-2x2-8"));
    assert.match(notes, /stay 2×2 lumber/);
    assert.doesNotMatch(notes, /stay 3\/4 inch plywood/);
  });

  it("a board that is not a food board is not called hardwood; laminated parts are not called 3/4 plywood", () => {
    assert.doesNotMatch(build("bulletin board").notes, /hardwood/i);
    assert.match(build("serving board").notes, /one hardwood board/i);
    const bc = build("bookcase 14x10x1.5").notes;
    assert.doesNotMatch(bc, /¾" plywood\. Front/);
    assert.match(bc, /1 1\/2" plywood parts, 2 layers/);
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
