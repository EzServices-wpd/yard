/**
 * P0 class: every drawer or door front buys exactly one pull, of its own type, counted once from the fronts.
 *
 * Since 56d2b61b (Oct 4, "Bar pulls and cup pulls are counted per door or drawer"), the door hardware counted bar
 * pulls as doors + drawer fronts while the drawer hardware already bought a cup pull per drawer front. A build with
 * both drawers and doors bought every drawer two pulls: "nightstand with 1 drawer and a door" bought 1 cup pull and
 * 2 bar pulls. The sliding-door branch (#465) copied the same count.
 *
 * The rule: a drawer front buys one cup pull (report.ts), a door leaf buys one bar pull (hingedLeaf.ts). A typed
 * knob is a pull (featureContract), so it buys one pull per door, not an extra line.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { leavesOf } from "./hingedLeaf.ts";

function count(prompt: string) {
  const project = generateFromPrompt(prompt);
  const plan = buildPlan(project);
  const qty = (re: RegExp) => plan.bom.filter((b) => re.test(b.name)).reduce((a, b) => a + b.quantity, 0);
  const fronts = project.panels.filter((p) => /drawer front/i.test(p.name)).length;
  const hingedDoors = leavesOf(project).filter((l) => l.role === "door" && !l.part.hinged).length;
  const slidingDoors = project.panels.filter((p) => p.name === "Sliding door").length;
  return { fronts, doors: hingedDoors + slidingDoors, cup: qty(/^Cup pulls$/), bar: qty(/^Cabinet bar pulls$/), plan };
}

/** Drawers and doors together. None of these is in the committed corpus. */
const BOTH = [
  "nightstand with 1 drawer and a door",
  "dresser with 3 drawers and 2 doors",
  "dresser with 9 drawers in 3 columns and 2 doors",
  "cabinet 30 wide 36 tall 18 deep with 2 doors and 3 drawers",
  "sideboard 72 wide 32 tall 18 deep with 4 drawers and 2 doors",
  "bathroom vanity 36 wide with 2 doors and 2 drawers",
  "kitchen island 54 wide 24 deep 36 tall with 3 drawers and 2 doors",
  "media console 60 wide with 2 doors and 1 drawer",
  "nightstand with a drawer and a door, oak",
];

describe("one pull per front, of the front's own type", () => {
  for (const prompt of BOTH) {
    it(prompt, () => {
      const c = count(prompt);
      assert.ok(c.fronts > 0 && c.doors > 0, `${prompt}: expected drawers and doors, got ${c.fronts} fronts / ${c.doors} doors`);
      assert.equal(c.cup, c.fronts, `${prompt}: one cup pull per drawer front`);
      assert.equal(c.bar, c.doors, `${prompt}: one bar pull per door, none for the drawers`);
    });
  }
});

describe("near-misses keep their pulls", () => {
  it("drawers only: one cup pull each, no bar pulls", () => {
    for (const prompt of ["dresser with 6 drawers", "nightstand with 2 drawers", "dresser 60 wide 34 tall 20 deep with 9 drawers in 3 columns"]) {
      const c = count(prompt);
      assert.ok(c.fronts > 0, prompt);
      assert.equal(c.cup, c.fronts, prompt);
      assert.equal(c.bar, 0, prompt);
    }
  });

  it("doors only: one bar pull each, no cup pulls", () => {
    for (const prompt of ["cabinet with 2 doors", "wall cabinet 30 wide with 2 doors", "storage cabinet 36 wide 72 tall with 2 doors"]) {
      const c = count(prompt);
      assert.ok(c.doors > 0, prompt);
      assert.equal(c.bar, c.doors, prompt);
      assert.equal(c.cup, 0, prompt);
    }
  });

  it("2 doors plus 3 drawers: 2 bar pulls and 3 cup pulls", () => {
    const c = count("cabinet with 2 doors and 3 drawers");
    assert.equal(c.fronts, 3);
    assert.equal(c.doors, 2);
    assert.equal(c.cup, 3);
    assert.equal(c.bar, 2);
  });

  it("a door with a knob typed: one pull for that door, not a second line", () => {
    for (const prompt of ["cabinet with a door with a knob", "cabinet with 2 doors and knobs"]) {
      const c = count(prompt);
      assert.ok(c.doors > 0, prompt);
      assert.equal(c.bar + c.cup, c.doors + c.fronts, prompt);
    }
  });

  it("the bar pull line does not claim the drawers", () => {
    const line = count("nightstand with 1 drawer and a door").plan.bom.find((b) => b.name === "Cabinet bar pulls");
    assert.ok(line);
    assert.doesNotMatch(line!.notes ?? "", /drawer/i);
  });
});
