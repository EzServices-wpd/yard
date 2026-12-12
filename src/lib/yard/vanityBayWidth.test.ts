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
