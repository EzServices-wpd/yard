/** Glass doors: the pane is the door leaf minus a 2 1/4" frame, plus the groove. Not a stock 8×10. */
import test from "node:test";
import assert from "node:assert/strict";
import { inchFrac } from "./inchText.ts";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import type { Panel, YardProject } from "./types.ts";

const STILE = 2.25;
const GROOVE = 0.375;

const leavesOf = (p: YardProject) => {
  const ids = [...new Set(p.panels.filter((x) => x.leaf).map((x) => x.leaf!.id))];
  return ids.map((id) => p.panels.filter((x) => x.leaf?.id === id));
};

const span = (parts: Panel[], axis: "x" | "y") => {
  const size = axis === "x" ? "width" : "height";
  const lo = Math.min(...parts.map((q) => q.position[axis]));
  const hi = Math.max(...parts.map((q) => q.position[axis] + q.size[size]));
  return Math.round((hi - lo) * 8) / 8;
};

function assertGlassDoor(q: string) {
  const project = generateFromPrompt(q);
  const plan = buildPlan(project);
  const leaves = leavesOf(project);
  const panes = project.panels.filter((x) => x.type === "glass_panel");
  assert.ok(leaves.length >= 1, `${q}: a door`);
  assert.equal(panes.length, leaves.length, `${q}: one pane per door`);
  assert.equal(project.panels.some((x) => /^(?:Left |Right )?Door$/.test(x.name)), false, `${q}: no leftover Door slab`);
  const sliding = /\b(?:sliding|bypass)\b/i.test(q);
  assert.equal(project.panels.some((x) => x.name === "Sliding track"), sliding, `${q}: track`);
  for (const leaf of leaves) {
    const pane = leaf.find((x) => x.type === "glass_panel");
    assert.ok(pane, q);
    const w = span(leaf, "x");
    const h = span(leaf, "y");
    assert.ok(Math.abs(pane!.size.width - (w - STILE * 2 + GROOVE * 2)) < 0.2, `${q}: pane width ${pane!.size.width} from leaf ${w}`);
    assert.ok(Math.abs(pane!.size.height - (h - STILE * 2 + GROOVE * 2)) < 0.2, `${q}: pane height ${pane!.size.height} from leaf ${h}`);
    assert.notDeepEqual([pane!.size.width, pane!.size.height].sort(), [8, 10], `${q}: not the stock sheet`);
    for (const stile of leaf.filter((x) => x.name === "Glass stile")) {
      assert.equal(stile.size.width, STILE, `${q}: stile`);
      assert.ok(stile.size.height > STILE * 2, q);
    }
    for (const rail of leaf.filter((x) => x.name === "Glass rail")) {
      assert.equal(rail.size.height, STILE, `${q}: rail`);
      assert.ok(rail.size.width > 8, `${q}: rail spans the opening`);
    }
    const glass = pane!;
    const frame = leaf.filter((x) => x !== glass);
    const lo = Math.max(...frame.filter((f) => f.position.x + f.size.width <= glass.position.x + glass.size.width / 2).map((f) => f.position.x + f.size.width));
    assert.ok(lo - glass.position.x >= 0.374, `${q}: glass in the groove`);
  }
  const glue = plan.instructions.findIndex((s) => /^Glue up the \d+ frame-and-panel door/.test(s.title));
  const hang = plan.instructions.findIndex((s) => sliding ? /sliding track/i.test(s.title) : /^Hang (?:the door|\d+ doors) —/.test(s.title));
  assert.ok(glue >= 0 && hang >= 0 && glue < hang, `${q}: glue the frame before hanging`);
  assert.ok(!plan.instructions.some((s) => /set the glass/i.test(s.title)), `${q}: no separate stile or rail step`);
  assert.ok(!plan.instructions.some((s) => /on the floor, square to the marks|on the bench, square to the marks|goes on the wall once it is built/.test(s.description)), q);
  const buy = plan.bom.find((b) => b.catalogId === "frame-glass" || b.name === "Clear glass, cut to size");
  assert.ok(buy, q);
  assert.equal(buy!.quantity, panes.length, `${q}: one sheet per door`);
  assert.match(buy!.notes ?? "", /Buy glass cut to/);
  assert.doesNotMatch(buy!.notes ?? "", /glass shop|uncut|as sold|8 × 10|10 × 8/);
  assert.match(buy!.notes ?? "", new RegExp(`${inchFrac(panes[0].size.width).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}" × ${inchFrac(panes[0].size.height).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  return plan.totals.estCostUsd;
}

test("glass doors are framed from the leaf, including the glazed-doors synonym", () => {
  for (const q of [
    "bookcase 30x60x11 glass doors",
    "wall cabinet 36x24x12 glass doors",
    "china cabinet glass doors",
    "display cabinet glass doors",
    "bookcase with sliding glass doors",
    "display cabinet with glazed doors",
    "bookcase 18 wide 72 tall 12 deep with one glass door",
    "bookcase 30x84x12 glass doors",
    "wall cabinet 15x15x8 glass door",
  ]) assertGlassDoor(q);
});

test("solid doors and shaker panel doors stay as they were", () => {
  const solid = buildPlan(generateFromPrompt("bookcase 30x60x11 doors"));
  assert.equal(solid.totals.estCostUsd, 171.71);
  assert.equal(solid.instructions.length, 9);
  assert.equal(generateFromPrompt("bookcase 30x60x11 doors").panels.some((p) => p.type === "glass_panel" || p.name === "Glass stile"), false);

  const shaker = buildPlan(generateFromPrompt("bookcase with shaker doors"));
  assert.equal(shaker.totals.estCostUsd, 223.14);
  assert.equal(shaker.instructions.length, 14);
  assert.ok(shaker.instructions.some((s) => /^Set the shaker rails$/.test(s.title)));
  assert.equal(generateFromPrompt("bookcase with shaker doors").panels.some((p) => p.type === "glass_panel"), false);

  const night = buildPlan(generateFromPrompt("nightstand with a shaker door"));
  assert.equal(night.totals.estCostUsd, 139.78);
  assert.equal(night.instructions.findIndex((s) => /^Hang the door/.test(s.title)), 6);
  assert.equal(night.instructions.findIndex((s) => /^Glue up the \d+ frame-and-panel/.test(s.title)), 9);

  const linen = buildPlan(generateFromPrompt("linen closet 31.5 wide 78 tall 16 deep"));
  assert.equal(linen.totals.estCostUsd, 180.7);
  assert.equal(linen.totals.pieces, 11);
  assert.equal(linen.bom.length, 8);
  assert.equal(linen.instructions.length, 9);
});
