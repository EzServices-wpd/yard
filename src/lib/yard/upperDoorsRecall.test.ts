/**
 * Upper doors over drawers, recall (split-X on #647). A clamp note may only say the height holds fewer drawers
 * when no narrower column split holds the ask; "lower/bottom drawers" and "drawers beneath" against upper doors
 * mean the drawers sit below them.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { checkBuild } from "./invariants.ts";
import { drawerBoxes } from "./hollowDrawers.ts";
import type { YardProject } from "./types.ts";

const doors = (p: YardProject) => p.panels.filter((x) => x.type === "door");
const fronts = (p: YardProject) => p.panels.filter((x) => /drawer front/i.test(x.name));

function build(q: string) {
  const p = generateFromPrompt(q);
  const plan = buildPlan(p);
  assert.deepEqual(checkBuild(p, q, plan).map((v) => v.msg), [], q);
  return p;
}

describe("upper doors over drawers: counts and order", () => {
  for (const [q, n] of [
    ["sideboard with upper doors and 6 drawers below", 6],
    ["sideboard 60 wide 18 tall with upper doors and 3 drawers below", 3],
    ["cabinet 60 wide 18 tall with upper doors and 5 drawers below", 5],
    ["dresser 60 wide 14 tall with upper doors and 5 drawers below", 5],
  ] as const) {
    it(q + " builds all " + n + " with no clamp note", () => {
      const p = build(q);
      assert.equal(fronts(p).length, n, q);
      assert.equal(drawerBoxes(p.panels).length, n, q);
      assert.ok(!(p.notes ?? []).some((x) => /This height fits/.test(x)), q + " " + JSON.stringify(p.notes));
      for (const b of drawerBoxes(p.panels)) assert.ok(b.size.height >= 3 - 1e-6, q);
    });
  }
  for (const q of [
    "sideboard with upper doors and 3 lower drawers",
    "sideboard with upper doors over drawers",
    "cabinet 3 drawers beneath upper doors",
    "pantry with upper doors and 3 lower drawers",
    "hutch with 2 upper doors and 3 lower drawers",
    "armoire upper doors lower drawers",
  ]) {
    it(q + " puts the drawers under the doors", () => {
      const p = build(q);
      const d = doors(p);
      const f = fronts(p);
      assert.ok(d.length >= 1 && f.length >= 1, q);
      const frontTop = Math.max(...f.map((x) => x.position.y + x.size.height));
      assert.ok(Math.min(...d.map((x) => x.position.y)) >= frontTop - 0.05, q + " doors sit above the drawers");
      assert.ok(!(p.notes ?? []).some((x) => /You asked for upper doors/.test(x)), q + " " + JSON.stringify(p.notes));
    });
  }
  it("a dresser's bottom drawers (no upper doors) is untouched", () => {
    const p = build("dresser with 3 bottom drawers");
    assert.equal(fronts(p).length, 3);
    assert.equal(doors(p).length, 0);
  });
  it("a clamp that stays says the count it built", () => {
    const q = "sideboard 12 tall 48 wide with upper doors and 12 drawers below";
    const p = build(q);
    const note = (p.notes ?? []).find((x) => /This height fits/.test(x)) ?? "";
    const m = note.match(/fits (\d+) drawer/);
    assert.ok(m, q + " " + JSON.stringify(p.notes));
    assert.equal(Number(m![1]), fronts(p).length);
  });
});
