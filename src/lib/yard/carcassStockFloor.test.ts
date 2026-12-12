/**
 * A sheet under 1/2" is not structural carcass stock. Sides, top, bottom, shelves,
 * dividers and doors stay 3/4" plywood, and the note says why. A 1/4" back, a
 * 1/2" carcass, a stock-picker switch to 1/2", and a small organizer keep their stock.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

const NOTE = (said: string) => `${said} is too thin for the sides, top, bottom, shelves and doors, so those panels are 3/4" plywood.`;

const r = (n: number) => Math.round(n * 1000) / 1000;
const thick = (s: { width: number; height: number; depth: number }) => Math.min(s.width, s.height, s.depth);

function sig(q: string, stock?: string) {
  const p = generateFromPrompt(q, stock);
  const plan = buildPlan(p);
  return {
    p,
    plan,
    cost: Math.round(plan.totals.estCostUsd * 100) / 100,
    key: JSON.stringify({
      pieces: plan.totals.pieces,
      panels: p.panels.map((x) => [x.name, x.type, x.materialId, r(x.size.width), r(x.size.height), r(x.size.depth), r(x.position.x), r(x.position.y), r(x.position.z)]),
      steps: plan.instructions.map((s) => s.title),
      buy: plan.bom.map((b) => [b.name, b.quantity, b.catalogId]),
    }),
  };
}

const FLOOR: { q: string; twin: string; said: string }[] = [
  { q: "cabinet 24x36x18 from 1/4 plywood", twin: "cabinet 24x36x18", said: '1/4" plywood' },
  { q: "bookcase 30x60x12 made of 1/4 inch plywood", twin: "bookcase 30x60x12", said: '1/4" plywood' },
  { q: "nightstand 20x24x16 from 1/4 plywood", twin: "nightstand 20x24x16", said: '1/4" plywood' },
  { q: "dresser 48x30x18 out of 1/8 hardboard", twin: "dresser 48x30x18", said: '1/8" hardboard' },
  { q: 'vanity 24x34x20 from 1/4" plywood', twin: "vanity 24x34x20", said: '1/4" plywood' },
  { q: "cabinet 24x36x18 from 3/8 plywood", twin: "cabinet 24x36x18", said: '3/8" plywood' },
  { q: "cabinet 24x36x18 from quarter-inch plywood", twin: "cabinet 24x36x18", said: '1/4" plywood' },
];

describe("sheet stock under 1/2 inch is not a structural carcass", () => {
  it("upgrades structural panels to 3/4 inch plywood and says so, on every synonym", () => {
    for (const { q, twin, said } of FLOOR) {
      const ask = sig(q);
      const bare = sig(twin);
      assert.equal(ask.key, bare.key, q);
      assert.equal(ask.cost, bare.cost, q);
      assert.ok((ask.p.notes ?? []).includes(NOTE(said)), `${q}\n${(ask.p.notes ?? []).join("\n")}`);
      const structural = ask.p.panels.filter((x) => !x.drawerPart && x.type !== "back" && /^(?:upright|top|bottom|shelf|door|divider|counter|kick)$/.test(x.type ?? ""));
      assert.ok(structural.length >= 4, q);
      assert.ok(structural.every((x) => thick(x.size) >= 0.5 - 1e-6 && /^plywood-3-4/.test(x.materialId ?? "")), `${q} ${structural.map((x) => `${x.name}:${thick(x.size)}`).join(", ")}`);
    }
  });

  it("the 1/4 inch cabinet no longer screws into a 1/4 inch edge, sets the top once, and buys one structural sheet", () => {
    const { p, plan } = sig("cabinet 24x36x18 from 1/4 plywood");
    const bare = sig("cabinet 24x36x18");
    assert.equal(plan.bom.filter((b) => b.catalogId === "plywood-1-4-4x8").length, 1);
    assert.equal(plan.instructions.filter((s) => s.title === "Set the Top").length, bare.plan.instructions.filter((s) => s.title === "Set the Top").length);
    const top = plan.instructions.findIndex((s) => /top/i.test(s.title) && !/anti-tip/i.test(s.title));
    const door = plan.instructions.findIndex((s) => /door/i.test(s.title));
    if (door >= 0) assert.ok(top >= 0 && top < door, plan.instructions.map((s) => s.title).join(" | "));
    assert.ok(plan.bom.some((b) => /1-1\/4"/.test(b.name) && /screw/i.test(b.name)));
    assert.ok(!plan.bom.some((b) => b.name === '#8 x 1" wood screws' && p.panels.some((x) => x.type === "upright" && thick(x.size) < 0.5)));
  });

  it("keeps a 1/4 inch back, a 1/2 inch carcass, and a 1/2 inch stock-picker switch", () => {
    const back = sig("bookcase 30x72x12 with 1/4 plywood back");
    const book = sig("bookcase 30x72x12");
    assert.equal(back.key, book.key);
    assert.equal(back.cost, 131.76);
    assert.ok(back.p.panels.some((x) => x.type === "back" && x.materialId === "plywood-1-4-4x8" && Math.abs(thick(x.size) - 0.25) < 0.02));
    assert.ok(back.p.panels.filter((x) => x.type === "upright").every((x) => /^plywood-3-4/.test(x.materialId ?? "") && Math.abs(thick(x.size) - 0.75) < 0.02));
    assert.ok(!(back.p.notes ?? []).some((n) => /too thin for the sides/.test(n)));

    const named = sig("cabinet 24x36x18 with 1/4 inch plywood back");
    const cabinet = sig("cabinet 24x36x18");
    assert.equal(named.key, cabinet.key);
    assert.equal(named.cost, 143.75);
    assert.ok(!(named.p.notes ?? []).some((n) => /too thin for the sides/.test(n)));

    const half = sig("cabinet 24x36x18 from 1/2 plywood");
    assert.equal(half.p.primaryMaterialId, "plywood-1-2-4x8");
    assert.equal(half.cost, 158.36);
    assert.ok(half.p.panels.filter((x) => x.type === "upright").every((x) => Math.abs(thick(x.size) - 0.5) < 0.02));
    assert.ok(half.p.panels.some((x) => x.type === "back" && Math.abs(thick(x.size) - 0.25) < 0.02));
    assert.ok(!(half.p.notes ?? []).some((n) => /too thin for the sides/.test(n)));

    const picked = sig("cabinet 24x36x18", "plywood-1-2-4x8");
    assert.equal(picked.p.primaryMaterialId, "plywood-1-2-4x8");
    assert.ok(picked.p.panels.filter((x) => x.type === "upright").every((x) => x.materialId === "plywood-1-2-4x8" && Math.abs(thick(x.size) - 0.5) < 0.02));
    assert.ok(!(picked.p.notes ?? []).some((n) => /too thin for the sides/.test(n)));
  });

  it("a small wall organizer keeps the 1/4 inch sheet it asked for", () => {
    const { p } = sig("wall organizer 12x18 from 1/4 plywood");
    const sides = p.panels.filter((x) => x.type === "upright");
    assert.ok(sides.length >= 2 && sides.every((x) => x.materialId === "plywood-1-4-4x8" && Math.abs(thick(x.size) - 0.25) < 0.02));
    assert.ok(!(p.notes ?? []).some((n) => /too thin for the sides/.test(n)));
  });
});
