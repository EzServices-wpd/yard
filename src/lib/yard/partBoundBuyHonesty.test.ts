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

const once = (blob: string, needle: string) => blob.split(needle).length - 1;

describe("part-bound plywood grammar and buy-note polish", () => {
  it("doors in pine plywood bind to the doors, not a pine whole build", () => {
    for (const prompt of [
      "tv stand 48x16x24 with doors in pine plywood",
      "tv stand 48x16x24 with doors made of pine plywood",
      "tv stand 48x16x24 with doors pine plywood",
      "tv stand 48x16x24 with doors cherry plywood",
    ]) {
      const species = /cherry/.test(prompt) ? "cherry" : "pine";
      const { project, notes, plan, sheet } = wood(prompt);
      const ply = sheet("plywood-3-4-4x8");
      const backer = sheet("plywood-1-4-4x8");
      const blob = `${notes}\n${plan.bom.map((b) => b.notes ?? "").join("\n")}`;
      assert.equal(project.primaryMaterialId, "plywood-3-4-4x8", prompt);
      assert.doesNotMatch(project.name, new RegExp(`^${species}`, "i"), prompt);
      assert.match(notes, new RegExp(`The doors are cut from ${esc(ply?.name ?? "")}\\. This plan prices that sheet for the doors instead of the ${species} plywood you asked for`), prompt);
      assert.equal(once(blob, `instead of the ${species} plywood`), 2, prompt);
      assert.doesNotMatch(backer?.notes ?? "", new RegExp(species, "i"), prompt);
      assert.doesNotMatch(blob, /\)\s*\(/, prompt);
      assert.ok(plan.cutList.filter((c) => c.name === "Door" || /door/i.test(c.name)).every((c) => c.material === ply?.name), prompt);
      assert.equal(cents(plan.totals.estCostUsd), cents(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0)), prompt);
    }
  });

  it("countertop, tabletop, end panels, aprons and rails keep the species on that part", () => {
    const counter = wood("sideboard 60x18x34 with countertop from cherry plywood");
    assert.doesNotMatch(counter.project.name, /^Cherry /);
    assert.equal(counter.project.primaryMaterialId, "plywood-3-4-4x8");
    assert.match(counter.notes, /The countertop is cut from .+ This plan prices that sheet for the countertop instead of the cherry plywood you asked for/);
    assert.doesNotMatch(counter.notes, /generic plywood .+ instead of the cherry plywood/i);
    assert.equal(once(`${counter.notes}\n${counter.plan.bom.map((b) => b.notes ?? "").join("\n")}`, "instead of the cherry plywood"), 2);

    const tabletop = wood("dining table 72x36x30 with tabletop from birch plywood");
    assert.doesNotMatch(tabletop.project.name, /^Birch /);
    assert.match(tabletop.notes, /The tabletop is cut from .+ This plan prices that sheet for the tabletop instead of the birch plywood you asked for/);
    assert.doesNotMatch(tabletop.notes, /cut from Birch 1×4/);

    const ends = wood("corner desk with end panels from walnut plywood");
    assert.match(ends.notes, /The end panels are cut from .+ This plan prices that sheet for the end panels instead of the walnut plywood you asked for/);
    assert.doesNotMatch(ends.notes, /The panels are cut from/);
    const endCuts = ends.plan.cutList.filter((c) => /end panel/i.test(c.name));
    assert.ok(endCuts.length >= 2, endCuts.map((c) => c.name).join());
    assert.ok(endCuts.every((c) => /plywood/i.test(c.material)));

    const aprons = wood("table 48x30x30 with aprons in oak plywood");
    assert.doesNotMatch(aprons.project.name, /^Oak /);
    assert.match(aprons.notes, /The aprons are cut from .+ This plan prices that sheet for the aprons instead of the oak plywood you asked for/);
    assert.equal(aprons.project.primaryMaterialId, "plywood-3-4-4x8");

    const rails = wood("table 48x30x30 with rails from maple plywood");
    assert.match(rails.notes, /The rails are cut from .+ This plan prices that sheet for the rails instead of the maple plywood you asked for/);
    assert.equal(once(`${rails.notes}\n${rails.plan.bom.map((b) => b.notes ?? "").join("\n")}`, "instead of the maple plywood"), 2);

    for (const built of [counter, tabletop, ends, aprons, rails]) {
      const blob = `${built.notes}\n${built.plan.bom.map((b) => b.notes ?? "").join("\n")}`;
      assert.doesNotMatch(blob, /\)\s*\(/);
      assert.equal(cents(built.plan.totals.estCostUsd), cents(built.plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0)));
    }
  });

  it("a walnut top does not overwrite 3/4 plywood when the sides ask for birch plywood", () => {
    const { project, notes, plan, sheet } = wood("desk 48x24x30 with walnut top and birch plywood sides");
    const ply = sheet("plywood-3-4-4x8");
    const tops = project.panels.filter((p) => p.type === "top" || p.type === "counter");
    const sides = project.panels.filter((p) => p.type === "upright" && !/\b(?:leg|post)\b/i.test(p.name));
    const blob = `${notes}\n${plan.bom.map((b) => b.notes ?? "").join("\n")}`;
    assert.doesNotMatch(project.name, /^Walnut /);
    assert.notEqual(project.primaryMaterialId, "lumber-1x4-8");
    assert.ok(tops.length >= 1 && tops.every((p) => p.materialId === "lumber-1x4-8"), tops.map((p) => `${p.name}:${p.materialId}`).join());
    assert.ok(sides.length >= 2 && sides.every((p) => /^plywood-3-4/.test(p.materialId)), sides.map((p) => p.materialId).join());
    assert.ok(plan.cutList.some((c) => /top|desktop/i.test(c.name) && /walnut/i.test(c.material)));
    assert.match(notes, /The sides are cut from .+ This plan prices that sheet for the sides instead of the birch plywood you asked for/);
    assert.equal(once(blob, "instead of the birch plywood"), 2);
    assert.doesNotMatch(blob, /\)\s*\(/);
    assert.ok(ply && (ply.quantity ?? 0) >= 1);
    const boards = plan.bom.find((b) => b.catalogId === "lumber-1x4-8");
    assert.ok(boards && boards.quantity > 0 && boards.quantity <= 16, String(boards?.quantity));
    assert.equal(cents(plan.totals.estCostUsd), cents(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0)));
  });

  it("a backer buy note does not wrap the offer in a second pair of parentheses", () => {
    const { notes, plan, sheet } = wood("bookcase 36x12x72 with birch plywood back");
    const backer = sheet("plywood-1-4-4x8");
    assert.ok(backer);
    const offer = backer.offers?.find((o) => o.best)?.title ?? backer.offers?.[0]?.title ?? "";
    assert.match(notes, new RegExp(`The back is cut from ${esc(backer.name)}\\. This plan prices that sheet for the back instead of the birch plywood you asked for`));
    assert.match(backer.notes ?? "", new RegExp(`The back is cut from ${esc(backer.name)}`));
    assert.match(backer.notes ?? "", new RegExp(esc(offer)));
    assert.match(backer.notes ?? "", /instead of the birch plywood you asked for/);
    assert.doesNotMatch(backer.notes ?? "", /\)\s*\(/);
    assert.equal(once(backer.notes ?? "", "instead of the birch plywood"), 1);
    assert.equal(cents(plan.totals.estCostUsd), cents(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0)));
  });

  it("a shelf cut from 1x4 lumber is that board, not that sheet", () => {
    const { notes, plan } = wood("2x4 frame table 48x24x30 with cherry plywood shelf");
    const blob = `${notes}\n${plan.bom.map((b) => b.notes ?? "").join("\n")}`;
    assert.match(notes, /The shelf is cut from 1×4\. This plan prices that board for the shelf instead of the cherry plywood you asked for\./);
    assert.doesNotMatch(notes, /that sheet for the shelf/);
    assert.equal(once(blob, "instead of the cherry plywood"), 1);
    assert.doesNotMatch(blob, /\)\s*\(/);
    assert.equal(cents(plan.totals.estCostUsd), cents(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0)));
  });

  it("whole-build species plywood, a bare species top, and negations stay as they were", () => {
    const pine = wood("cabinet 36x18x36 from pine plywood");
    assert.match(pine.project.name, /Pine/);
    assert.match(pine.sheet("plywood-3-4-4x8")?.offers?.find((o) => o.best)?.title ?? "", /Pine Plywood/i);
    assert.doesNotMatch(pine.notes, /The .+ (?:is|are) cut from/);

    const birch = wood("bookcase 36x12x72 from birch plywood");
    assert.match(birch.project.name, /Birch/);
    assert.match(birch.sheet("plywood-3-4-4x8")?.notes ?? "", /generic plywood \([^)]+\) instead of the birch plywood you asked for/i);
    assert.doesNotMatch(birch.notes, /The .+ (?:is|are) cut from/);

    const walnut = wood("desk 48x24x30 from walnut plywood");
    assert.match(walnut.project.name, /Walnut/);
    assert.match(walnut.sheet("plywood-3-4-4x8")?.notes ?? "", /instead of the walnut plywood you asked for/i);
    assert.doesNotMatch(walnut.notes, /The .+ (?:is|are) cut from/);

    const top = wood("coffee table with pine top and 2x4 legs");
    assert.match(top.project.name, /Pine/);
    assert.equal(cents(top.plan.totals.estCostUsd), 50.05);

    const solid = wood("desk 48x24x30 with walnut top");
    assert.match(solid.project.name, /Walnut/);
    assert.equal(solid.project.primaryMaterialId, "lumber-1x4-8");

    for (const prompt of ["desk 48x24x30 with no birch plywood", "bookcase 36x12x72 with no doors in birch plywood", "wardrobe 36x22x72 with no pine plywood doors", "cabinet 36x24x36 without a back in oak plywood"]) {
      const { project, notes, plan } = wood(prompt);
      const blob = `${notes}\n${plan.bom.map((b) => b.notes ?? "").join("\n")}`;
      assert.doesNotMatch(blob, /\)\s*\(/, prompt);
      assert.equal(cents(plan.totals.estCostUsd), cents(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0)), prompt);
      if (/no birch plywood$/.test(prompt) || /no pine plywood doors/.test(prompt)) {
        assert.doesNotMatch(blob, /instead of the .+ plywood/i, prompt);
        assert.doesNotMatch(project.name, /Birch|Pine/, prompt);
      }
    }

    const kept = wood("bookcase 36x12x72 with no doors in birch plywood");
    assert.match(kept.project.name, /Birch/);
    assert.match(kept.sheet("plywood-3-4-4x8")?.notes ?? "", /instead of the birch plywood you asked for/i);
    assert.equal(kept.project.panels.filter((p) => p.type === "door").length, 0);
  });
});

describe("part-bound species plywood: no silent drops (critic r1)", () => {
  it("a species plywood part this build does not have is said out loud, not dropped", () => {
    for (const [prompt, role, sp] of [
      ["bookcase 36x12x72 with end panels from walnut plywood", "end panels", "walnut"],
      ["desk 48x24x30 with aprons in maple plywood", "aprons", "maple"],
      ["wardrobe 36x22x72 with shelves in birch plywood", "shelves", "birch"],
    ] as const) {
      const { notes, plan } = wood(prompt);
      assert.ok(notes.includes(" no " + role + " in this plan, so the " + sp + " plywood you asked for the " + role + " is not bought"), prompt);
      assert.ok(plan.bom.some((b) => (b.notes ?? "").includes(" no " + role + " in this plan")), prompt + " (Buy line, printed in the PDF)");
      assert.equal(cents(plan.totals.estCostUsd), cents(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0)), prompt);
    }
  });

  it("a species on a leg stays the whole-build read, so the note and the Buy list cannot disagree", () => {
    for (const prompt of ["coffee table 36x20x16 with walnut legs and plywood top", "dining table 60x30x30 with birch legs and plywood top", "bench 48x16x18 with birch legs and plywood top"]) {
      const { project, notes, plan } = wood(prompt);
      const sp = /walnut/.test(prompt) ? "Walnut" : "Birch";
      assert.match(project.name, new RegExp("^" + sp), prompt);
      assert.doesNotMatch(notes, /Aprons nest on the/, prompt);
      assert.ok(plan.bom.some((b) => new RegExp(sp, "i").test(b.name)), prompt);
    }
  });
});
