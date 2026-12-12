import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { namedLumberFromPrompt, speciesOfSheetPhrase } from "./namedLumberSpecies.ts";

/**
 * Species plywood is selected only when the species phrase is asked.
 * A negation word sitting on that phrase (no, without, not, avoid, skip) drops the species.
 * "no doors" does not reach across to a later species phrase.
 * Doors and panels asked in a species plywood are that part's stock, not optional lining:
 * Buy, the cut list and the notes name the sheet those parts are actually cut from.
 */
function wood(prompt: string) {
  const project = generateFromPrompt(prompt);
  const plan = buildPlan(project);
  const sum = Math.round(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0) * 100) / 100;
  const sheet = plan.bom.find((b) => b.catalogId === "plywood-3-4-4x8");
  const offer = sheet?.offers?.find((o) => o.best)?.title ?? sheet?.offers?.[0]?.title ?? "";
  const blob = [project.name, ...(project.notes ?? []), ...plan.bom.map((b) => `${b.name} ${b.notes ?? ""}`)].join("\n");
  return { project, plan, sum, sheet, offer, blob };
}

const cents = (n: number | undefined) => Math.round((n ?? 0) * 100) / 100;

describe("species plywood negation", () => {
  for (const [prompt, species, plain] of [
    ["no birch plywood bookcase 36x12x72", "birch", "bookcase 36x12x72"],
    ["bookcase 36x12x72 without pine plywood", "pine", "bookcase 36x12x72"],
    ["not birch plywood bookcase 36x12x72", "birch", "bookcase 36x12x72"],
    ["desk with no oak plywood", "oak", "desk"],
    ["credenza without walnut plywood", "walnut", "credenza"],
    ["avoid birch plywood bookcase 36x12x72", "birch", "bookcase 36x12x72"],
    ["skip pine plywood bookcase 36x12x72", "pine", "bookcase 36x12x72"],
  ] as const) {
    it(`${prompt} does not select ${species} plywood`, () => {
      const got = wood(prompt);
      const base = wood(plain);
      assert.deepEqual(speciesOfSheetPhrase(prompt).map((s) => s.id), []);
      assert.notEqual(namedLumberFromPrompt(prompt)?.id, species);
      assert.equal(got.project.name, base.project.name);
      assert.equal(cents(got.plan.totals.estCostUsd), cents(base.plan.totals.estCostUsd));
      assert.equal(got.sheet?.name, base.sheet?.name);
      assert.equal(got.offer, base.offer);
      assert.doesNotMatch(got.blob, new RegExp(`instead of the ${species} plywood`, "i"));
      assert.doesNotMatch(got.project.name, new RegExp(`\\b${species}\\b`, "i"));
      assert.doesNotMatch(got.offer, new RegExp(`\\b${species}\\b`, "i"));
      assert.equal(cents(got.plan.totals.estCostUsd), got.sum);
    });
  }

  it("no pine plywood doors does not put pine on the doors", () => {
    const prompt = "wardrobe 36x22x72 with no pine plywood doors";
    const { project, sheet, blob, plan, sum } = wood(prompt);
    assert.notEqual(namedLumberFromPrompt(prompt)?.id, "pine");
    assert.doesNotMatch(blob, /instead of the pine plywood/i);
    assert.doesNotMatch(blob, /lining or finish/i);
    assert.doesNotMatch(project.name, /\bPine\b/);
    assert.match(sheet?.offers?.find((o) => o.best)?.title ?? "", /Sande plywood/i);
    assert.equal(cents(plan.totals.estCostUsd), sum);
  });

  it("no doors does not negate a later birch plywood phrase", () => {
    const prompt = "bookcase 36x12x72 with no doors in birch plywood";
    const { project, plan, sheet, offer, sum } = wood(prompt);
    assert.deepEqual(speciesOfSheetPhrase(prompt).map((s) => s.id), ["birch"]);
    assert.match(project.name, /Birch/);
    assert.match(sheet?.notes ?? "", /instead of the birch plywood you asked for/i);
    assert.match(offer, /Sande plywood/i);
    assert.equal(project.panels.filter((p) => p.type === "door").length, 0);
    assert.equal(cents(plan.totals.estCostUsd), sum);
  });
});

describe("part-bound door plywood is stock, not lining", () => {
  for (const species of ["pine", "birch", "oak"] as const) {
    it(`wardrobe doors from ${species} plywood name the sheet the doors are cut from`, () => {
      const prompt = `wardrobe 36x22x72 with doors from ${species} plywood`;
      const plain = wood("wardrobe 36x22x72");
      const { project, plan, sheet, offer, sum } = wood(prompt);
      const said = `This plan prices that sheet for the doors instead of the ${species} plywood you asked for.`;
      const notes = (project.notes ?? []).join("\n");
      const buy = sheet?.notes ?? "";
      assert.doesNotMatch(`${notes}\n${buy}`, /lining or finish/i);
      assert.match(notes, /The doors are cut from 3\/4" Plywood 4×8\./);
      assert.match(notes, new RegExp(said.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      assert.match(buy, new RegExp(said.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      assert.match(buy, /3\/4" Plywood 4×8/);
      assert.match(offer, /Sande plywood/i);
      assert.equal(sheet?.name, '3/4" Plywood 4×8');
      const doorMats = plan.cutList.filter((c) => /\bdoors?\b/i.test(c.name)).map((c) => c.material);
      assert.ok(doorMats.length >= 1);
      assert.ok(doorMats.every((m) => m === sheet?.name));
      const cut = plan.instructions.find((s) => /^Cut\b/i.test(s.title ?? ""));
      assert.match(`${cut?.title ?? ""} ${cut?.description ?? ""}`, /3\/4" Plywood 4×8/);
      assert.equal(cents(plan.totals.estCostUsd), plain.plan.totals.estCostUsd);
      assert.equal(cents(plan.totals.estCostUsd), sum);
      assert.equal(project.panels.filter((p) => p.type === "door").length, 2);
    });
  }
});

describe("species plywood near-misses stay as they are", () => {
  it("birch plywood bookcase still discloses generic plywood instead of birch", () => {
    const { project, sheet, offer, plan, sum } = wood("birch plywood bookcase 36x12x72");
    assert.match(project.name, /Birch/);
    assert.match(sheet?.notes ?? "", /instead of the birch plywood you asked for/i);
    assert.match(offer, /Sande plywood/i);
    assert.doesNotMatch([...(project.notes ?? []), sheet?.notes ?? ""].join("\n"), /lining or finish/i);
    assert.equal(cents(plan.totals.estCostUsd), sum);
  });

  it("pine plywood cabinet still buys the checked pine sheet", () => {
    const { project, sheet, offer, plan, sum } = wood("pine plywood cabinet 36x18x36");
    assert.match(project.name, /Pine/);
    assert.match(offer, /Pine Plywood/i);
    assert.doesNotMatch(offer, /Sande plywood/i);
    assert.equal(sheet?.estimatedCost, 51.31 * (sheet?.quantity ?? 0));
    assert.equal(cents(plan.totals.estCostUsd), sum);
    assert.ok(plan.cutList.some((c) => c.material === sheet?.name));
    assert.ok(plan.instructions.some((s) => `${s.title} ${s.description ?? ""}`.includes(sheet?.name ?? "missing")));
  });

  it("a cedar lined chest keeps the lining wording", () => {
    const { project, plan, blob, sum } = wood("cedar lined blanket chest 48x20x20");
    assert.match(project.name, /Cedar/);
    assert.match(blob, /optional cedar lining or finish/i);
    assert.match((project.notes ?? []).join("\n"), /optional cedar lining or finish/i);
    assert.equal(cents(plan.totals.estCostUsd), sum);
  });
});
