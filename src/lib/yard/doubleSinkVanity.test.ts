/**
 * A double-sink vanity is two sink bays. "double", "dual", "two sink", and "his and hers"
 * are the same ask. A width that cannot hold two standard bays stays one sink and says so.
 * A single sink, including drawers on each side of one bay, stays the build it already was.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { checkBuild } from "./invariants.ts";
import { drawerBoxes } from "./hollowDrawers.ts";
import type { Panel, YardProject } from "./types.ts";

const doors = (ps: Panel[]) => ps.filter((p) => p.type === "door").sort((a, b) => a.position.x - b.position.x);
const fronts = (ps: Panel[]) => ps.filter((p) => /\bdrawer front\b/i.test(p.name));
const aprons = (ps: Panel[]) => ps.filter((p) => /false front|sink apron/i.test(p.name));
const mid = (p: Panel) => p.position.x + p.size.width / 2;

function groups(leaves: Panel[]): Panel[][] {
  const by = new Map<string, Panel[]>();
  for (const leaf of leaves) {
    const key = /^(left|right) sink\b/i.test(leaf.name) ? leaf.name.split(" ").slice(0, 2).join(" ").toLowerCase() : "one";
    const g = by.get(key) ?? [];
    g.push(leaf);
    by.set(key, g);
  }
  return [...by.values()];
}

function overlapX(a: Panel, x0: number, x1: number) {
  return Math.min(a.position.x + a.size.width, x1) - Math.max(a.position.x, x0);
}

function faceOverlap(a: Panel, b: Panel) {
  const ox = Math.min(a.position.x + a.size.width, b.position.x + b.size.width) - Math.max(a.position.x, b.position.x);
  const oy = Math.min(a.position.y + a.size.height, b.position.y + b.size.height) - Math.max(a.position.y, b.position.y);
  return ox > 0.05 && oy > 0.05;
}

function span(group: Panel[]) {
  return [Math.min(...group.map((p) => p.position.x)), Math.max(...group.map((p) => p.position.x + p.size.width))] as const;
}

function agree(q: string) {
  const project = generateFromPrompt(q);
  const plan = buildPlan(project);
  const buy = Math.round(plan.bom.reduce((t, b) => t + (b.estimatedCost ?? 0), 0) * 100) / 100;
  const leaves = doors(project.panels);
  const bays = groups(leaves);
  const notes = (project.notes ?? []).join("\n");
  const steps = plan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  return { project, plan, buy, leaves, bays, notes, steps, fronts: fronts(project.panels), boxes: drawerBoxes(project.panels), aprons: aprons(project.panels) };
}

function positive(project: YardProject) {
  for (const p of project.panels) {
    assert.ok(p.size.width > 0 && p.size.height > 0 && p.size.depth > 0, `${p.name} ${p.size.width}×${p.size.height}×${p.size.depth}`);
  }
}

function twoBays(q: string, leafMin = 10.5) {
  const got = agree(q);
  assert.equal(got.bays.length, 2, `${q}: ${got.bays.map((g) => g.length).join("+")} door groups`);
  for (const bay of got.bays) {
    assert.equal(bay.length, 2, q);
    assert.ok(bay.every((leaf) => leaf.size.width + 1e-6 >= leafMin), `${q}: ${bay.map((leaf) => leaf.size.width).join(",")}`);
  }
  assert.equal(got.aprons.length, 2, `${q}: ${got.aprons.map((p) => p.name).join(", ")}`);
  const [left, right] = got.bays;
  const [l0, l1] = span(left);
  const [r0, r1] = span(right);
  assert.ok(l1 <= r0 + 0.02, `${q}: door leaves overlap`);
  assert.ok(got.project.panels.some((p) => /stile|divider/i.test(p.name) && p.position.x > l0 && p.position.x < r1 && p.position.x < r0 + 0.4 && p.position.x + p.size.width > l1 - 0.4), `${q}: no divider between the sink bays`);
  const over = (apron: Panel, x0: number, x1: number) => overlapX(apron, x0, x1);
  assert.equal(got.aprons.filter((a) => over(a, l0, l1) > 4 && over(a, r0, r1) < 1).length, 1, q);
  assert.equal(got.aprons.filter((a) => over(a, r0, r1) > 4 && over(a, l0, l1) < 1).length, 1, q);
  for (const box of got.boxes) assert.ok(overlapX(box, l0, l1) <= 0.05 && overlapX(box, r0, r1) <= 0.05, `${q}: ${box.name} in a sink bay`);
  for (const leaf of got.leaves) for (const front of got.fronts) assert.ok(!faceOverlap(leaf, front), `${q}: ${leaf.name} over ${front.name}`);
  for (const box of got.boxes) assert.ok(box.size.height >= 3 - 1e-6 && box.size.width >= 3 - 1e-6, `${q}: ${box.name} ${box.size.width}×${box.size.height}`);
  assert.equal(got.project.fitted?.unit?.kneeW, undefined, q);
  assert.ok(Math.abs(got.buy - got.plan.totals.estCostUsd) < 0.02, q);
  assert.deepEqual(checkBuild(got.project, q, got.plan).map((v) => v.msg), [], q);
  const slides = got.plan.bom.filter((b) => /drawer slides/i.test(b.name)).reduce((n, b) => n + b.quantity, 0);
  assert.equal(slides, got.boxes.length, q);
  const hinge = got.plan.bom.find((b) => /concealed cabinet hinges/i.test(b.name));
  assert.equal(hinge?.quantity, got.leaves.length, `${q}: hinge pairs`);
  assert.match(hinge?.notes ?? "", new RegExp(`${got.leaves.length * 2} hinges`), q);
  assert.ok(got.plan.bom.some((b) => /pull/i.test(b.name)), q);
  const cutDoors = got.plan.cutList.filter((c) => /sink .*door|^door\b|left door|right door/i.test(c.name)).reduce((n, c) => n + c.quantity, 0);
  assert.equal(cutDoors, got.leaves.length, `${q}: cut ${got.plan.cutList.filter((c) => /door/i.test(c.name)).map((c) => `${c.name}×${c.quantity}`).join(", ")}`);
  assert.match(got.steps, /door/i, q);
  positive(got.project);
  return got;
}

describe("double-sink vanities build two sink bays", () => {
  it("builds two door pairs, two aprons, and a center divider or drawer bank", () => {
    for (const q of ["double sink vanity 60 wide", "two sink bathroom vanity 60 wide", "dual sink vanity 66 wide"]) {
      const got = twoBays(q);
      const [l0, l1] = span(got.bays[0]);
      const [r0] = span(got.bays[1]);
      const between = got.project.panels.some((p) => p.position.x < r0 + 0.05 && p.position.x + p.size.width > l1 - 0.05 && /stile|divider|drawer/i.test(p.name));
      assert.ok(between, q);
      assert.doesNotMatch(got.notes, /fits one sink/i, q);
    }
  });

  it("puts a center drawer bank between the sink bays when the width or the ask calls for it", () => {
    for (const [q, n] of [
      ["double sink vanity 72 wide with 3 center drawers", 3],
      ["double vanity 72 wide", 3],
      ["his and hers vanity 72 wide", 3],
    ] as const) {
      const got = twoBays(q);
      const [l1] = [span(got.bays[0])[1]];
      const [r0] = span(got.bays[1]);
      const center = got.fronts.filter((f) => mid(f) > l1 && mid(f) < r0);
      assert.equal(center.length, n, `${q}: ${got.fronts.map((f) => f.name).join(", ")}`);
      assert.equal(got.boxes.length, n, q);
      assert.doesNotMatch(got.notes, /fits one sink/i, q);
    }
  });

  it("keeps N drawers in each side bank and still opens two sink bays", () => {
    const q = "double sink vanity 72 wide with 3 drawers on each side";
    const got = twoBays(q);
    const leftEdge = span(got.bays[0])[0];
    const rightEdge = span(got.bays[1])[1];
    const left = got.fronts.filter((f) => mid(f) < leftEdge);
    const right = got.fronts.filter((f) => mid(f) > rightEdge);
    assert.equal(left.length, 3, q);
    assert.equal(right.length, 3, q);
    assert.equal(got.boxes.length, 6, q);
  });

  it("says so when the width only fits one sink, and does not crush the doors", () => {
    const q = "double sink vanity 36 wide";
    const got = agree(q);
    assert.equal(got.bays.length, 1, q);
    assert.equal(got.leaves.length, 2, q);
    assert.ok(got.leaves.every((leaf) => leaf.size.width >= 6), got.leaves.map((leaf) => leaf.size.width).join(","));
    assert.match(got.notes, /you asked for two sinks/i, got.notes);
    assert.match(got.notes, /fits one sink/i, got.notes);
    assert.equal(got.project.overall.width, 36);
    assert.equal(got.plan.totals.estCostUsd, 107.82);
    assert.equal(got.plan.totals.pieces, 11);
    assert.ok(Math.abs(got.buy - got.plan.totals.estCostUsd) < 0.02);
    assert.deepEqual(checkBuild(got.project, q, got.plan).map((v) => v.msg), []);
    positive(got.project);
  });
});

describe("single-sink vanities stay single-sink", () => {
  it("keeps one pair of doors on a single sink", () => {
    for (const q of ["single sink vanity 60 wide", "bathroom vanity 60 wide"]) {
      const got = agree(q);
      assert.equal(got.bays.length, 1, q);
      assert.equal(got.leaves.length, 2, q);
      assert.ok(got.leaves.every((leaf) => Math.abs(leaf.size.width - 29.375) < 0.02), `${q}: ${got.leaves.map((leaf) => leaf.size.width).join(",")}`);
      assert.equal(got.fronts.length, 0, q);
      assert.equal(got.project.fitted?.unit?.kneeW, undefined, q);
      assert.equal(got.plan.totals.estCostUsd, 146.25, q);
      assert.equal(got.plan.totals.pieces, 15, q);
      assert.doesNotMatch(got.notes, /two sinks|fits one sink|two sink bays/i, q);
      assert.deepEqual(checkBuild(got.project, q, got.plan).map((v) => v.msg), [], q);
    }
  });

  it("keeps drawers on each side of one sink bay", () => {
    const sided = agree("vanity 60 wide with 2 doors and 4 drawers on each side");
    assert.equal(sided.leaves.length, 2);
    assert.equal(sided.bays.length, 1);
    assert.equal(sided.fronts.length, 8);
    const cx = 0;
    assert.equal(sided.fronts.filter((f) => mid(f) < cx).length, 4);
    assert.equal(sided.fronts.filter((f) => mid(f) > cx).length, 4);
    assert.equal(sided.plan.totals.estCostUsd, 366.99);
    assert.deepEqual(checkBuild(sided.project, "vanity 60 wide with 2 doors and 4 drawers on each side", sided.plan).map((v) => v.msg), []);

    for (const [q, each] of [
      ["vanity 60 wide 34 tall with 3 drawers on each side", 3],
      ["single sink vanity 48 wide with 2 drawers on each side", 2],
    ] as const) {
      const got = agree(q);
      assert.equal(got.leaves.length, 0, q);
      assert.equal(got.fronts.length, each * 2, q);
      const cx = (Math.min(...got.project.panels.map((p) => p.position.x)) + Math.max(...got.project.panels.map((p) => p.position.x + p.size.width))) / 2;
      assert.equal(got.fronts.filter((f) => mid(f) < cx).length, each, q);
      assert.equal(got.fronts.filter((f) => mid(f) > cx).length, each, q);
      assert.doesNotMatch(got.notes, /two sinks|fits one sink/i, q);
      assert.deepEqual(checkBuild(got.project, q, got.plan).map((v) => v.msg), [], q);
    }
  });
});
