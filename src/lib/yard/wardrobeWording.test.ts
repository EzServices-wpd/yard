/**
 * #647 F7: a wardrobe (or any build that is not a closet) calls its rod a hanging rod. "Closet rod" is the store's
 * name for the stick; printed on a wardrobe it reads as closet template text (I11). Closets keep "closet rod".
 * The prompts here are not the reported list: a patch that only rewrites those prompts fails them.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { generateFromPrompt } from "./promptMain";
import { buildPlan } from "./report";
import { checkBuild } from "./invariants";

function built(q: string) {
  const p = generateFromPrompt(q);
  const plan = buildPlan(p);
  const text = [...(p.notes ?? []), ...plan.instructions.map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`), ...plan.bom.map((b) => `${b.name} ${b.notes ?? ""}`)].join("\n");
  return { p, plan, text, v: checkBuild(p, q, plan) };
}

test("a wardrobe with a rod never prints closet wording, in any size or front", () => {
  for (const q of [
    "wardrobe 40x22x76",
    "wardrobe 30 wide 70 tall with oak plywood doors",
    "wardrobe with a hanging rod 42 wide 74 tall",
    "wardrobe 44 wide 80 tall with 3 drawers",
    "kids wardrobe 32 wide 60 tall",
    "wardrobe 72 wide 84 tall with double hang",
    "wardrobe 36 wide 50 tall with shelves",
  ]) {
    const { p, plan, text, v } = built(q);
    assert.ok(p.panels.some((x) => /hanging rod/i.test(x.name)), `${q}: builds a rod`);
    assert.doesNotMatch(text, /\bcloset\b/i, q);
    assert.deepEqual(v.filter((x) => /closet wording/.test(x.msg)), [], q);
    // The stick is still the store's 1 1/4" closet rod: same catalog item and store listing, named for this build.
    const rod = plan.bom.find((b) => b.catalogId === "closet-rod");
    assert.ok(rod && /^Hanging rod 1-1\/4"/.test(rod.name), `${q}: ${rod?.name}`);
    assert.ok(rod.offers?.some((o) => /closet rod/i.test(o.title ?? "")), q);
    assert.ok(plan.bom.some((b) => b.catalogId === "closet-rod-sockets" && b.name === "Hanging rod sockets"), q);
  }
});

test("closets keep closet rod wording, and the linen closet is unchanged", () => {
  for (const q of ["reach-in closet 60 wide 84 tall with a rod", "coat closet 40 wide 80 tall 24 deep with a rod", "closet 48x24x84 with double hang"]) {
    const { plan, text, v } = built(q);
    assert.ok(plan.bom.some((b) => b.name === 'Closet rod 1-1/4" (8 ft)'), q);
    assert.ok(plan.bom.some((b) => b.name === "Closet rod sockets"), q);
    assert.match(text, /closet-rod sockets/, q);
    assert.deepEqual(v.filter((x) => /closet wording/.test(x.msg)), [], q);
  }
  const { p, plan } = built("linen closet 31.5 wide 78 tall 16 deep");
  assert.deepEqual([p.overall.width, p.overall.depth, p.overall.height], [31.5, 16, 78]);
  assert.equal(plan.totals.estCostUsd, 180.7);
  assert.equal(p.panels.length, 11);
});
