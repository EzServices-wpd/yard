/**
 * A drawer or door place ("across the top", "along the top", "top row", "on top",
 * "on the bottom", "bottom row", "below", "underneath") is a band in the front grid.
 * The same words on every casegoods noun. A count with no place stays on the width split.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { i31, i32 } from "./invariants.ts";
import { hiddenOverlaps } from "./solids.ts";
import type { Panel, YardProject } from "./types.ts";

const usd = (q: string) => {
  const p = generateFromPrompt(q);
  const pl = buildPlan(p);
  return { p, pl, price: p.refused ? 0 : Math.round(pl.totals.estCostUsd * 100) / 100 };
};

const fronts = (p: YardProject) => p.panels.filter((x) => /drawer front/i.test(x.name));
const doors = (p: YardProject) => p.panels.filter((x) => x.type === "door");
const rowsOf = (panels: Panel[]) => {
  const map = new Map<number, Panel[]>();
  for (const f of panels) {
    const y = Math.round(f.position.y * 2) / 2;
    map.set(y, [...(map.get(y) ?? []), f]);
  }
  return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([, g]) => g);
};

function honest(q: string, p: YardProject, pl: ReturnType<typeof buildPlan>) {
  assert.equal(p.refused, undefined, q);
  assert.deepEqual(i31(p, q, pl).map((v) => v.msg), [], q);
  assert.deepEqual(i32(p, pl).map((v) => v.msg), [], q);
  assert.deepEqual(hiddenOverlaps(p), [], q);
}

describe("drawer and door places become rows in the front grid", () => {
  it("3 drawers across the top sit in one row above the doors", () => {
    const q = "sideboard 60x18x32 with 3 drawers across the top and doors below";
    const { p, pl } = usd(q);
    honest(q, p, pl);
    const f = fronts(p);
    const d = doors(p);
    assert.equal(f.length, 3);
    assert.equal(rowsOf(f).length, 1, f.map((x) => x.position.y).join(","));
    assert.equal(d.length >= 2, true);
    const doorTop = Math.max(...d.map((x) => x.position.y + x.size.height));
    assert.ok(Math.min(...f.map((x) => x.position.y)) >= doorTop - 0.6, "drawers above doors");
    assert.ok(!(p.notes ?? []).some((n) => /across the top/.test(n)), (p.notes ?? []).join(" | "));
  });

  it("2 drawers across the top and 3 drawers below are two bands, on a dresser and a chest", () => {
    for (const [q, topN, botN] of [
      ["dresser 48x18x36 with 2 drawers across the top and 3 drawers below", 2, 3],
      ["chest of drawers 36x18x48 with 2 drawers across the top and 4 drawers underneath", 2, 4],
      ["media console 60 wide 30 tall 18 deep with 2 drawers along the top and 3 drawers on the bottom", 2, 3],
    ] as const) {
      const { p, pl } = usd(q);
      honest(q, p, pl);
      const f = fronts(p);
      const rows = rowsOf(f);
      assert.equal(f.length, topN + botN, q);
      assert.equal(rows[rows.length - 1].length, topN, q);
      assert.equal(f.length - rows[rows.length - 1].length, botN, q);
      assert.ok(rows[rows.length - 1][0].position.y > rows[0][0].position.y, q);
      assert.equal(doors(p).length, 0, q);
      assert.ok(!(p.notes ?? []).some((n) => /You asked for/.test(n)), `${q}: ${(p.notes ?? []).join(" | ")}`);
    }
  });

  it("a bottom row of drawers sits under the doors, including on top and on the bottom", () => {
    for (const q of [
      "cabinet 48x20x36 with bottom row of drawers and doors on top",
      "credenza 60x18x30 with a bottom row of drawers and doors on top",
      "sideboard 60x18x32 with drawers on the bottom and doors on top",
    ]) {
      const { p, pl } = usd(q);
      honest(q, p, pl);
      const f = fronts(p);
      const d = doors(p);
      assert.ok(f.length >= 1, q);
      if (/\brow\b/.test(q)) assert.equal(rowsOf(f).length, 1, `${q} rows ${f.map((x) => x.position.y)}`);
      assert.ok(d.length >= 1, q);
      const frontTop = Math.max(...f.map((x) => x.position.y + x.size.height));
      assert.ok(Math.min(...d.map((x) => x.position.y)) >= frontTop - 0.6, `${q} doors above drawers`);
      assert.ok(!(p.notes ?? []).some((n) => /You asked for/.test(n)), `${q}: ${(p.notes ?? []).join(" | ")}`);
    }
  });

  it("drawers along the top are one row, with open case below, on a credenza and a console", () => {
    for (const q of ["credenza 60x18x30 with drawers along the top", "media console 60x18x24 with drawers along the top"]) {
      const { p, pl } = usd(q);
      honest(q, p, pl);
      const f = fronts(p);
      assert.ok(f.length >= 2, q);
      assert.equal(rowsOf(f).length, 1, q);
      const bottom = p.panels.filter((x) => x.type === "bottom").sort((a, b) => a.position.y - b.position.y)[0];
      const floor = bottom.position.y + bottom.size.height;
      assert.ok(Math.min(...f.map((x) => x.position.y)) - floor > 3, `${q} drawer y ${f.map((x) => x.position.y)}`);
      assert.equal(doors(p).length, 0, q);
    }
  });

  it("a row the opening cannot hold is said in a note", () => {
    const q = "nightstand 18x16x26 with 4 drawers across the top";
    const { p, pl } = usd(q);
    honest(q, p, pl);
    assert.match((p.notes ?? []).join("\n"), /You asked for 4 drawers across the top; this nightstand has /);
  });

  it("a sink vanity that cannot put a drawer row over the doors says so", () => {
    const q = "vanity 36x21x34 with 2 drawers across the top and doors below";
    const { p, pl } = usd(q);
    honest(q, p, pl);
    assert.match((p.notes ?? []).join("\n"), /You asked for 2 drawers across the top and doors below; this vanity has /);
  });
});

describe("a count with no row or place does not move", () => {
  const pin = (q: string, price: number, pieces: number, steps?: number) => {
    const { p, pl, price: got } = usd(q);
    assert.equal(got, price, q);
    assert.equal(pl.totals.pieces, pieces, q);
    if (steps != null) assert.equal(pl.instructions.length, steps, q);
    assert.equal(p.refused, undefined, q);
  };

  it("sideboard, dresser, cabinet and credenza counts stay on the width split", () => {
    pin("sideboard 60x18x32 with 3 drawers and doors", 278.53, 30, 15);
    pin("dresser 48x18x36 with 5 drawers", 256.61, 31);
    pin("dresser with 3 drawers", 192.2, 20, 10);
    pin("cabinet 48x20x36 with 3 drawers and doors", 282.55, 29, 14);
    pin("credenza 60x18x30 with 3 drawers", 239.1, 23);
    pin("media console 60x18x24 with 3 drawers", 190.69, 23, 12);
  });
});
