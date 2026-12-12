/**
 * Per-bank drawer counts. "N drawers on each side" (also "per side", "a side", "on either side")
 * is N drawers in the left bank and N in the right (2N). "N drawers on both sides" is a total of N
 * split across the banks. One named side stays N. A stack that would crush under a 3" drawer box
 * is clamped per bank, and the note says how many fit.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { checkBuild } from "./invariants.ts";
import { drawerBoxes } from "./hollowDrawers.ts";
import type { Panel } from "./types.ts";

const fronts = (ps: Panel[]) => ps.filter((p) => /drawer front/i.test(p.name));
const doors = (ps: Panel[]) => ps.filter((p) => p.type === "door");
const mid = (p: Panel) => p.position.x + p.size.width / 2;

function banks(ps: Panel[]) {
  const f = fronts(ps);
  const left = f.filter((p) => mid(p) < 0);
  const right = f.filter((p) => mid(p) > 0);
  return { f, left, right };
}

function agree(q: string) {
  const project = generateFromPrompt(q);
  const plan = buildPlan(project);
  const boxes = drawerBoxes(project.panels);
  const f = fronts(project.panels);
  const slides = plan.bom.filter((b) => /drawer slides/i.test(b.name)).reduce((n, b) => n + b.quantity, 0);
  const cut = (name: RegExp) => plan.cutList.filter((c) => name.test(c.name)).reduce((n, c) => n + c.quantity, 0);
  const steps = plan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  const notes = (project.notes ?? []).join("\n");
  return { project, plan, boxes, f, slides, cut, steps, notes };
}

describe("N drawers on each side is N per bank", () => {
  it("builds 2N fronts, boxes, slides, cuts and steps, and does not claim the ask was N", () => {
    for (const [q, each, doorN] of [
      ["vanity 60 wide with 2 doors and 4 drawers on each side", 4, 2],
      ["vanity 48 wide with 2 doors and 2 drawers on each side", 2, 2],
      ["cabinet 60 wide with 2 doors and 3 drawers on each side", 3, 2],
      ["credenza 72 wide with 2 doors and 3 drawers per side", 3, 2],
      ["desk 60 wide with 3 drawers on each side", 3, 0],
      ["vanity 72 wide with 2 doors and four drawers per side", 4, 2],
      ["cabinet 66 wide with 2 doors and 2 drawers on either side", 2, 2],
      ["credenza 84 wide with 2 doors and 2 drawers a side", 2, 2],
      ["bathroom vanity 60 wide with 2 doors and 4 drawers on each side", 4, 2],
    ] as const) {
      const { project, plan, boxes, f, slides, cut, steps, notes } = agree(q);
      const { left, right } = banks(project.panels);
      assert.equal(f.length, each * 2, q);
      assert.equal(left.length, each, `${q} left`);
      assert.equal(right.length, each, `${q} right`);
      assert.equal(boxes.length, each * 2, `${q} boxes`);
      assert.equal(doors(project.panels).length, doorN, `${q} doors`);
      assert.ok(f.every((p) => p.size.height >= 3), `${q} heights ${f.map((p) => p.size.height).join(",")}`);
      assert.equal(slides, each * 2, `${q} slides`);
      assert.equal(cut(/drawer front/i), each * 2, `${q} cut fronts`);
      assert.equal(cut(/^drawer side$/i), each * 4, `${q} cut sides`);
      assert.equal(cut(/drawer bottom/i), each * 2, `${q} cut bottoms`);
      assert.match(steps, new RegExp(`Build ${each * 2} drawers`), q);
      assert.match(steps, new RegExp(`Hang ${each * 2} drawers`), q);
      assert.doesNotMatch(notes, new RegExp(`You asked for ${each} drawers; this \\w+ has ${each * 2}`), q);
      assert.deepEqual(checkBuild(project, q, plan).map((v) => v.msg), [], q);
    }
  });

  it("keeps on both sides as a total split, and one named side as that many", () => {
    for (const [q, leftN, rightN] of [
      ["vanity 60 wide with 2 doors and 4 drawers on both sides", 2, 2],
      ["desk 60 wide with 4 drawers on both sides", 2, 2],
      ["vanity 60 wide with 2 doors and 3 drawers on the right", 0, 3],
    ] as const) {
      const { project, plan, boxes, slides, notes } = agree(q);
      const { left, right, f } = banks(project.panels);
      assert.equal(left.length, leftN, q);
      assert.equal(right.length, rightN, q);
      assert.equal(f.length, leftN + rightN, q);
      assert.equal(boxes.length, f.length, q);
      assert.equal(slides, f.length, q);
      assert.doesNotMatch(notes, /You asked for \d+ drawers; this \w+ has \d+/, q);
      assert.deepEqual(checkBuild(project, q, plan).map((v) => v.msg), [], q);
    }
  });

  it("clamps a short box per bank and says how many fit", () => {
    const q = "vanity 60 wide 20 tall with 2 doors and 6 drawers on each side";
    const { project, plan, boxes, f, slides, cut, steps, notes } = agree(q);
    const { left, right } = banks(project.panels);
    const said = notes.match(/This height fits (\d+) drawers? in each bank, so (\d+) drawers? are built/);
    assert.ok(said, notes);
    const fit = Number(said![1]);
    const built = Number(said![2]);
    assert.ok(fit >= 1 && fit < 6, `fit ${fit}`);
    assert.equal(built, fit * 2);
    assert.equal(left.length, fit);
    assert.equal(right.length, fit);
    assert.equal(f.length, built);
    assert.equal(boxes.length, built);
    assert.equal(slides, built);
    assert.equal(cut(/drawer front/i), built);
    assert.equal(cut(/^drawer side$/i), built * 2);
    assert.match(notes, /You asked for 6 drawers on each side/);
    assert.doesNotMatch(notes, /You asked for \d+ drawers; this \w+ has \d+/);
    assert.ok(project.panels.every((p) => p.size.width > 0 && p.size.height > 0 && p.size.depth > 0));
    assert.ok(f.every((p) => p.size.height >= 3), f.map((p) => p.size.height).join(","));
    assert.match(steps, new RegExp(`Build ${built} drawers`));
    assert.deepEqual(checkBuild(project, q, plan).map((v) => v.msg), [], q);
  });
});
