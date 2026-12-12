/**
 * A double-sink ask is two sink bays however it is spelled. An unsized ask opens at a width that holds two sinks.
 * A door ask never grows a drawer bank. A false front fastens to the frame, never to a drawer box.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { drawerBoxes } from "./hollowDrawers.ts";

const build = (q: string) => {
  const p = generateFromPrompt(q);
  return { p, plan: buildPlan(p), doors: p.panels.filter((x) => x.type === "door"), boxes: drawerBoxes(p.panels) };
};
const sinkLeaves = (q: string) => new Set(build(q).doors.map((d) => d.name.split(" ").slice(0, 2).join(" ")).filter((n) => /^(Left|Right) sink$/.test(n))).size;

describe("double-sink spellings", () => {
  it("reads every spelling of two sinks as two sink bays", () => {
    for (const s of ["double bathroom vanity", "double bath vanity", "double-sink vanity", "two-sink vanity", "2-sink vanity", "double basin vanity", "two basin vanity", "dual basin vanity", "double bowl vanity", "his & hers vanity", "his/hers vanity", "vanity with two basins", "vanity with 2 bowls", "double sink vanity"]) {
      assert.equal(sinkLeaves(s + " 72 wide"), 2, s);
    }
  });
  it("leaves single sinks and other doubles alone", () => {
    for (const s of ["single sink vanity 72 wide", "one sink vanity 72 wide", "double door vanity 60 wide", "vanity mirror 30 wide", "double dresser 60 wide"]) {
      assert.equal(sinkLeaves(s), 0, s);
    }
  });
});

describe("unsized double-sink asks", () => {
  it("opens at a width that holds two sinks and says it was assumed", () => {
    for (const q of ["double sink vanity", "double vanity", "his and hers vanity", "double bathroom vanity"]) {
      const { p } = build(q);
      assert.equal(p.overall?.width, 60, q);
      assert.equal(sinkLeaves(q), 2, q);
      assert.match((p.notes ?? []).join(" "), /Assumed 60" wide/, q);
    }
    assert.equal(build("vanity").p.overall?.width, 36);
  });
});

describe("door asks on a double-sink vanity", () => {
  it("build doors only, with no invented drawer bank", () => {
    for (const q of ["double sink vanity 72 wide with doors only", "double sink vanity 72 wide with 4 doors", "double sink vanity 72 wide just doors"]) {
      const b = build(q);
      assert.equal(b.boxes.length, 0, q);
      assert.equal(b.doors.length, 4, q);
    }
    assert.equal(build("double sink vanity 72 wide").boxes.length, 3);
  });
});

describe("false fronts under the sinks", () => {
  it("fasten to the frame, not to a drawer box", () => {
    for (const q of ["double sink vanity 72 wide", "double sink vanity 60 wide with 2 drawers on the left", "double sink vanity 72 wide with 3 center drawers"]) {
      const steps = buildPlan(generateFromPrompt(q)).instructions.map((s) => s.title + " " + (s.description ?? ""));
      const fronts = steps.filter((s) => /^(?:Set|Fasten) the (?:Left|Right) false front/.test(s));
      assert.ok(fronts.length >= 2, q);
      for (const s of fronts) assert.doesNotMatch(s, /drawer side|inside the drawer/i, q + ": " + s.slice(0, 120));
    }
  });
});
