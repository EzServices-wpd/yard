/**
 * A learned recipe's Buy, notes and steps come from its own parts.
 * A food surface is hardwood unless a part names plywood or framing.
 * The class is the recipe path, not one prompt: a synonym and a near-miss are in here.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRecipe } from "./recipeBuild.ts";
import { buildPlan } from "./report.ts";
import { generateFromPrompt } from "./promptMain.ts";
import type { Recipe } from "./recipes.ts";

const FRAMING = /^(?:plywood-|mdf-|osb-|lumber-[24]x)/;
const CANNED = /Spread food-safe wood glue \(Type II\) along the mating edges/;

function board(key: string, title: string, extra: Partial<Recipe> = {}): Recipe {
  return {
    key, synonyms: [], version: 1, trust: "candidate", learned: true, title,
    size: { width: 16, height: 1, depth: 10 }, defining: ["deck"], notes: [`${title} is a hardwood food surface`],
    parts: [{ role: "deck", name: "Board", box: [0, 0, 0, 1, 1, 1], kind: "panel" }],
    ...extra,
  } as unknown as Recipe;
}

function assertOwnParts(prompt: string, recipe: Recipe) {
  const project = buildRecipe(recipe, prompt).project;
  const plan = buildPlan(project);
  const ids = new Set(project.panels.map((p) => p.materialId));
  for (const id of ids) {
    const part = recipe.parts.find((p) => p.stock === id);
    if (!part && (recipe.stock === id || recipe.sheet === id)) continue;
    if (!part) assert.doesNotMatch(id, FRAMING, `${prompt}: ${id} is not a part's stock`);
  }
  const text = JSON.stringify({ bom: plan.bom, steps: plan.instructions, notes: project.notes });
  assert.doesNotMatch(text, CANNED, `${prompt}: canned glue-up`);
  assert.ok(plan.bom.some((b) => /mineral oil/i.test(b.name)), `${prompt}: a food surface is finished food-safe`);
  assert.ok(plan.bom.some((b) => /Type II/.test(b.name)), `${prompt}: food-safe glue`);
  assert.ok(plan.instructions.some((s) => /food-safe oil/i.test(s.title)), `${prompt}: finish step`);
  assert.doesNotMatch(JSON.stringify(plan.instructions).replace(/No screws or nails/g, ""), /predrill|screw|frame is square|next parts fasten/i, `${prompt}: nothing on a board is screwed`);
  assert.ok(!plan.bom.some((b) => /plywood|2×4 Stud|2x4/i.test(b.name)), `${prompt} Buy: ${plan.bom.map((b) => b.name).join(", ")}`);
  assert.match(plan.cutList.map((c) => c.name).join(" "), /Board/);
  const glue = plan.instructions.find((s) => /glue/i.test(s.title));
  assert.ok(glue && /Board/.test(glue.description), `${prompt}: glue step names the part`);
}

test("plywood cutting board buys and glues its own hardwood, not a plywood 2×4 panel", () => {
  const p = generateFromPrompt("plywood cutting board");
  const plan = buildPlan(p);
  assert.equal(p.id, "recipe-cutting-board");
  assert.deepEqual(p.panels.map((x) => x.materialId), ["lumber-1x4-8"]);
  assert.ok(plan.bom.some((b) => b.name === "Maple 1×4"));
  assert.ok(!plan.bom.some((b) => /plywood|2×4/i.test(b.name)));
  assert.match((p.notes ?? []).join(" "), /instead of the .* you typed/);
  assert.ok(!plan.instructions.some((s) => s.title === "Glue up the board"));
  const glue = plan.instructions.find((s) => /glue/i.test(s.title));
  assert.match(glue?.description ?? "", /Board \(4 boards/);
  assert.match((p.notes ?? []).join(" "), /Maple 1×4/);
});

test("five novel learned food surfaces, a synonym, and a near-miss", () => {
  // Novel prompts, none of them the stored cutting board.
  for (const [prompt, title, species] of [
    ["walnut bread board", "Bread board", "Walnut"],
    ["oak serving tray", "Serving tray", "Oak"],
    ["cherry cheese board", "Cheese board", "Cherry"],
    ["pastry board", "Pastry board", "Maple"],
    ["ash charcuterie board", "Charcuterie board", "Ash"],
  ] as const) {
    const recipe = board(title.toLowerCase().replace(/\s+/g, "-"), title);
    assertOwnParts(prompt, recipe);
    const plan = buildPlan(buildRecipe(recipe, prompt).project);
    assert.ok(plan.bom.some((b) => b.name.startsWith(species)), `${prompt} Buy ${plan.bom.map((b) => b.name).join(", ")}`);
  }
  // Synonym of cutting board: the prompt is "chopping board", the recipe is a learned chopping board.
  const chopping = board("chopping-board", "Chopping board", { synonyms: ["cutting-board"] });
  assertOwnParts("chopping board", chopping);
  assert.match(buildPlan(buildRecipe(chopping, "chopping board").project).bom.map((b) => b.name).join(" "), /Maple/);
  // Near-miss: the part truly is plywood, so the Buy stays plywood. A knife block is not a food surface.
  const ply = board("ply-board", "Cutting board", { parts: [{ role: "deck", name: "Board", box: [0, 0, 0, 1, 1, 1], kind: "panel", stock: "plywood-3-4-4x8" }] as Recipe["parts"] });
  const plyPlan = buildPlan(buildRecipe(ply, "plywood cutting board").project);
  assert.ok(plyPlan.bom.some((b) => /plywood/i.test(b.name)), plyPlan.bom.map((b) => b.name).join(", "));
  const knife = generateFromPrompt("knife block maple");
  const knifePlan = buildPlan(knife);
  assert.equal(knifePlan.totals.estCostUsd, 78.94);
  assert.ok(knifePlan.bom.some((b) => /plywood/i.test(b.name)));
});

test("a typed stock a food surface is not cut from is said out loud, and the Buy names the stock the parts use", () => {
  for (const prompt of ["plywood cutting board", "2x4 cutting board", "cutting board from pvc", "lego cutting board"]) {
    const p = generateFromPrompt(prompt);
    const plan = buildPlan(p);
    assert.ok(plan.bom.some((b) => b.name === "Maple 1×4" && b.quantity > 0), `${prompt}: ${plan.bom.map((b) => `${b.quantity} ${b.name}`).join(", ")}`);
    assert.ok(!plan.bom.some((b) => b.quantity <= 0), `${prompt}: no empty Buy row`);
    if (!/lego/.test(prompt)) assert.match((p.notes ?? []).join(" "), /instead of the .* you typed/, prompt);
  }
});
