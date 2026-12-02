/**
 * A material switch keeps the form's parts and recuts them in the new stock.
 * Span supports are chosen for the stock the form was built in. A sheet under 1/2"
 * still takes the existing thin-sheet path (it cannot carry a pin shelf).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

const names = (q: string, stock?: string) => generateFromPrompt(q, stock).panels.map((p) => p.name);

describe("a stock switch keeps the form's parts", () => {
  it("oak bookcase switched to plywood keeps the divider and the part count", () => {
    const oak = generateFromPrompt("oak bookcase 30 wide");
    const ply = generateFromPrompt("oak bookcase 30 wide", "plywood-3-4-4x8");
    assert.equal(oak.panels.length, 16);
    assert.deepEqual(names("oak bookcase 30 wide", "plywood-3-4-4x8"), oak.panels.map((p) => p.name));
    assert.equal(ply.panels.filter((p) => /^Center divider\b/.test(p.name)).length, 1);
    assert.ok(ply.panels.filter((p) => p.type !== "back").every((p) => p.materialId === "plywood-3-4-4x8"));
    assert.equal(ply.overall.width, oak.overall.width);
    assert.equal(buildPlan(ply).totals.pieces, 16);
  });

  it("synonym: oak bookshelf switched to plywood keeps the same parts", () => {
    const oak = generateFromPrompt("oak bookshelf 30 wide");
    const ply = generateFromPrompt("oak bookshelf 30 wide", "plywood-3-4-4x8");
    assert.deepEqual(ply.panels.map((p) => p.name), oak.panels.map((p) => p.name));
    assert.ok(ply.panels.some((p) => /^Center divider\b/.test(p.name)));
    assert.equal(ply.panels.length, oak.panels.length);
  });

  it("kitchen base switched from 3/4 to 1/2 plywood keeps its parts and adds the supports 1/2 needs", () => {
    const full = generateFromPrompt("kitchen base cabinet");
    const half = generateFromPrompt("kitchen base cabinet", "plywood-1-2-4x8");
    assert.equal(full.panels.length, 10);
    const names = half.panels.map((p) => p.name);
    for (const n of full.panels.map((p) => p.name)) assert.ok(names.includes(n), n);
    assert.equal(half.panels.filter((p) => p.name.startsWith("Center support")).length, 3);
    assert.match(half.notes.join("\n"), /long reach for ½" stock/);
    const wall = half.panels.find((p) => p.name === "Left upright")!;
    assert.ok(Math.abs(Math.min(wall.size.width, wall.size.height, wall.size.depth) - 0.5) < 0.02);
  });

  it("a typed 1/2 inch kitchen base is its own build, not a switch", () => {
    const typed = generateFromPrompt("kitchen base cabinet from 1/2 plywood");
    assert.equal(typed.panels.filter((p) => p.name.startsWith("Center support")).length, 3);
    assert.equal(typed.panels.length, 13);
  });

  it("outdoor: plywood cannot build a picnic table, so the lumber form stays", () => {
    const lumber = generateFromPrompt("picnic table");
    const ply = generateFromPrompt("picnic table", "plywood-3-4-4x8");
    assert.deepEqual(ply.panels.map((p) => p.name), lumber.panels.map((p) => p.name));
    assert.ok(ply.notes.some((n) => /can't build this picnic table/.test(n)));
  });

  it("stick: a cat tree switched to 1/2 plywood keeps its parts", () => {
    const base = generateFromPrompt("cat tree");
    const half = generateFromPrompt("cat tree", "plywood-1-2-4x8");
    assert.equal(half.panels.length, base.panels.length);
    assert.equal(half.instances.length, base.instances.length);
  });

  it("learner recipe: a compost bin switched to plywood keeps its part count", () => {
    const cedar = generateFromPrompt("cedar compost bin 3 bays");
    const ply = generateFromPrompt("cedar compost bin 3 bays", "plywood-3-4-4x8");
    assert.equal(ply.panels.length, cedar.panels.length);
    assert.ok(ply.panels.some((p) => /post/i.test(p.name) && p.materialId === "lumber-4x4-8"));
  });

  it("near-miss: 1/4 inch plywood cannot carry the storage unit's pin shelves", () => {
    const full = generateFromPrompt("storage unit");
    const thin = generateFromPrompt("storage unit", "plywood-1-4-4x8");
    assert.ok(full.panels.some((p) => p.type === "shelf"));
    assert.equal(thin.panels.some((p) => p.type === "shelf"), false);
    assert.ok(thin.panels.length < full.panels.length);
    assert.match(thin.notes.join("\n"), /Solid main box/);
  });
});
