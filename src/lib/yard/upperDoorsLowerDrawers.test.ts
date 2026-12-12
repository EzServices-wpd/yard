/**
 * Upper doors over drawers (class F2). "Upper doors and N drawers below" is a vertical
 * split of one carcass: a positive drawer bank on the bottom, doors above it. A drawer
 * box stays at least 3" and a door at least 8" (10" when the height allows). A count
 * that does not fit is clamped in a note. A carcass too short for both zones drops one
 * and says so. Nothing comes out 0" or negative.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { checkBuild } from "./invariants.ts";
import { hiddenOverlaps } from "./solids.ts";
import { doorHingeCount } from "./hingedLeaf.ts";
import { drawerBoxes } from "./hollowDrawers.ts";
import { inchFrac } from "./inchText.ts";
import type { Panel, YardProject } from "./types.ts";

const doors = (p: YardProject) => p.panels.filter((x) => x.type === "door");
const fronts = (p: YardProject) => p.panels.filter((x) => /drawer front/i.test(x.name));
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function load(q: string) {
  const p = generateFromPrompt(q);
  const plan = buildPlan(p);
  return { p, plan };
}

function positive(q: string, p: YardProject) {
  for (const part of p.panels) {
    for (const axis of ["width", "height", "depth"] as const) {
      assert.ok(part.size[axis] > 0, `${q} ${part.name} ${axis} ${part.size[axis]}`);
    }
  }
  for (const box of drawerBoxes(p.panels)) assert.ok(box.size.height >= 3 - 1e-6, `${q} box ${box.name} ${box.size.height}`);
  for (const front of fronts(p)) assert.ok(front.size.height >= 3 - 1e-6, `${q} front ${front.name} ${front.size.height}`);
  for (const leaf of doors(p)) assert.ok(leaf.size.height >= 8 - 1e-6, `${q} door ${leaf.size.height}`);
}

function stacked(q: string, p: YardProject) {
  const d = doors(p);
  const f = fronts(p);
  assert.ok(d.length >= 1, `${q} doors`);
  assert.ok(f.length >= 1, `${q} drawers`);
  const doorY = Math.min(...d.map((leaf) => leaf.position.y));
  const frontTop = Math.max(...f.map((leaf) => leaf.position.y + leaf.size.height));
  assert.ok(doorY >= frontTop - 0.05, `${q} door y ${doorY} overlaps fronts ending ${frontTop}`);
  const overlap = (a: Panel, b: Panel) =>
    Math.min(a.position.x + a.size.width, b.position.x + b.size.width) - Math.max(a.position.x, b.position.x) > 0.2 &&
    Math.min(a.position.y + a.size.height, b.position.y + b.size.height) - Math.max(a.position.y, b.position.y) > 0.2;
  for (const leaf of d) for (const front of f) assert.ok(!overlap(leaf, front), `${q} ${leaf.name} over ${front.name}`);
}

function honest(q: string, p: YardProject, plan: ReturnType<typeof buildPlan>) {
  assert.equal(p.refused, undefined, q);
  assert.deepEqual(checkBuild(p, q, plan).map((v) => `${v.id} ${v.msg}`), [], q);
  assert.deepEqual(hiddenOverlaps(p), [], q);
  const buy = Math.round(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0) * 100) / 100;
  assert.ok(Math.abs(buy - plan.totals.estCostUsd) < 0.02, `${q} cost ${plan.totals.estCostUsd} buy ${buy}`);
  const boxes = drawerBoxes(p.panels);
  const slides = plan.bom.find((b) => /side-mount drawer slides/i.test(b.name));
  if (boxes.length) assert.equal(slides?.quantity, boxes.length, `${q} slides`);
  const leaves = doors(p);
  if (leaves.length) {
    const hinges = plan.bom.find((b) => /concealed cabinet hinges/i.test(b.name));
    const hingeN = leaves.reduce((n, leaf) => n + doorHingeCount(leaf), 0);
    assert.match(hinges?.notes ?? "", new RegExp(`${hingeN} hinges`), `${q} hinges`);
    const text = plan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
    assert.match(text, new RegExp(esc(inchFrac(leaves[0].size.height))), `${q} steps name the door`);
    const cut = plan.cutList.find((c) => /door/i.test(c.name) && (Math.abs(c.lengthIn - leaves[0].size.height) < 0.02 || Math.abs(c.widthIn - leaves[0].size.height) < 0.02));
    assert.ok(cut, `${q} cut list door`);
    const front = fronts(p)[0];
    if (front) {
      const frontCut = plan.cutList.find((c) => /drawer front/i.test(c.name) && (Math.abs(c.lengthIn - front.size.height) < 0.02 || Math.abs(c.widthIn - front.size.height) < 0.02 || Math.abs(c.lengthIn - front.size.width) < 0.02));
      assert.ok(frontCut, `${q} cut list drawer front`);
    }
  }
}

describe("upper doors with drawers below", () => {
  const roomy = [
    "sideboard 60 wide with upper doors and 3 drawers below",
    "credenza 60 wide with upper doors and 3 drawers below",
    "tv stand 60 wide with upper doors and 3 drawers below",
    "kitchen base cabinet 36 wide with upper doors and 3 drawers below",
  ];

  it("builds a positive drawer bank under doors at least 10 inches", () => {
    for (const q of roomy) {
      const { p, plan } = load(q);
      positive(q, p);
      stacked(q, p);
      honest(q, p, plan);
      assert.equal(drawerBoxes(p.panels).length, 3, q);
      assert.ok(doors(p).every((leaf) => leaf.size.height >= 10 - 1e-6), `${q} ${doors(p).map((leaf) => leaf.size.height).join(",")}`);
      assert.ok(!(p.notes ?? []).some((n) => /this height fits/i.test(n)), `${q} ${(p.notes ?? []).join(" | ")}`);
    }
  });

  it("reads the same split in either order and with top or on the bottom", () => {
    for (const [q, n] of [
      ["sideboard 60 wide with top doors and 2 drawers below", 2],
      ["sideboard 60 wide with 2 drawers on the bottom and upper doors", 2],
      ["buffet 60 wide with upper doors and 2 drawers on the bottom", 2],
    ] as [string, number][]) {
      const { p, plan } = load(q);
      positive(q, p);
      stacked(q, p);
      honest(q, p, plan);
      assert.equal(drawerBoxes(p.panels).length, n, q);
      assert.ok(doors(p).every((leaf) => leaf.size.height >= 8 - 1e-6), q);
    }
  });

  it("clamps the drawer count when an 18 inch stand cannot hold 3 drawers under an 8 inch door", () => {
    const q = "short tv stand 24 wide 18 tall with upper doors and 3 drawers below";
    const { p, plan } = load(q);
    positive(q, p);
    honest(q, p, plan);
    const n = drawerBoxes(p.panels).length;
    assert.ok(n >= 1 && n < 3, `${q} built ${n}`);
    assert.match((p.notes ?? []).join("\n"), new RegExp(`this height fits ${n} drawers?, so ${n} drawers? (?:are|is) built`, "i"));
    if (doors(p).length) stacked(q, p);
  });

  it("drops a zone with a note when the carcass cannot stack both", () => {
    const q = "tv stand 60 wide 12 tall with upper doors and 3 drawers below";
    const { p, plan } = load(q);
    positive(q, p);
    honest(q, p, plan);
    const note = (p.notes ?? []).join("\n");
    const stackedOk = doors(p).length > 0 && fronts(p).length > 0 && Math.min(...doors(p).map((d) => d.position.y)) >= Math.max(...fronts(p).map((d) => d.position.y + d.size.height)) - 0.05;
    if (!stackedOk) assert.match(note, /you asked for/i);
    assert.ok(doors(p).length > 0 || drawerBoxes(p.panels).length > 0, q);
  });
});

describe("near misses stay as they are", () => {
  const pin = (q: string, cost: number, pieces: number, doorH: number[], frontH: number[]) => {
    const { p, plan } = load(q);
    positive(q, p);
    honest(q, p, plan);
    assert.equal(plan.totals.estCostUsd, cost, q);
    assert.equal(plan.totals.pieces, pieces, q);
    assert.deepEqual(doors(p).map((d) => d.size.height), doorH, q);
    assert.deepEqual(fronts(p).map((d) => d.size.height), frontH, q);
    assert.ok(!(p.notes ?? []).some((n) => /^You asked for/.test(n)), `${q} ${(p.notes ?? []).join(" | ")}`);
  };

  it("lower doors, side banks, a vanity and a dresser do not move", () => {
    pin("bookcase 36 wide 72 tall with lower doors", 162.72, 18, [29.875, 29.875], []);
    pin(
      "credenza 72 wide with 3 drawers on each side",
      267.62,
      41,
      [],
      [5.5, 5.5, 5.5, 5.5, 5.5, 5.5],
    );
    pin(
      "vanity 60 wide with 2 doors and 4 drawers on each side",
      366.99,
      49,
      [33.875, 33.875],
      [8, 8, 8, 8, 8, 8, 8, 8],
    );
    pin(
      "dresser 60 wide with 6 drawers",
      307.56,
      36,
      [],
      [11.375, 11.375, 11.375, 11.375, 11.375, 11.375],
    );
  });
});
