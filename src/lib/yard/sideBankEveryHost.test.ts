/**
 * "N drawers on each side" reaches every host, not just the ones with a door bay. Sink vanities put a bank at each end of the
 * sink bay, "each side" with no "on" is per bank, and a clamp note names the count that was really built.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { checkBuild } from "./invariants.ts";
import { drawerBoxes } from "./hollowDrawers.ts";
import type { Panel } from "./types.ts";

const fronts = (ps: Panel[]) => ps.filter((p) => /drawer front/i.test(p.name));
const mid = (p: Panel) => p.position.x + p.size.width / 2;

function agree(q: string) {
  const project = generateFromPrompt(q);
  const plan = buildPlan(project);
  const f = fronts(project.panels);
  const cx = (Math.min(...project.panels.map((p) => p.position.x)) + Math.max(...project.panels.map((p) => p.position.x + p.size.width))) / 2;
  const left = f.filter((p) => mid(p) < cx).length;
  const right = f.filter((p) => mid(p) > cx).length;
  const boxes = drawerBoxes(project.panels);
  const slides = plan.bom.filter((b) => /drawer slides/i.test(b.name)).reduce((n, b) => n + b.quantity, 0);
  const cut = (name: RegExp) => plan.cutList.filter((c) => name.test(c.name)).reduce((n, c) => n + c.quantity, 0);
  const steps = plan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  const notes = (project.notes ?? []).join("\n");
  return { project, plan, f, left, right, boxes, slides, cut, steps, notes };
}

describe("N drawers on each side on every host", () => {
  it("builds N in each bank on hosts with no door bay, and does not say it built what it did not", () => {
    for (const [q, each] of [
      ["credenza 72 wide with 3 drawers on each side", 3],
      ["cabinet 60 wide with 2 drawers on each side", 2],
      ["dresser 60 wide with 3 drawers per side", 3],
      ["tv stand 60 wide with 2 drawers a side", 2],
      ["bookcase 48 wide with 2 drawers on either side", 2],
      ["kitchen island 60 wide with 3 drawers on each side", 3],
    ] as const) {
      const { project, plan, f, left, right, boxes, slides, cut, steps, notes } = agree(q);
      assert.equal(f.length, each * 2, q);
      assert.equal(left, each, `${q} left`);
      assert.equal(right, each, `${q} right`);
      assert.equal(boxes.length, each * 2, q);
      assert.equal(slides, each * 2, q);
      assert.equal(cut(/drawer front/i), each * 2, q);
      assert.match(steps, new RegExp(`Build ${each * 2} drawers`), q);
      assert.doesNotMatch(notes, /You asked for [^.]*; this \w+ has \d+/, q);
      assert.ok(boxes.every((b) => b.size.height >= 3), q);
      assert.ok(!checkBuild(project, q, plan).some((v) => /asks for \d+ drawers/.test(v.msg)), q);
    }
  });

  it("reads 'each side' without 'on' as per bank", () => {
    for (const q of ["vanity 60 wide with 3 drawers each side", "desk 60 wide with 2 drawers each side", "credenza 72 wide with 2 drawers each side"]) {
      const n = Number(q.match(/with (\d)/)![1]);
      const { f, left, right } = agree(q);
      assert.equal(f.length, n * 2, q);
      assert.equal(left, n, q);
      assert.equal(right, n, q);
    }
  });

  it("puts a sink vanity's banks at both ends of the sink bay, not one stack of 2N", () => {
    for (const [q, each] of [
      ["vanity 60 wide 34 tall with 3 drawers on each side", 3],
      ["single sink vanity 48 wide with 2 drawers on each side", 2],
      ["vanity 60 wide 30 tall with 5 drawers on each side", 5],
    ] as const) {
      const { project, plan, f, left, right, boxes, slides } = agree(q);
      assert.equal(left, each, `${q} left`);
      assert.equal(right, each, `${q} right`);
      assert.equal(f.length, each * 2, q);
      assert.equal(slides, each * 2, q);
      assert.ok(boxes.every((b) => b.size.height >= 3), `${q} ${boxes.map((b) => b.size.height).join(",")}`);
      assert.deepEqual(checkBuild(project, q, plan).map((v) => v.msg), [], q);
    }
  });

  it("a clamp note names the count that was built on every host", () => {
    for (const q of [
      "credenza 72 wide 18 tall with 5 drawers on each side",
      "dresser 60 wide 20 tall with 6 drawers on each side",
      "vanity 60 wide 30 tall with 9 drawers on each side",
      "cabinet 48 wide 18 tall with 6 drawers on each side",
    ]) {
      const { project, plan, f, left, right, boxes, notes } = agree(q);
      const said = notes.match(/This height fits (\d+) drawers? in each bank, so (\d+) drawers? are built/);
      assert.ok(said, `${q}: ${notes}`);
      assert.equal(f.length, Number(said![2]), q);
      assert.equal(left, Number(said![1]), q);
      assert.equal(right, Number(said![1]), q);
      assert.ok(boxes.every((b) => b.size.height >= 3), q);
      assert.deepEqual(checkBuild(project, q, plan).map((v) => v.msg), [], q);
    }
  });

  it("keeps on both sides a split total", () => {
    const { f, left, right } = agree("credenza 72 wide with 4 drawers on both sides");
    assert.equal(f.length, 4);
    assert.equal(left, 2);
    assert.equal(right, 2);
  });
});
