/**
 * Critic 2 (#463 r2): the $0 French cleat line says it is cut from the 1×3 already bought.
 * That is only true when the rims leave a cleat-length offcut (about 18", to reach two studs).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

function offcut(q: string): { left: number; cleat: boolean } {
  const plan = buildPlan(generateFromPrompt(q));
  const rim = plan.cutList.find((c) => c.name === "Rim")!;
  const board = plan.bom.find((b) => /1×3 Board/.test(b.name))!;
  const used = rim.quantity * (rim.lengthIn + 0.125);
  return { left: board.quantity * 96 - used, cleat: plan.bom.some((b) => b.name === "French cleat") };
}

describe("a $0 cleat line never hides a 1×3 shortfall", () => {
  it("every diameter that lists the cleat has the offcut for it", () => {
    for (const d of [12, 18, 24, 25, 26, 28, 30, 36, 48, 56, 60]) {
      const r = offcut(`round mirror ${d} inch diameter`);
      if (r.cleat) assert.ok(r.left >= 18, `${d}": cleat listed with only ${r.left.toFixed(2)}" of 1×3 left`);
    }
  });
  it("the 24 inch mirror still lists its cleat", () => {
    assert.ok(offcut("round mirror 24 across").cleat);
  });
});
