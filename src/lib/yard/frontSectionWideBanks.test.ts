/**
 * Upper doors over side drawer banks stay inside one drawer column per bank.
 * Past two 36" columns the banks keep the beside-the-doors layout and say so, instead of one drawer wider than a column.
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

describe("wide upper doors over side banks", () => {
  const wide = [
    "media console 84x16x60 with 4 drawers on each side underneath upper doors",
    "bookcase 84x22x72 with upper doors and 2 drawers on each side below",
    "buffet 84x22x42 with upper doors and 4 drawers each side below",
    "cabinet 84x22x30 with 2 drawers on each side underneath upper doors",
    "pantry 84x18x42 with 2 drawers on each side underneath upper doors",
  ];
  it("never builds a drawer wider than one column, and no span guard fires", () => {
    for (const q of wide) {
      const project = generateFromPrompt(q);
      const plan = buildPlan(project);
      const viol = checkBuild(project, q, plan).filter((v) => v.id === "I7" || v.id === "I31");
      assert.deepEqual(viol.map((v) => v.id + " " + v.msg), [], q);
      for (const box of drawerBoxes(project.panels)) assert.ok(box.size.width <= 36 + 1e-6, q + " box " + box.size.width);
    }
  });
  it("keeps the stacked layout where each bank is one column", () => {
    for (const q of ["sideboard 72x20x34 with upper doors and 2 drawers on each side below", "cabinet 60x20x72 with upper doors and 3 drawers on each side below"]) {
      const project = generateFromPrompt(q);
      const d = doors(project);
      const f = fronts(project);
      assert.ok(d.length >= 1 && f.length >= 2, q);
      assert.ok(Math.min(...d.map((leaf) => leaf.position.y)) >= Math.max(...f.map((leaf) => leaf.position.y + leaf.size.height)) - 0.05, q + " doors above drawers");
    }
  });
});
