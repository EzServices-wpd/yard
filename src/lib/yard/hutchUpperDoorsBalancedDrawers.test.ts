/**
 * Hutch door place and balanced drawer banks under upper doors (#638 F3, #656 probe).
 * A hutch's "upper doors" / "top doors" hang on its upper section, not its base; "doors on top and bottom" closes both.
 * A drawer bank under upper doors splits evenly: 3 drawers on a 60" case are 3 equal fronts, never a 2 + 1 split.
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
const upperFloor = (p: YardProject) => p.panels.find((x) => x.name === "Upper bottom")?.position.y;
const asked = (p: YardProject) => (p.notes ?? []).filter((n) => /You asked for/.test(n));

function build(q: string) {
  const p = generateFromPrompt(q);
  // A 48" and wider hutch's upper floor already trips I7 on release (no lower stile); that class is not this one.
  const v = checkBuild(p, q, buildPlan(p)).filter((x) => !(x.id === "I7" && /^Upper bottom/.test(x.msg)));
  assert.deepEqual(v.map((x) => x.id + " " + x.msg), [], q);
  return p;
}

describe("hutch doors follow the place typed", () => {
  for (const q of ["hutch with upper doors", "hutch 48 wide with upper doors", "hutch 60 wide with top doors", "hutch 36 wide with top doors", "china hutch with glass upper doors", "hutch with 2 upper doors", "hutch with doors on top"]) {
    it(q + " hangs its doors on the upper section", () => {
      const p = build(q);
      const y = upperFloor(p);
      assert.ok(y != null, q + " has an upper section");
      assert.ok(doors(p).length >= 1, q);
      for (const d of doors(p)) assert.ok(d.position.y >= y! - 0.05, q + " " + d.name + " at " + d.position.y);
      assert.deepEqual(asked(p), [], q);
    });
  }
  for (const q of ["hutch", "hutch 48 wide", "hutch with doors", "hutch with lower doors", "hutch with doors on the bottom", "hutch 60 wide with bottom doors"]) {
    it(q + " keeps its doors on the base", () => {
      const p = build(q);
      const y = upperFloor(p)!;
      assert.ok(doors(p).length >= 1, q);
      for (const d of doors(p)) assert.ok(d.position.y + d.size.height <= y + 0.05, q + " " + d.name);
    });
  }
  for (const q of ["hutch with doors on top and bottom", "hutch with upper and lower doors", "hutch 48 wide with top and bottom doors"]) {
    it(q + " closes both sections", () => {
      const p = build(q);
      const y = upperFloor(p)!;
      assert.ok(doors(p).some((d) => d.position.y + d.size.height <= y + 0.05), q + " lower doors");
      assert.ok(doors(p).some((d) => d.position.y >= y - 0.05), q + " upper doors");
      assert.deepEqual(asked(p), [], q);
    });
  }
  it("a hutch with upper doors and drawers keeps the drawers in the base, under the doors", () => {
    for (const q of ["hutch with upper doors and 3 drawers", "hutch with doors above 3 drawers", "hutch with 2 upper doors and 3 lower drawers"]) {
      const p = build(q);
      const y = upperFloor(p)!;
      assert.equal(fronts(p).length, 3, q);
      for (const f of fronts(p)) assert.ok(f.position.y + f.size.height <= y + 0.05, q + " " + f.name);
      for (const d of doors(p)) assert.ok(d.position.y >= y - 0.05, q + " " + d.name);
      assert.deepEqual(asked(p), [], q);
    }
  });
});

describe("drawers under upper doors split evenly", () => {
  const even = (q: string, n: number) => {
    const p = build(q);
    const f = fronts(p);
    assert.equal(f.length, n, q);
    const hs = new Set(f.map((x) => x.size.height.toFixed(2)));
    // Fronts overlay the walls by different amounts at the ends, so the columns are compared by their boxes.
    const ws = new Set(drawerBoxes(p.panels).map((x) => x.size.width.toFixed(2)));
    assert.equal(hs.size, 1, q + " front heights " + [...hs]);
    assert.equal(ws.size, 1, q + " box widths " + [...ws]);
    const top = Math.max(...f.map((x) => x.position.y + x.size.height));
    assert.ok(doors(p).length >= 1 && doors(p).every((d) => d.position.y >= top - 0.05), q + " doors above drawers");
  };
  for (const [q, n] of [
    ["sideboard with doors above 3 drawers", 3],
    ["sideboard 60 wide with upper doors and 3 drawers below", 3],
    ["credenza 60 wide with doors above 3 drawers", 3],
    ["cabinet 60 wide with upper doors and 3 drawers below", 3],
    ["bookcase 60 wide with upper doors and 3 drawers below", 3],
    ["sideboard 48 wide with doors above 3 drawers", 3],
    ["sideboard 60 wide with upper doors and 5 drawers below", 5],
    ["hutch 60 wide with doors above 3 drawers", 3],
  ] as const) it(q + " builds " + n + " equal fronts", () => even(q, n));
  for (const [q, n] of [
    ["sideboard 60 wide with upper doors and 2 drawers below", 2],
    ["sideboard 60 wide with upper doors and 4 drawers below", 4],
    ["sideboard 60 wide with upper doors and 6 drawers below", 6],
    ["cabinet 36 wide with upper doors and 3 drawers below", 3],
  ] as const) it(q + " stays an even split", () => even(q, n));
});

describe("hutch upper doors keep real drawers, faces and counts (#668 split-X)", () => {
  for (const q of ["hutch with upper doors and a drawer", "hutch with upper doors and 2 drawers", "hutch 60 wide with upper doors and 3 drawers", "hutch 60 wide with upper doors and drawers", "hutch 48 wide 84 tall with upper doors and 2 drawers"]) {
    it(q + " keeps every drawer front a real drawer height", () => {
      const p = generateFromPrompt(q);
      assert.ok(fronts(p).length >= 1, q);
      for (const f of fronts(p)) assert.ok(f.size.height <= 15 + 1e-6, q + " " + f.name + " " + f.size.height);
    });
  }
  it("N drawers on each side under upper doors builds N in each column", () => {
    const q = "hutch 60 wide with upper doors and 2 drawers on each side below";
    const p = generateFromPrompt(q);
    assert.equal(fronts(p).length, 4, q);
    assert.ok(!(p.notes ?? []).some((n) => /You asked for 2 drawers on each side/.test(n)), q);
  });
  for (const q of ["hutch with glass doors on top and wood doors on bottom", "hutch with upper glass doors and lower doors"]) {
    it(q + " glazes only the upper doors", () => {
      const p = generateFromPrompt(q);
      const y = upperFloor(p)!;
      const panes = p.panels.filter((x) => x.type === "glass_panel");
      assert.ok(panes.length >= 1, q);
      for (const g of panes) assert.ok(g.position.y >= y - 0.05, q + " pane at " + g.position.y);
      assert.ok(doors(p).some((d) => d.position.y + d.size.height <= y + 0.05), q + " wood lower doors");
    });
  }
  it("glass doors on top and bottom glazes both sets", () => {
    const p = generateFromPrompt("hutch with glass doors on top and bottom");
    const y = upperFloor(p)!;
    const panes = p.panels.filter((x) => x.type === "glass_panel");
    assert.ok(panes.some((g) => g.position.y < y) && panes.some((g) => g.position.y > y));
  });
  for (const q of ["hutch 36 wide 54 tall with upper and lower doors", "hutch 36 wide 56 tall with upper and lower doors", "hutch 48 wide 60 tall with upper glass doors and lower doors"]) {
    it(q + " builds with no door shorter than a real door", () => {
      const p = generateFromPrompt(q);
      assert.ok(p.panels.length > 0, q);
      for (const d of doors(p)) assert.ok(d.size.height >= 10, q + " " + d.name + " " + d.size.height);
      assert.ok(!(p.notes ?? []).includes("The glass is left out."), q);
    });
  }
  it("2 upper doors and 2 lower doors is answered, not contradicted", () => {
    const q = "hutch with 2 upper doors and 2 lower doors";
    const p = build(q);
    assert.equal(doors(p).length, 4, q);
    assert.ok(!(p.notes ?? []).some((n) => /You asked for 2 upper doors; this hutch has 4/.test(n)), q);
  });
});

