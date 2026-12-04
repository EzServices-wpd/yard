/**
 * Glued parts and glued joints share one Buy line and one glue-up step.
 * A synonym (another species, same stool) follows. An unglued build does not gain glue.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

const build = (q: string) => {
  const project = generateFromPrompt(q);
  return { project, plan: buildPlan(project) };
};
const text = (plan: ReturnType<typeof buildPlan>) => plan.instructions.map((s) => `${s.title}. ${s.description} ${s.tips ?? ""}`).join("\n");
const woodGlue = (plan: ReturnType<typeof buildPlan>) => plan.bom.find((b) => b.catalogId === "glue" && /^wood glue$/i.test(b.name));

describe("glued joints", () => {
  it("pine kids stool 12x12x12 is pine 1×4, not a 2×12 read out of the size, and glue-up still comes first", () => {
    const { project, plan } = build("pine kids stool 12x12x12");
    assert.equal(project.primaryMaterialId, "lumber-1x4-8");
    const glue = woodGlue(plan);
    assert.ok(glue, "wood glue on Buy");
    assert.match(glue!.notes ?? "", /~8 glued joints\./);
    assert.equal(plan.cutList.find((c) => c.name === "Seat")?.edgeStrips, 5);
    const titles = plan.instructions.map((s) => s.title);
    const glueAt = titles.findIndex((t) => t === "Glue up first");
    const seat = titles.findIndex((t) => /seat/i.test(t) && !/^Cut/i.test(t));
    assert.ok(glueAt >= 0 && seat > glueAt, titles.join(" | "));
    assert.match(text(plan), /clamp/i);
    assert.doesNotMatch(text(plan), /back uprights/i);
  });

  it("pine kids stool 12x12x12 from 2x12 keeps the typed board and its one edge glue", () => {
    const { project, plan } = build("pine kids stool 12x12x12 from 2x12");
    assert.equal(project.primaryMaterialId, "lumber-2x12-8");
    const glue = woodGlue(plan);
    assert.ok(glue, "wood glue on Buy");
    assert.match(glue!.notes ?? "", /~1 glued joint\./);
    const titles = plan.instructions.map((s) => s.title);
    const glueAt = titles.findIndex((t) => t === "Glue up first");
    const seat = titles.findIndex((t) => /seat/i.test(t) && !/^Cut/i.test(t));
    assert.ok(glueAt >= 0 && seat > glueAt, titles.join(" | "));
    assert.match(text(plan), /clamp/i);
    assert.doesNotMatch(text(plan), /back uprights/i);
  });

  it("synonym: kids pine stool edge-glues the seat from the cut row", () => {
    const { plan } = build("kids pine stool");
    const glue = woodGlue(plan);
    assert.ok(glue, "wood glue on Buy");
    assert.equal(plan.cutList.find((c) => c.name === "Seat")?.edgeStrips, 5);
    // 4 laminated legs (2 layers each) + the 5-strip seat: the cut list still glues the legs.
    assert.match(glue!.notes ?? "", /~8 glued joints\./);
    const titles = plan.instructions.map((s) => s.title);
    const glueAt = titles.findIndex((t) => t === "Glue up first");
    const stand = titles.findIndex((t) => /stand the 4 legs/i.test(t));
    assert.ok(glueAt >= 0 && stand > glueAt, titles.join(" | "));
    assert.match(text(plan), /clamp every 12"|clamp them flat/i);
    assert.doesNotMatch(text(plan), /back uprights/i);
  });

  it("step stool with 2 steps: no pre-assembly glue step on screwed joints, no brace it does not have", () => {
    const { plan } = build("step stool with 2 steps");
    assert.equal(plan.totals.estCostUsd, 60.87);
    assert.ok(woodGlue(plan));
    const titles = plan.instructions.map((s) => s.title);
    assert.equal(titles.includes("Glue the joints"), false, titles.join(" | "));
    assert.doesNotMatch(text(plan), /cure overnight/i);
    assert.match(text(plan), /2 human steps \(each /);
    assert.doesNotMatch(text(plan), /\bbraces?\b/i);
    assert.doesNotMatch(text(plan), /one climb step/i);
  });

  it("glue-up comes before any step that drills or shapes the glued parts (abacus, water wheel, corner shelf)", () => {
    for (const q of ["abacus from 2x2", "water wheel from 2x2", "corner bookshelf, 24 inches along each wall, 60 tall, five shelves from 2x2"]) {
      const titles = build(q).plan.instructions.map((s) => s.title);
      const glueAt = titles.indexOf("Glue up first");
      assert.ok(glueAt > 0, `${q}: ${titles.join(" | ")}`);
      const firstCut = titles.findIndex((t) => /^Cut\b/.test(t));
      assert.equal(glueAt, firstCut + 1, `${q}: ${titles.join(" | ")}`);
      assert.ok(titles.slice(0, glueAt).every((t) => !/^Drill/.test(t)), `${q}: ${titles.join(" | ")}`);
    }
  });

  it("near-miss: a walnut step stool's floor rails are cut as solid 2×2, so the glue-up does not laminate them", () => {
    const { plan } = build("walnut step stool");
    const glue = plan.instructions.find((s) => s.title === "Glue up first");
    assert.ok(glue);
    assert.doesNotMatch(glue!.description, /Floor rail|Leg:/i);
    // The 1 1/2" legs are cut from 3/4" walnut: the glue-up still laminates them.
    assert.match(glue!.description, /Leg back left: 2 layers of Walnut 1×4/);
    assert.match(plan.cutList.find((c) => /^Floor rail/.test(c.name))?.material ?? "", /2×2/);
    assert.equal(plan.cutList.find((c) => c.name === "Leg")?.edgeStrips, undefined);
  });

  it("headboard 60 wide from 2x2: the cut row's strips are the glue step, the cut step, and the Buy line", () => {
    const { plan } = build("headboard 60 wide from 2x2");
    const row = plan.cutList.find((c) => c.name === "Headboard");
    assert.ok(row);
    assert.equal(row!.edgeStrips, 33);
    const glue = woodGlue(plan);
    assert.ok(glue, "wood glue added when the cut list has joints and Buy had none");
    assert.equal(glue!.estimatedCost, 4.98);
    assert.match(glue!.notes ?? "", /~32 glued joints\./);
    assert.match(plan.instructions.find((s) => s.title === "Glue up first")?.description ?? "", /A Headboard \(33 boards, 61" long\)/);
  });

  it("kids pine stool: the glue-up lists the seat strips from the cut row", () => {
    const { plan } = build("kids pine stool");
    const seat = plan.cutList.find((c) => c.name === "Seat");
    assert.equal(seat?.edgeStrips, 5);
    assert.match(plan.instructions.find((s) => s.title === "Glue up first")?.description ?? "", /A Seat \(5 boards, 19" long\)/);
  });

  it("pine footstool: the cut step only edge-glues, so the lamination glue-up stays", () => {
    const { plan } = build("pine footstool");
    const titles = plan.instructions.map((s) => s.title);
    assert.ok(titles.some((t) => t === "Glue up and cut the Pine 1×4"));
    const lam = plan.instructions.find((s) => s.title === "Glue up first");
    assert.match(lam?.description ?? "", /Front left leg: 2 layers of Pine 1×4/, titles.join(" | "));
    assert.equal(plan.totals.estCostUsd, 65.45);
  });

  it("a step with no braces keeps the squaring instruction", () => {
    const { plan } = build("step stool with 2 steps");
    const stand = plan.instructions.find((s) => s.title === "Stand the legs");
    assert.equal(stand?.tips, "Square the tread.");
    assert.doesNotMatch(text(plan), /\bbraces?\b/i);
  });

  it("near-miss: a sawhorse has no glued joint, so it gains no glue and keeps its steps", () => {
    const { plan } = build("sawhorse");
    assert.equal(plan.bom.some((b) => /glue/i.test(b.name)), false);
    assert.equal(plan.totals.estCostUsd, 21.32);
    assert.equal(plan.instructions.length, 8);
    assert.deepEqual(
      plan.instructions.map((s) => s.title),
      [
        "Confirm the footprint before the first cut",
        "Cut the 2×4 Stud (8 ft)",
        "Stand the legs",
        "Fasten the A-frame 2 cross brace",
        "Fasten the A-frame 1 cross brace",
        "Set the Top beam inner",
        "Set the Top beam outer",
        "Level it",
      ],
    );
  });

  it("a chair keeps the back uprights it has", () => {
    const { plan } = build("dining chair");
    assert.match(text(plan), /back uprights/i);
  });

  it("linen closet canary stays 11 parts, 8 Buy, 9 steps, $180.70", () => {
    const { project, plan } = build("linen closet 31.5 wide 78 tall 16 deep");
    assert.equal(project.panels.length, 11);
    assert.equal(plan.totals.pieces, 11);
    assert.equal(plan.bom.length, 8);
    assert.equal(plan.instructions.length, 9);
    assert.equal(plan.totals.estCostUsd, 180.7);
  });
});
