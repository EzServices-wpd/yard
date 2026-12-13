import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

/**
 * #629 F2–F5 at the prompt → Buy seam.
 * F2: a negated species plywood ("avoiding", "excluding", "skipping") is never the build's species.
 * F4: a build cut from 1/4" plywood buys that one sheet for every part — no generic 1/4" backer beside it.
 * F3: the interior pine sheet is named as the pine sheet its checked listing sells, not "exterior plywood".
 * F5: an unstocked species outdoors names the pine sheet it prices, not "generic plywood".
 */
function wood(prompt: string) {
  const project = generateFromPrompt(prompt);
  const plan = buildPlan(project);
  const sum = Math.round(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0) * 100) / 100;
  const sheets = plan.bom.filter((b) => /^plywood-/.test(b.catalogId ?? ""));
  const offer = (b?: (typeof sheets)[number]) => b?.offers?.find((o) => o.best)?.title ?? b?.offers?.[0]?.title ?? "";
  const blob = [project.name, ...(project.notes ?? []), ...plan.bom.map((b) => `${b.name} ${b.notes ?? ""}`)].join("\n");
  return { project, plan, sum, sheets, offer, blob };
}
const cents = (n: number | undefined) => Math.round((n ?? 0) * 100) / 100;

describe("F2: more negation lead-ins drop the species", () => {
  for (const [prompt, species, plain] of [
    ["bookcase 36x12x72 avoiding birch plywood", "birch", "bookcase 36x12x72"],
    ["avoiding oak plywood bookcase 30x12x60", "oak", "bookcase 30x12x60"],
    ["desk 48x24x30 excluding maple plywood", "maple", "desk 48x24x30"],
    ["credenza 60x18x30 skipping walnut plywood", "walnut", "credenza 60x18x30"],
    ["dresser 36x18x34 except birch plywood", "birch", "dresser 36x18x34"],
  ] as const) {
    it(`${prompt} is not a ${species} build`, () => {
      const got = wood(prompt);
      const base = wood(plain);
      assert.doesNotMatch(got.project.name, new RegExp(`\\b${species}\\b`, "i"));
      assert.doesNotMatch(got.blob, new RegExp(`instead of the ${species} plywood`, "i"));
      assert.equal(got.project.name, base.project.name);
      assert.equal(cents(got.plan.totals.estCostUsd), cents(base.plan.totals.estCostUsd));
      assert.equal(cents(got.plan.totals.estCostUsd), got.sum);
    });
  }
  it("wardrobe avoiding pine plywood doors keeps pine off the doors", () => {
    const { project, blob } = wood("wardrobe 36x22x72 avoiding pine plywood doors");
    assert.doesNotMatch(project.name, /\bPine\b/);
    assert.doesNotMatch(blob, /instead of the pine plywood|lining or finish/i);
  });
  it("control: birch plywood bookcase is still birch, disclosed", () => {
    const { project, blob } = wood("birch plywood bookcase 36x12x72");
    assert.match(project.name, /Birch/);
    assert.match(blob, /instead of the birch plywood you asked for/i);
  });
});

describe("F4: a 1/4\" plywood build buys its one sheet", () => {
  for (const prompt of ['bookcase 36x12x72 in 1/4" pine plywood', "shelf unit 30x10x30 from 1/4 inch pine plywood", 'bookcase 30x10x48 in 1/4" birch plywood']) {
    it(prompt, () => {
      const { plan, sheets, offer, sum } = wood(prompt);
      const quarter = sheets.filter((b) => /^plywood-1-4/.test(b.catalogId ?? ""));
      assert.equal(sheets.length, 1, sheets.map((b) => b.name).join(" | "));
      assert.equal(quarter.length, 1);
      assert.doesNotMatch(quarter[0].name, /backer/i);
      // Every part's face fits on the sheets bought (independent area floor: 4×8 = 4608 sq in).
      const area = plan.cutList.filter((c) => /plywood/i.test(c.material ?? "")).reduce((s, c) => s + c.lengthIn * c.widthIn * c.quantity, 0);
      assert.ok(quarter[0].quantity >= Math.ceil(area / 4608), `${quarter[0].quantity} sheets for ${area} sq in`);
      assert.ok(plan.cutList.filter((c) => /plywood/i.test(c.material ?? "")).every((c) => c.material === quarter[0].name));
      if (/pine/.test(prompt)) {
        assert.match(offer(quarter[0]), /Pine Plywood/);
        assert.equal(quarter[0].estimatedCost, cents(31.82 * quarter[0].quantity));
      }
      assert.equal(cents(plan.totals.estCostUsd), sum);
    });
  }
  it("an all-1/4\" pine box buys the pine sheet, not a silent generic backer", () => {
    const { plan, sheets, offer, sum } = wood('box 12x12x6 in 1/4" pine plywood');
    assert.equal(sheets.length, 1);
    assert.match(offer(sheets[0]), /Pine Plywood/);
    assert.equal(sheets[0].estimatedCost, cents(31.82 * sheets[0].quantity));
    assert.ok(plan.cutList.every((c) => c.material === sheets[0].name));
    assert.ok(plan.instructions.some((s) => /^Cut\b/.test(s.title ?? "") && (s.title ?? "").includes(sheets[0].name)));
    assert.equal(cents(plan.totals.estCostUsd), sum);
  });
  it("an all-1/4\" birch tray says the sheet is not birch", () => {
    assert.match(wood("tray 16x10x3 in 1/4 inch birch plywood").blob, /instead of the birch plywood you asked for/);
  });
  it("control: a 3/4\" cabinet keeps its 1/4\" backer row", () => {
    const { sheets } = wood("cabinet 30x16x36");
    assert.ok(sheets.some((b) => /backer/.test(b.name) && /^plywood-1-4/.test(b.catalogId ?? "")));
    assert.ok(sheets.some((b) => /^plywood-3-4/.test(b.catalogId ?? "")));
  });
});

describe("F3: interior pine sheet is named as pine", () => {
  for (const prompt of ["pine plywood bookcase 36x12x72", "pine plywood cabinet 36x18x36", "dresser 36x18x34 in pine plywood"]) {
    it(prompt, () => {
      const { plan, sheets, offer, sum } = wood(prompt);
      const main = sheets.find((b) => b.catalogId === "plywood-3-4-4x8")!;
      assert.match(main.name, /pine plywood/i);
      assert.doesNotMatch(main.name, /exterior/i);
      assert.match(offer(main), /^Plytanium 23\/32 in\. x 4 ft\. x 8 ft\. BC Sanded Pine Plywood$/);
      assert.equal(main.estimatedCost, cents(51.31 * main.quantity));
      assert.ok(plan.cutList.some((c) => c.material === main.name));
      assert.ok(!plan.cutList.some((c) => /BC exterior/.test(c.material ?? "")));
      assert.equal(cents(plan.totals.estCostUsd), sum);
    });
  }
  it("control: an outdoor build keeps the exterior name", () => {
    const { sheets } = wood("porch planter 16x16x30");
    assert.ok(sheets.some((b) => /BC exterior plywood/.test(b.name)));
  });
});

describe("F5: unstocked species outdoors names the pine sheet it prices", () => {
  for (const [prompt, species] of [["outdoor cedar plywood cabinet", "cedar"], ["outdoor oak plywood bench", "oak"], ["outdoor walnut plywood planter box 24x12x12", "walnut"]] as const) {
    it(prompt, () => {
      const { blob, sum, plan } = wood(prompt);
      assert.doesNotMatch(blob, /prices generic plywood \(Plytanium/);
      assert.match(blob, new RegExp(`prices pine plywood \\(Plytanium [^)]*Pine Plywood\\) instead of the ${species} plywood you asked for`));
      assert.equal(cents(plan.totals.estCostUsd), sum);
    });
  }
  it("control: indoor birch still says generic plywood (Sande)", () => {
    assert.match(wood("birch plywood bookcase 36x12x72").blob, /prices generic plywood \(3\/4" x 4x8 Sande plywood\)/);
  });
});
