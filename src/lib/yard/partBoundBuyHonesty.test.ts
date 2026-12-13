import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

/**
 * Part-bound species plywood tells the truth about the sheet Buy prices.
 * The project note and the Buy line name that sheet, and the line is the one
 * those parts are actually cut from. A cut-list synonym (Desktop, Upright)
 * still counts. A 1/4" backer stays silent unless the ask was the back.
 */
function wood(prompt: string) {
  const project = generateFromPrompt(prompt);
  const plan = buildPlan(project);
  const notes = (project.notes ?? []).join("\n");
  const sheet = (id: string) => plan.bom.find((b) => b.catalogId === id);
  return { project, plan, notes, sheet };
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cents = (n: number | undefined) => Math.round((n ?? 0) * 100) / 100;

describe("part-bound plywood Buy honesty", () => {
  it("a 2x4 project panel is the sheet the panels note and the Buy line name", () => {
    const { notes, plan, sheet } = wood("2x4 frame table with pine plywood panels 48x24x30");
    const panel = plan.bom.find((b) => /Project Panel/i.test(b.name));
    assert.ok(panel, "Buy prices a project panel");
    assert.equal(panel.catalogId, "plywood-3-4-2x4");
    assert.equal(panel.quantity, 1);
    assert.equal(panel.estimatedCost, 24);
    const said = `The panels are cut from ${panel.name}. This plan prices that sheet for the panels instead of the pine plywood you asked for.`;
    assert.match(notes, new RegExp(esc(said)));
    assert.match(panel.notes ?? "", new RegExp(`The panels are cut from ${esc(panel.name)}\\b`));
    assert.match(panel.notes ?? "", /This plan prices that sheet for the panels instead of the pine plywood you asked for/);
    assert.doesNotMatch(notes, /cut from 3\/4" Plywood 4×8/);
    assert.doesNotMatch(panel.notes ?? "", /cut from 3\/4" Plywood 4×8/);
    assert.equal(cents(plan.totals.estCostUsd), 50.3);
    assert.equal(sheet("plywood-3-4-4x8"), undefined);
    assert.ok(plan.cutList.some((c) => c.name === "Top" && c.material === panel.name));
  });

  it("birch plywood top discloses on the sheet the Desktop is cut from", () => {
    const { notes, plan, sheet } = wood("desk 48x24x30 with birch plywood top");
    const ply = sheet("plywood-3-4-4x8");
    const backer = sheet("plywood-1-4-4x8");
    assert.ok(ply);
    assert.match(notes, new RegExp(`The top is cut from ${esc(ply.name)}\\. This plan prices that sheet for the top instead of the birch plywood you asked for`));
    assert.match(ply.notes ?? "", new RegExp(`The top is cut from ${esc(ply.name)}\\b`));
    assert.match(ply.notes ?? "", /instead of the birch plywood you asked for/);
    assert.doesNotMatch(backer?.notes ?? "", /instead of the birch plywood/i);
    assert.doesNotMatch(backer?.notes ?? "", /The top is cut from/);
    assert.ok(plan.cutList.some((c) => c.name === "Desktop" && c.material === ply.name));
    assert.equal(cents(plan.totals.estCostUsd), 305.07);
  });

  it("walnut plywood sides discloses on the sheet the Uprights are cut from", () => {
    const { notes, plan, sheet } = wood("bookcase 36x12x72 with walnut plywood sides");
    const ply = sheet("plywood-3-4-4x8");
    const backer = sheet("plywood-1-4-4x8");
    assert.ok(ply);
    assert.match(notes, new RegExp(`The sides are cut from ${esc(ply.name)}\\. This plan prices that sheet for the sides instead of the walnut plywood you asked for`));
    assert.match(ply.notes ?? "", new RegExp(`The sides are cut from ${esc(ply.name)}\\b`));
    assert.match(ply.notes ?? "", /instead of the walnut plywood you asked for/);
    assert.doesNotMatch(backer?.notes ?? "", /instead of the walnut plywood/i);
    assert.ok(plan.cutList.some((c) => c.name === "Upright" && c.material === ply.name));
    assert.equal(cents(plan.totals.estCostUsd), 131.76);
  });

  it("panels names the structural sheet those faces are cut from, not the 1/4 backer", () => {
    const { notes, plan, sheet } = wood("desk 48x24x30 with maple plywood panels");
    const ply = sheet("plywood-3-4-4x8");
    const backer = sheet("plywood-1-4-4x8");
    assert.ok(ply && backer);
    assert.match(notes, new RegExp(`The panels are cut from ${esc(ply.name)}\\. This plan prices that sheet for the panels instead of the maple plywood you asked for`));
    assert.doesNotMatch(notes, /cut from 1\/4/);
    assert.match(ply.notes ?? "", /instead of the maple plywood you asked for/);
    assert.doesNotMatch(backer.notes ?? "", /instead of the maple plywood/i);
    assert.doesNotMatch(backer.notes ?? "", /The panels are cut from/);
    assert.equal(cents(plan.totals.estCostUsd), 305.07);
  });

  it("shelves keep a single disclosure on the 4x8 sheet the shelves are cut from", () => {
    const { notes, sheet } = wood("bookcase 36x12x72 with pine plywood shelves");
    const ply = sheet("plywood-3-4-4x8");
    const backer = sheet("plywood-1-4-4x8");
    assert.ok(ply);
    const said = `The shelves are cut from ${ply.name}`;
    assert.match(notes, new RegExp(`${esc(said)}\\. This plan prices that sheet for the shelves instead of the pine plywood you asked for`));
    assert.match(ply.notes ?? "", new RegExp(esc(said)));
    assert.equal((ply.notes ?? "").split("instead of the pine plywood").length - 1, 1);
    assert.doesNotMatch(backer?.notes ?? "", /instead of the pine plywood/i);
  });

  it("wardrobe doors stay on the priced 4x8 sheet and the backer stays silent", () => {
    const { notes, plan, sheet } = wood("wardrobe 36x22x72 with doors from pine plywood");
    const ply = sheet("plywood-3-4-4x8");
    const backer = sheet("plywood-1-4-4x8");
    assert.ok(ply && backer);
    assert.match(notes, /The doors are cut from 3\/4" Plywood 4×8\./);
    assert.match(ply.notes ?? "", /The doors are cut from 3\/4" Plywood 4×8\b/);
    assert.match(ply.notes ?? "", /instead of the pine plywood you asked for/);
    assert.equal((ply.notes ?? "").split("instead of the pine plywood").length - 1, 1);
    assert.doesNotMatch(backer.notes ?? "", /instead of the pine plywood/i);
    assert.doesNotMatch(backer.notes ?? "", /The doors are cut from/);
    assert.equal(ply.name, '3/4" Plywood 4×8');
    assert.equal(cents(plan.totals.estCostUsd), 196.19);
    assert.ok(plan.cutList.filter((c) => c.name === "Door").every((c) => c.material === ply.name));
  });

  it("a birch plywood back discloses on the priced backer, not the 3/4 sheet", () => {
    const { notes, sheet } = wood("bookcase 36x12x72 with birch plywood back");
    const ply = sheet("plywood-3-4-4x8");
    const backer = sheet("plywood-1-4-4x8");
    assert.ok(ply && backer);
    assert.match(notes, new RegExp(`The back is cut from ${esc(backer.name)}\\. This plan prices that sheet for the back instead of the birch plywood you asked for`));
    assert.match(backer.notes ?? "", new RegExp(`The back is cut from ${esc(backer.name)}`));
    assert.match(backer.notes ?? "", /instead of the birch plywood you asked for/);
    assert.doesNotMatch(ply.notes ?? "", /The back is cut from/);
    assert.doesNotMatch(ply.notes ?? "", /instead of the birch plywood/i);
    assert.equal((backer.notes ?? "").split("instead of the birch plywood").length - 1, 1);
  });

  it("a whole-build birch bookcase keeps the generic sheet disclosure", () => {
    const { notes, sheet } = wood("bookcase 36x12x72 from birch plywood");
    const ply = sheet("plywood-3-4-4x8");
    assert.match(ply?.notes ?? "", /generic plywood \([^)]+\) instead of the birch plywood you asked for/i);
    assert.doesNotMatch(notes, /The .+ (?:is|are) cut from/);
    assert.doesNotMatch(ply?.notes ?? "", /The .+ (?:is|are) cut from/);
  });

  it("bare plywood and a negated top do not claim a species substitution", () => {
    for (const prompt of ["bookcase from plywood", "2x4 frame table with plywood panels 48x24x30", "desk 48x24x30 with no birch plywood top"]) {
      const { notes, plan } = wood(prompt);
      const blob = `${notes}\n${plan.bom.map((b) => b.notes ?? "").join("\n")}`;
      assert.doesNotMatch(blob, /instead of the .+ plywood/i, prompt);
      assert.doesNotMatch(blob, /cut from .+ instead of/i, prompt);
    }
  });

  it("pine plywood for the whole cabinet still buys the checked pine sheet", () => {
    const { notes, plan, sheet } = wood("cabinet 36x18x36 from pine plywood");
    const ply = sheet("plywood-3-4-4x8");
    const offer = ply?.offers?.find((o) => o.best)?.title ?? ply?.offers?.[0]?.title ?? "";
    assert.match(offer, /Pine Plywood/i);
    assert.doesNotMatch(notes, /The .+ (?:is|are) cut from/);
    assert.doesNotMatch(plan.bom.map((b) => b.notes ?? "").join("\n"), /instead of the pine plywood/i);
  });
});
