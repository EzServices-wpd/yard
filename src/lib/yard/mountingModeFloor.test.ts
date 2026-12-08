/**
 * Wall mounting is applied after the floor recipe. A hung, floating, or wall-mounted build
 * drops floor-only parts and floor-standing notes; steps, the cut list, and Buy follow the parts.
 * A floor build, "against the wall", and a wall shelf that never had a kick stay put.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

const FLOOR_PART = /toe[- ]?kick|toekick|kick strip|kick support|^leveler|floor glide|base foot|base feet/i;
const FLOOR_STANDING = /stands on its own on the floor|level it on the floor|mark the (?:rectangle|footprint) on the floor/i;

function talk(q: string) {
  const project = generateFromPrompt(q);
  const plan = buildPlan(project);
  const parts = project.panels.map((p) => p.name).join("\n");
  const notes = (project.notes ?? []).join("\n");
  const steps = plan.instructions.map((s) => `${s.title}\n${s.description}`).join("\n");
  const cut = plan.cutList.map((c) => c.name).join("\n");
  const buy = plan.bom.map((b) => b.name).join("\n");
  return { project, plan, parts, notes, steps, cut, buy };
}

test("a wall-mounted build drops floor-only parts, notes, and steps", () => {
  for (const q of [
    "vanity 24 wide 34 tall 20 deep floating 1 drawer",
    "wall-hung bathroom vanity 30 wide",
    "wall mounted vanity 34 tall",
  ]) {
    const g = talk(q);
    assert.equal(g.project.assumptions?.installMode, "wall", q);
    assert.doesNotMatch(g.parts, FLOOR_PART, `${q}\n${g.parts}`);
    assert.doesNotMatch(g.notes, FLOOR_STANDING, `${q}\n${g.notes}`);
    assert.doesNotMatch(g.steps, FLOOR_PART, q);
    assert.doesNotMatch(g.steps, FLOOR_STANDING, q);
    assert.doesNotMatch(g.cut, FLOOR_PART, q);
    assert.doesNotMatch(g.buy, FLOOR_PART, q);
    assert.match(g.steps, /\bstuds?\b/, q);
  }
});

test("near-misses stay floor-standing or already kick-free", () => {
  const floor = talk("vanity 24 wide 34 tall 20 deep 1 drawer");
  assert.equal(floor.project.assumptions?.installMode, "freestanding");
  assert.match(floor.parts, /toekick/i);
  assert.match(floor.notes, /Stands on its own on the floor/);
  assert.match(floor.steps, /kick strip/i);

  const against = talk("vanity 36 wide against the wall");
  assert.equal(against.project.assumptions?.installMode, "freestanding");
  assert.match(against.parts, /toekick/i);
  assert.match(against.notes, /Stands on its own on the floor/);
  assert.doesNotMatch(against.notes, /hangs on the wall/i);

  const shelf = talk("wall shelf 36 wide");
  assert.doesNotMatch(shelf.parts, FLOOR_PART);
  assert.equal(shelf.plan.totals.pieces, 2);
  assert.equal(Math.round(shelf.plan.totals.estCostUsd * 100) / 100, 51.44);
});
