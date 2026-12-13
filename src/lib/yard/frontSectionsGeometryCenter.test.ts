/**
 * Front sections: geometry under upper doors, and center drawer banks (#656).
 * - A loaded top's center support stops at a shelf's front rail instead of running into it (I26).
 * - An "Upper bottom" over an open lower section stands on a lower divider, never a free span (I7).
 * - "middle drawers and side doors" is a center bank; a typed center count is the bank; a door bay's shelf is not a typed bay;
 *   too narrow for real doors beside a bank, the drawers stay and the note says why; a single sink keeps its middle bay.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { checkBuild } from "./invariants.ts";
import type { Panel, YardProject } from "./types.ts";

const fronts = (p: YardProject) => p.panels.filter((x) => /drawer front/i.test(x.name));
const doors = (p: YardProject) => p.panels.filter((x) => x.type === "door");
const mid = (x: Panel) => x.position.x + x.size.width / 2;
const hits = (a: Panel, b: Panel) =>
  (["x", "y", "z"] as const).every((k) => {
    const s = k === "x" ? "width" : k === "y" ? "height" : "depth";
    return Math.min(a.position[k] + a.size[s], b.position[k] + b.size[s]) - Math.max(a.position[k], b.position[k]) > 0.02;
  });

function build(q: string, ignore: RegExp = /^$/) {
  const p = generateFromPrompt(q);
  const v = checkBuild(p, q, buildPlan(p)).map((x) => x.id + " " + x.msg).filter((m) => !ignore.test(m));
  assert.deepEqual(v, [], q);
  return p;
}

describe("a center support under a loaded top stops at a shelf's front rail (I26)", () => {
  for (const q of ["tv stand 42x16x30 with upper doors over drawers", "entertainment center 42x16x30 with doors above 3 drawers", "garage wall cabinet no doors 48 wide 30 tall 12 deep", "cubby shelf 48x36", "open wall cabinet 44x12x30 with no doors"]) {
    it(q, () => {
      const p = build(q, /^I42 /);
      const rails = p.panels.filter((x) => /^Front rail\b/.test(x.name));
      const supports = p.panels.filter((x) => /^Center support\b/.test(x.name));
      assert.ok(supports.length > 0, q + " keeps its supports");
      for (const s of supports) for (const r of rails) assert.ok(!hits(s, r), q + ": " + s.name + " runs into " + r.name);
    });
  }
});

describe("an upper bottom over an open lower section stands on a divider (I7)", () => {
  for (const q of ["vanity 42x20x72 with upper doors", "vanity 42x20x78 with upper doors", "hutch 60x22x60 with upper doors", "hutch 54x20x66 with upper doors", "hutch 60 wide with upper doors and 3 drawers", "hutch 48 wide with upper doors and 2 drawers"]) {
    it(q, () => {
      const p = build(q);
      const floor = p.panels.find((x) => x.name === "Upper bottom")!;
      assert.ok(floor, q + " has an upper section");
      const under = p.panels.find((x) => x.name === "Lower divider");
      assert.ok(under && Math.abs(under.position.y + under.size.height - floor.position.y) < 0.05, q + " lower divider meets the upper bottom");
      assert.ok(fronts(p).every((f) => !hits(f, under!)), q + " divider clears the drawers");
    });
  }
});

describe("center drawer banks", () => {
  const centered = (q: string, n: number | null) => {
    const p = build(q);
    const f = fronts(p);
    if (n != null) assert.equal(f.length, n, q + " drawer count");
    assert.ok(f.length >= 1 && f.every((x) => Math.abs(mid(x)) < 1), q + " drawers in the middle");
    assert.ok(doors(p).some((d) => mid(d) < -6) && doors(p).some((d) => mid(d) > 6), q + " a door on each side");
    assert.deepEqual((p.notes ?? []).filter((x) => /You asked for|cannot/.test(x)), [], q);
    return p;
  };
  for (const q of ["buffet 60x18x36 with middle drawers and side doors", "credenza 66x18x30 with middle drawers and doors on the sides", "sideboard 54x16x32 with center drawers and side doors", "cabinet 48x16x34 with drawers in the middle and doors on both ends"]) {
    it(q + " is doors, drawers, doors", () => centered(q, null));
  }
  for (const [q, n] of [["sideboard 60 wide with 2 center drawers and doors on each side", 2], ["buffet 66x18x34 with 4 center drawers and doors on each side", 4], ["credenza 60x18x30 with three drawers in the middle and doors on each side", 3]] as const) {
    it(q + " builds the typed " + n, () => centered(q, n));
  }
  it("a shelf in each door bay is not a typed bay count", () => {
    for (const q of ["tv stand 72x16x30 with drawers in the center, doors on each side, and a shelf in each door bay", "tv stand 66x16x28 with drawers in the middle, doors on each side, and a shelf in each door bay"]) {
      const p = centered(q, null);
      const shelves = p.panels.filter((x) => x.type === "shelf");
      assert.ok(shelves.some((s) => mid(s) < -6) && shelves.some((s) => mid(s) > 6), q + " shelves in both door bays");
    }
  });
  it("too narrow for real doors beside a bank, the drawers stay and the note says why", () => {
    for (const q of ["cabinet 24 wide with center drawers and doors on each side", "cabinet 20x16x30 with middle drawers and side doors"]) {
      const p = build(q);
      assert.ok(fronts(p).length >= 1, q + " keeps its drawers");
      for (const d of doors(p)) assert.ok(d.size.width >= 9, q + " " + d.name + " is a real door, not a " + d.size.width + "\" strip");
      assert.ok((p.notes ?? []).some((x) => /cannot fit a drawer bank between two real doors/.test(x)), q + " says why");
    }
  });
  it("a single-sink vanity keeps its sink bay and says so; a double sink puts the drawers between the sinks", () => {
    for (const q of ["vanity 60x21x34 with center drawers and doors on each side", "bathroom vanity 48 wide with drawers in the middle and doors on each side"]) {
      const p = build(q);
      assert.ok(fronts(p).length >= 1, q);
      assert.ok((p.notes ?? []).some((x) => /You asked for drawers in the middle\. The sink sits over the middle bay/.test(x)), q + " says the sink keeps the middle");
    }
    const two = build("double sink vanity 60x21x34 with center drawers and doors on each side");
    assert.ok(fronts(two).length >= 1 && fronts(two).every((x) => Math.abs(mid(x)) < 1), "double sink center drawers");
  });
  it("one drawer is one drawer in the Buy note", () => {
    for (const q of ["nightstand with 1 drawer", "side table 20x16x24 with a drawer"]) {
      const plan = buildPlan(generateFromPrompt(q));
      const said = plan.bom.map((b) => b.notes ?? "").join(" ");
      assert.ok(!/\b1 drawers\b/.test(said), q + ": " + said);
    }
  });
});
