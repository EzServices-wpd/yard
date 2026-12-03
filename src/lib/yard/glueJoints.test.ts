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
  it("pine kids stool 12x12x12: edge-glued seat buys wood glue and is glued up before it is set", () => {
    const { plan } = build("pine kids stool 12x12x12");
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

  it("synonym: kids pine stool laminates the legs and edge-glues the seat", () => {
    const { plan } = build("kids pine stool");
    const glue = woodGlue(plan);
    assert.ok(glue, "wood glue on Buy");
    assert.match(glue!.notes ?? "", /~8 glued joints\./);
    const titles = plan.instructions.map((s) => s.title);
    const glueAt = titles.findIndex((t) => t === "Glue up first");
    const stand = titles.findIndex((t) => /stand the 4 legs/i.test(t));
    assert.ok(glueAt >= 0 && stand > glueAt, titles.join(" | "));
    assert.match(text(plan), /clamp every 12"|clamp them flat/i);
    assert.doesNotMatch(text(plan), /back uprights/i);
  });

  it("step stool with 2 steps: clamp step from its own treads, no brace it does not have", () => {
    const { plan } = build("step stool with 2 steps");
    assert.equal(plan.totals.estCostUsd, 60.87);
    assert.ok(woodGlue(plan));
    const titles = plan.instructions.map((s) => s.title);
    const glueAt = titles.findIndex((t) => t === "Glue the joints");
    const stand = titles.findIndex((t) => /^Stand the legs$/i.test(t));
    assert.ok(glueAt >= 0 && stand > glueAt, titles.join(" | "));
    assert.match(text(plan), /clamp every 12"/i);
    assert.match(text(plan), /2 human steps \(each /);
    assert.doesNotMatch(text(plan), /\bbraces?\b/i);
    assert.doesNotMatch(text(plan), /one climb step/i);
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
