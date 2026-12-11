/**
 * Row 840 class: a class template step that installs a list of parts is written only when the build has those parts.
 *
 * The nightstand, island and lid-chest templates used to print a stand-in name when their own part list was empty
 * ("Shelf.", "Middle shelf.", "Sides, back, front, and bottom.") and tell the builder to glue in a shelf, or stand a
 * box, that the cut list does not have. "nightstand 20x24x16 with 3 drawers" had a "Glue in the shelf" step and the
 * line "One drawer over an open shelf" with three drawers and no shelf.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

/** The stand-in names the three templates printed when their part list was empty. */
const STAND_INS = [/^Shelf\.(?:\s|$)/, /^Middle shelf\.(?:\s|$)/, /^Sides, back, front, and bottom\./];

function plan(prompt: string) {
  const project = generateFromPrompt(prompt);
  return { project, plan: buildPlan(project) };
}

function shelfCount(prompt: string) {
  return generateFromPrompt(prompt).panels.filter((p) => p.type === "shelf").length;
}

/** Prompts that reach the three templates. None of the new ones is in the committed corpus. */
const NIGHTSTANDS = [
  "nightstand 20x24x16 with 3 drawers",
  "nightstand with 2 drawers",
  "nightstand with 3 drawers",
  "nightstand with 4 drawers 22 wide",
  "bedside table with 2 drawers",
  "nightstand 24 wide 26 tall 18 deep with 2 drawers",
  "oak nightstand with 3 drawers",
  "nightstand",
  "nightstand with drawer",
  "bedside table with a drawer and a shelf",
];
const ISLANDS = [
  "small rolling kitchen island with drawer 33 wide 25 deep 36 tall",
  "rolling kitchen island with a drawer",
  "kitchen island 48 wide 24 deep 36 tall with 2 drawers",
  "kitchen island",
];
const CHESTS = ["jewelry box", "jewelry box 12 inches wide", "keepsake box with a hinged lid", "toy chest", "blanket chest", "toy chest with lift-off lid"];

describe("a template step names only parts on the cut list (row 840)", () => {
  for (const prompt of [...NIGHTSTANDS, ...ISLANDS, ...CHESTS]) {
    it(prompt, () => {
      const { project, plan: p } = plan(prompt);
      const shelves = project.panels.filter((x) => x.type === "shelf").length;
      for (const step of p.instructions) {
        const text = String(step.description ?? "");
        for (const re of STAND_INS) assert.doesNotMatch(text, re, `step ${step.step} "${step.title}" prints a stand-in part`);
        if (/^Glue in the (?:middle )?shelf$/i.test(step.title ?? "")) assert.ok(shelves > 0, `step ${step.step} glues in a shelf the build does not have`);
        if (/^Stand the main box/i.test(step.title ?? "")) assert.ok((step.partsUsed ?? []).length > 0, `step ${step.step} stands a box with no parts`);
      }
    });
  }
});

describe("the nightstand layout line matches what is built", () => {
  it("nightstand 20x24x16 with 3 drawers: no shelf step, no one-drawer line", () => {
    const { project, plan: p } = plan("nightstand 20x24x16 with 3 drawers");
    assert.equal(project.panels.filter((x) => x.type === "shelf").length, 0);
    const text = JSON.stringify(p.instructions);
    assert.doesNotMatch(text, /One drawer over an open shelf/);
    assert.doesNotMatch(text, /Glue in the shelf/);
    assert.match(text, /Build 3 drawers/);
  });

  it("a one-drawer nightstand with its shelf keeps the line and the shelf step", () => {
    assert.ok(shelfCount("nightstand") > 0);
    const text = JSON.stringify(plan("nightstand").plan.instructions);
    assert.match(text, /One drawer over an open shelf/);
    assert.match(text, /Glue in the shelf/);
  });

  it("steps stay numbered 1..n after a step is left out", () => {
    for (const prompt of ["nightstand with 3 drawers", "small rolling kitchen island with drawer 33 wide 25 deep 36 tall", "jewelry box"]) {
      const steps = plan(prompt).plan.instructions;
      assert.deepEqual(steps.map((s) => s.step), steps.map((_, k) => k + 1), prompt);
    }
  });
});
