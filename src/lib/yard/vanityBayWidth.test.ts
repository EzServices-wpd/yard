/**
 * Mixed door-and-drawer fronts: once the drawer bank is placed, the remaining opening is the door bay.
 * A wide vanity used to split drawers to both sides and leave two ~8" doors between 12 7/8" bay stiles,
 * and the door step then sited a pull on a 3/4" drawer side.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { checkBuild } from "./invariants.ts";
import type { Panel } from "./types.ts";

const doors = (ps: Panel[]) => ps.filter((p) => p.type === "door");
const fronts = (ps: Panel[]) => ps.filter((p) => /drawer front/i.test(p.name));
const mid = (p: Panel) => p.position.x + p.size.width / 2;

function build(q: string) {
  const project = generateFromPrompt(q);
  const plan = buildPlan(project);
  const text = plan.instructions.map((s) => s.description).join("\n");
  return { project, plan, text };
}

describe("drawer banks leave a real door bay", () => {
  it("a right-hand drawer bank and the doors share the full width", () => {
    for (const q of [
      "vanity 48 with 2 doors and 3 drawers on the right",
      "bathroom vanity 48 with 2 doors and 3 drawers on the right",
      "sink vanity 54 wide with 2 doors and 3 drawers on the right",
      "bathroom cabinet 48 with 2 doors and 3 drawers on the right",
      "cabinet 66 wide with 2 doors and 4 drawers on the right",
    ]) {
      const { project, plan, text } = build(q);
      const d = doors(project.panels);
      const f = fronts(project.panels);
      assert.equal(d.length, 2, q);
      assert.ok(f.length >= 3, q);
      assert.ok(d.every((leaf) => leaf.size.width >= 12), `${q}: ${d.map((leaf) => leaf.size.width).join(",")}`);
      assert.ok(f.every((front) => mid(front) > Math.max(...d.map((leaf) => leaf.position.x + leaf.size.width)) - 1), q);
      assert.doesNotMatch(text, /3\/4" × [^"]*drawer front/, q);
      assert.deepEqual(checkBuild(project, q, plan).map((v) => v.msg), [], q);
    }
  });

  it("left-side and both-sides banks keep door leaves wide enough to carry a pull", () => {
    for (const [q, side] of [
      ["bathroom vanity 48 wide with 2 doors and 3 drawers on the left", "left"],
      ["vanity 60 with 2 doors and 3 drawers on the left", "left"],
      ["bathroom vanity 72 wide with 2 doors and drawers on both sides", "both"],
      ["cabinet 48 with 1 door and 3 drawers on the left", "left"],
    ] as const) {
      const { project, plan, text } = build(q);
      const d = doors(project.panels);
      const f = fronts(project.panels);
      assert.ok(d.length >= 1 && f.length >= 2, q);
      assert.ok(d.every((leaf) => leaf.size.width >= 10), `${q}: ${d.map((leaf) => leaf.size.width).join(",")}`);
      if (side === "left") assert.ok(f.every((front) => mid(front) < Math.min(...d.map((leaf) => leaf.position.x)) + 1), q);
      if (side === "both") {
        const left = f.filter((front) => mid(front) < 0);
        const right = f.filter((front) => mid(front) > 0);
        assert.ok(left.length >= 1 && right.length >= 1, q);
        assert.ok(d.every((leaf) => leaf.position.x > Math.max(...left.map((front) => front.position.x + front.size.width)) - 1), q);
      }
      assert.doesNotMatch(text, /3\/4" × [^"]*drawer front/, q);
      assert.deepEqual(checkBuild(project, q, plan).map((v) => v.msg), [], q);
    }
  });

  it("a pure-door vanity and a pure-drawer vanity stay what they were", () => {
    const onlyDoors = generateFromPrompt("bathroom vanity 48 wide with 2 doors");
    const leaves = doors(onlyDoors.panels);
    assert.equal(leaves.length, 2);
    assert.equal(fronts(onlyDoors.panels).length, 0);
    assert.ok(leaves.every((leaf) => Math.abs(leaf.size.width - 23.375) < 0.02));
    const onlyDrawers = generateFromPrompt("bathroom vanity with 3 drawers");
    assert.equal(doors(onlyDrawers.panels).length, 0);
    assert.equal(fronts(onlyDrawers.panels).length, 3);
    const plan = buildPlan(onlyDrawers);
    assert.deepEqual(checkBuild(onlyDrawers, "bathroom vanity with 3 drawers", plan).map((v) => v.msg), []);
  });
});

describe("a side bank keeps the door bay a real cabinet", () => {
  const shelvesOf = (ps: Panel[]) => ps.filter((p) => p.type === "shelf");
  const dividers = (ps: Panel[]) => ps.filter((p) => p.type === "divider");
  const crosses = (a: Panel, b: Panel) =>
    Math.min(a.position.x + a.size.width, b.position.x + b.size.width) - Math.max(a.position.x, b.position.x) > 0.07 &&
    Math.min(a.position.y + a.size.height, b.position.y + b.size.height) - Math.max(a.position.y, b.position.y) > 0.07;

  it("typed and default shelves stay in the door bay and stop at the divider", () => {
    for (const q of [
      "cabinet 48 wide with 2 doors, 2 shelves and 3 drawers on the right",
      "pantry cabinet 36 wide 84 tall with 2 doors and 4 drawers on the left",
      "shoe cabinet 36 wide with 2 doors and 3 drawers on the right",
      "linen cabinet 48 wide with 2 doors and 3 drawers on the right",
    ]) {
      const { project, plan } = build(q);
      const s = shelvesOf(project.panels);
      assert.ok(s.length >= 1, q);
      assert.ok(!(project.notes ?? []).some((n) => /built without/.test(n)), q);
      for (const sh of s) for (const d of dividers(project.panels)) assert.ok(!crosses(sh, d), `${q}: ${sh.name} x ${d.name}`);
      assert.deepEqual(checkBuild(project, q, plan).map((v) => v.msg), [], q);
    }
  });

  it("a wide carcase drops its equal-bay dividers out of the drawer bank and keeps every span", () => {
    for (const q of [
      "cabinet 84 wide with 2 doors and 3 drawers on the left",
      "credenza 60 wide with 2 doors and 3 drawers on the right",
      "credenza 96 wide with 2 doors and 4 drawers on the right",
      "cabinet 48 wide from 1/2 inch plywood with 2 doors and 3 drawers on the right",
    ]) {
      const { project, plan } = build(q);
      const f = fronts(project.panels);
      const lo = Math.min(...f.map((p) => p.position.x));
      const hi = Math.max(...f.map((p) => p.position.x + p.size.width));
      for (const d of dividers(project.panels)) assert.ok(d.position.x + d.size.width <= lo + 0.8 || d.position.x >= hi - 0.8, `${q}: ${d.name}`);
      assert.deepEqual(checkBuild(project, q, plan).map((v) => v.msg).filter((m) => /spans/.test(m)), [], q);
    }
  });

  it("an opening too narrow for a bank beside the doors never builds strip doors", () => {
    for (const q of [
      "bathroom vanity 24 wide with 1 door and 4 drawers on both sides",
      "vanity 30 wide with 2 doors and 4 drawers on both sides",
      "cabinet 30 wide with 4 doors and 3 drawers on the left",
      "cabinet 30 wide with 3 doors and drawers on both sides",
    ]) {
      const d = doors(generateFromPrompt(q).panels);
      assert.ok(d.length >= 1, q);
      assert.ok(d.every((leaf) => leaf.size.width >= 6), `${q}: ${d.map((leaf) => leaf.size.width).join(",")}`);
    }
  });
});
