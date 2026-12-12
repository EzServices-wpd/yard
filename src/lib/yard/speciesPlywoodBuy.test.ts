import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

/**
 * A species named against plywood is that sheet.
 * A verified species plywood listing at that thickness is what Buy prices.
 * With no such listing, the generic sheet stays, and the note says so.
 * The Sande offer is not renamed to the missing species.
 * Bare plywood and solid boards are left as they are.
 */
function woodBuy(prompt: string) {
  const project = generateFromPrompt(prompt);
  const plan = buildPlan(project);
  return { project, plan };
}

function sheet(prompt: string, id = "plywood-3-4-4x8") {
  const bought = woodBuy(prompt);
  const line = bought.plan.bom.find((b) => b.catalogId === id);
  assert.ok(line, `${prompt} buys ${id}`);
  const offer = line.offers?.find((o) => o.best) ?? line.offers?.[0];
  assert.ok(offer, `${prompt} sheet has an offer`);
  return { ...bought, line, offer };
}

const SANDE = /Sande plywood/i;
const DISCLOSE = (species: string) => new RegExp(`generic plywood \\([^)]+\\) instead of the ${species} plywood you asked for`, "i");

describe("species plywood buy honesty", () => {
  for (const [prompt, species] of [
    ["storage cabinet 36x18x72 out of birch plywood", "birch"],
    ["bookcase 36x12x72 out of oak plywood", "oak"],
    ["credenza 60x18x30 in walnut plywood", "walnut"],
    ["dresser 48x18x36 made of maple plywood", "maple"],
  ] as const) {
    it(`${prompt} prices generic Sande and says it is not ${species} plywood`, () => {
      const { project, line, offer } = sheet(prompt);
      assert.match(project.name, new RegExp(species, "i"));
      assert.match(offer.title, SANDE);
      assert.doesNotMatch(offer.title, new RegExp(species, "i"));
      assert.doesNotMatch(line.name, new RegExp(species, "i"));
      assert.equal(line.estimatedCost, 38.43 * line.quantity);
      assert.match(line.notes ?? "", DISCLOSE(species));
      assert.doesNotMatch(line.notes ?? "", /in the title means optional/i);
      assert.equal(project.primaryMaterialId, "plywood-3-4-4x8");
    });
  }

  it("1/2 inch oak plywood discloses the generic 1/2 sheet, with no invented oak SKU", () => {
    const { line, offer } = sheet("cabinet from 1/2 inch oak plywood", "plywood-1-2-4x8");
    assert.doesNotMatch(offer.title, /oak/i);
    assert.doesNotMatch(line.name, /oak/i);
    assert.match(line.notes ?? "", DISCLOSE("oak"));
    assert.equal(line.catalogId, "plywood-1-2-4x8");
  });

  it("pine plywood buys the verified pine plywood sheet, not Sande", () => {
    const { plan, line, offer } = sheet("bookcase from pine plywood");
    assert.match(offer.title, /Pine Plywood/i);
    assert.doesNotMatch(offer.title, SANDE);
    assert.doesNotMatch(line.name, /Sande plywood/i);
    assert.equal(line.estimatedCost, 51.31 * line.quantity);
    assert.doesNotMatch(line.notes ?? "", /instead of the pine plywood/i);
    assert.doesNotMatch(line.notes ?? "", /in the title means optional pine/i);
    assert.ok(plan.instructions.some((s) => (s.title ?? "").includes(line.name)));
    assert.ok(plan.cutList.some((c) => c.material === line.name));
    assert.deepEqual(plan.instructions.map((s) => s.step), plan.instructions.map((_, i) => i + 1));
  });

  it("1/2 inch pine plywood buys the verified 1/2 pine sheet", () => {
    const { line, offer } = sheet("cabinet from 1/2 inch pine plywood", "plywood-1-2-4x8");
    assert.match(offer.title, /Pine Plywood/i);
    assert.doesNotMatch(offer.title, SANDE);
    assert.equal(line.estimatedCost, 42.78 * line.quantity);
  });

  it("bare plywood stays generic Sande with no species substitution note", () => {
    const { project, plan, line, offer } = sheet("bookcase from plywood");
    assert.equal(project.name, "Bookcase");
    assert.match(offer.title, SANDE);
    assert.equal(line.estimatedCost, 38.43 * line.quantity);
    assert.equal(plan.totals.estCostUsd, 131.76);
    assert.doesNotMatch(line.notes ?? "", /instead of/i);
    assert.doesNotMatch(plan.bom.map((b) => b.notes ?? "").join(" "), /instead of the .+ plywood/i);
  });

  it("oak boards stay solid oak boards", () => {
    const { project, plan } = woodBuy("bookcase from oak boards");
    assert.equal(project.primaryMaterialId, "lumber-1x4-8");
    assert.ok(plan.bom.some((b) => /Oak 1×4/.test(b.name)));
    assert.equal(plan.totals.estCostUsd, 534.9);
    assert.ok(!plan.bom.some((b) => b.catalogId === "plywood-3-4-4x8"));
    assert.doesNotMatch(plan.bom.map((b) => b.notes ?? "").join(" "), /instead of the oak plywood/i);
  });

  it("1x12 pine sides stay pine boards, and the carcase sheet stays generic", () => {
    const { plan } = woodBuy("cabinet with 1x12 pine sides");
    const pine = plan.bom.find((b) => /Pine 1×12/.test(b.name));
    const ply = plan.bom.find((b) => b.catalogId === "plywood-3-4-4x8");
    assert.ok(pine);
    assert.equal(pine.estimatedCost, 61.46);
    assert.ok(ply);
    assert.match(ply.offers?.find((o) => o.best)?.title ?? ply.offers?.[0]?.title ?? "", SANDE);
    assert.equal(ply.estimatedCost, 38.43);
    assert.equal(plan.totals.estCostUsd, 175.77);
    assert.doesNotMatch(plan.bom.map((b) => `${b.name} ${b.notes ?? ""}`).join(" "), /instead of the pine plywood/i);
  });
  it("the species typed against the sheet word wins over a species typed for another part", () => {
    const { line, offer } = sheet("desk with maple top and pine plywood carcass", "plywood-3-4-4x8");
    assert.match(offer.title, /Pine Plywood/i);
    assert.doesNotMatch(line.notes ?? "", /instead of the maple plywood/i);
  });

  it("two species typed against sheets name both and never claim one of them was bought", () => {
    const { plan } = woodBuy("birch plywood desk and pine plywood bookshelf");
    const notes = plan.bom.map((b) => b.notes ?? "").join(" ");
    assert.match(notes, /instead of the birch and pine plywood you asked for/i);
    assert.doesNotMatch(plan.bom.map((b) => b.name).join(" "), /Pine Plywood|BC exterior/i);
  });

  it("a species sheet is not also called optional lining in the project notes", () => {
    for (const prompt of ["toy box 30x16x18 from pine plywood", "chest 36x18x18 from birch plywood", "bookcase from oak plywood"]) {
      const { project, plan } = woodBuy(prompt);
      assert.doesNotMatch([...(project.notes ?? []), ...plan.bom.map((b) => b.notes ?? "")].join(" "), /in the title means optional/i, prompt);
    }
  });

  it("a small build bought as a 2x4 project panel still says the panel is not the species asked for", () => {
    const { plan } = woodBuy("toolbox 24x10x10 from birch plywood");
    const panel = plan.bom.find((b) => /Project Panel/i.test(b.name));
    assert.ok(panel);
    assert.match(panel.notes ?? "", /generic plywood \([^)]+\) instead of the birch plywood you asked for/i);
    assert.doesNotMatch(panel.name, /birch/i);
  });
});
