import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { detectMaterial, spokenWeekendCraftStock, stripLumberStock } from "./promptHelpers.ts";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { studFromPrompt } from "./windows.ts";

const OAK = "lumber-1x4-8";

function build(prompt: string) {
  const project = generateFromPrompt(prompt);
  const plan = buildPlan(project);
  return {
    id: project.primaryMaterialId,
    parts: project.panels.length,
    usd: plan.totals.estCostUsd,
    dividers: project.panels.filter((p) => /divid/i.test(p.name)).length,
  };
}

describe("a dimension is not a lumber token", () => {
  it("oak bookcase 36x72x12 matches the neighboring depths, not Oak 2x12", () => {
    assert.equal(detectMaterial("oak bookcase 36x72x12").id, OAK);
    assert.equal(detectMaterial("oak bookcase 36x72x11").id, OAK);
    assert.equal(detectMaterial("oak bookcase 36x72x13").id, OAK);
    const hit = build("oak bookcase 36x72x12");
    const shallower = build("oak bookcase 36x72x11");
    const deeper = build("oak bookcase 36x72x13");
    assert.equal(hit.id, OAK);
    assert.equal(hit.parts, 16);
    assert.equal(hit.parts, shallower.parts);
    assert.equal(hit.parts, deeper.parts);
    assert.ok(hit.dividers > 0);
    assert.equal(hit.dividers, shallower.dividers);
    assert.ok(hit.usd < 600);
  });

  const nouns = ["bookcase", "cabinet", "desk", "bench", "shelf"] as const;
  const collisions = [
    ["36x72x12", "2x12"],
    ["24x42x12", "2x12"],
    ["12x48x12", "2x4"],
    ["12x24x4", "4x4"],
    ["30x72x10", "2x10"],
    ["48x24x8", "4x8"],
    ["36x2x4", "2x4"],
    ["36x14x40", "4x4"],
  ] as const;

  for (const noun of nouns) {
    for (const [size] of collisions) {
      it(`${noun} ${size} does not bind a board hidden in the size`, () => {
        const id = detectMaterial(`oak ${noun} ${size}`).id;
        assert.equal(id, OAK, `${noun} ${size} → ${id}`);
        assert.equal(detectMaterial(`${noun} ${size}`).id, "wire-frame");
      });
    }
  }

  it("keeps a size that was only a lumber token when the token is typed alone", () => {
    assert.equal(stripLumberStock("oak bookcase 36x72x12"), "oak bookcase 36x72x12");
    assert.match(stripLumberStock("oak bookcase from 2x12"), /36|bookcase/);
    assert.equal(stripLumberStock("oak bookcase from 2x12").includes("2x12"), false);
    assert.equal(stripLumberStock("bookcase 36x2x4").includes("2x4"), true);
  });
});

describe("a typed stock token still binds", () => {
  const kept = [
    ["from 2x12", "lumber-2x12-8"],
    ["oak 2x12 bookcase", "lumber-2x12-8"],
    ["2x4 bench 48 wide", "lumber-2x4-8"],
    ["2x4x8 bench", "lumber-2x4-8"],
    ["2x12x10 beam", "lumber-2x12-10"],
    ["pine 2x4 bench", "lumber-2x4-8"],
    ["oak 1x6 shelf", "lumber-1x6-8"],
    ["bookcase from 1/2 plywood", "plywood-1-2-4x8"],
    ["3/4 plywood cabinet", "plywood-3-4-4x8"],
    ["1/2 inch dowel rack", "dowel-1-2-36"],
    ["4x4 posts", "lumber-4x4-8"],
    ["from 4x8 plywood", "plywood-3-4-4x8"],
  ] as const;

  for (const [prompt, id] of kept) {
    it(prompt, () => {
      assert.equal(detectMaterial(prompt).id, id);
    });
  }

  it("near-misses are not that board", () => {
    assert.equal(detectMaterial("bookcase 2x48 wide").id, "wire-frame");
    assert.equal(detectMaterial("shelf 11/2").id, "wire-frame");
    assert.equal(detectMaterial("cabinet 1/20").id, "wire-frame");
    assert.equal(detectMaterial("2 x 4 drawers").id, "wire-frame");
    assert.equal(spokenWeekendCraftStock("oak bookcase 12x48x12"), false);
    assert.equal(spokenWeekendCraftStock("2x4 bench"), true);
    assert.equal(studFromPrompt("frame a 72x6 wall"), "2x4");
    assert.equal(studFromPrompt("2x6 wall"), "2x6");
    assert.equal(studFromPrompt("in a 2x6"), "2x6");
  });
});
