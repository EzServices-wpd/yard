/**
 * #660 F1: an armoire or a garment / clothing rack is a hanging build. It is the wardrobe class (a rod in a carcase;
 * a rack is open, no doors), titled for what was typed, never a shapeless Storage unit, a model stand-in or a Closet.
 * A typed "closet rod" is the host's rod, not a second Closet product built beside it ("Wardrobe with Closet").
 * #660 F2: a toy train's boiler and stack are a 1 1/4" hardwood dowel, not the closet-rod SKU (I11 closet wording).
 * Expected sizes are the typed ones; the rod is the part a person hangs clothes on.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { generateFromPrompt } from "./promptMain";
import { headerTitle } from "./pdf";
import { buildPlan } from "./report";
import { checkBuild } from "./invariants";

function built(q: string) {
  const p = generateFromPrompt(q);
  const plan = buildPlan(p);
  const text = [...(p.notes ?? []), ...plan.instructions.map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`), ...plan.bom.map((b) => `${b.name} ${b.notes ?? ""}`)].join("\n");
  return { p, plan, text, hud: headerTitle(p), v: checkBuild(p, q, plan) };
}
const rods = (p: ReturnType<typeof generateFromPrompt>) => p.panels.filter((x) => /\brod\b/i.test(x.name));
const doors = (p: ReturnType<typeof generateFromPrompt>) => p.panels.filter((x) => /\bdoor\b/i.test(x.name));

test("an armoire or a garment rack hangs clothes on a rod, titled for what was typed, at the typed size", () => {
  for (const [q, stem, size] of [
    ["armoire 40x22x72 with rod and drawers", "Armoire", [40, 22, 72]],
    ["armoire 36x22x72", "Armoire", [36, 22, 72]],
    ["armoire 30 wide 70 tall with doors", "Armoire", null],
    ["armoire with a closet rod", "Armoire", null],
    ["garment rack 48x20x72", "Garment rack", [48, 20, 72]],
    ["clothing rack 48x20x72", "Clothing rack", [48, 20, 72]],
    ["clothes rack 40 wide 66 tall", "Clothes rack", null],
  ] as const) {
    const { p, text, hud, v } = built(q);
    assert.ok(p.name.startsWith(stem) && hud.startsWith(stem), `${q}: ${p.name} / ${hud}`);
    assert.doesNotMatch(`${p.name} ${hud}`, /closet|storage unit/i, q);
    assert.ok(rods(p).length >= 1, `${q}: builds a rod`);
    if (size) assert.deepEqual([p.overall.width, p.overall.depth, p.overall.height], size, q);
    if (!/closet/.test(q)) assert.doesNotMatch(text, /\bcloset\b/i, q);
    assert.deepEqual(v.filter((x) => x.id === "I11" || x.id === "I37"), [], `${q}: ${JSON.stringify(v)}`);
    if (/rack/.test(q)) assert.equal(doors(p).length, 0, `${q}: a rack is open`);
  }
});

test("a jewelry, TV / media or computer armoire is not a clothes armoire: no hanging rod", () => {
  for (const q of ["jewelry armoire", "tv armoire", "media armoire 40 wide", "computer armoire"]) {
    assert.equal(rods(built(q).p).length, 0, q);
  }
});

test("a typed rod that cannot hang says so; it is never silently dropped", () => {
  for (const q of ["armoire 30 wide 20 deep 30 tall with rod", "garment rack 30 wide 20 deep 24 tall", "wardrobe 30 wide 20 deep 30 tall with a closet rod"]) {
    const { p } = built(q);
    assert.ok(rods(p).length >= 1 || (p.notes ?? []).some((n) => /\brod\b/i.test(n)), `${q}: ${p.name} ${JSON.stringify(p.notes)}`);
  }
});

test("a closet rod typed on a wardrobe or armoire is its rod, not a second Closet beside it", () => {
  for (const q of ["wardrobe with closet rod", "wardrobe 40 wide 72 tall with a closet rod", "wardrobe with closet pole", "armoire with closet rods"]) {
    const { p, hud } = built(q);
    assert.doesNotMatch(`${p.name} ${hud}`, /closet|^(?:Wardrobe|Armoire) with/i, `${q}: ${p.name}`);
    assert.ok(!(p.notes ?? []).some((n) => /^Combined:/.test(n)), q);
    assert.ok(p.overall.width <= 48, `${q}: one carcase, ${p.overall.width}" wide`);
    assert.ok(rods(p).length >= 1, q);
  }
  // Two real products still join.
  assert.match(built("desk and a bookcase").p.name, /Desk with Bookcase|Bookcase with Desk/);
});

test("real closets keep their closet build and wording", () => {
  const linen = built("linen closet 31.5 wide 16 deep 78 tall").p;
  assert.deepEqual([linen.overall.width, linen.overall.depth, linen.overall.height], [31.5, 16, 78]);
  for (const q of ["walk-in closet 6 ft wide", "reach-in closet with rod 72 wide 96 tall", "closet with rod 48 wide 84 tall"]) {
    const { p, plan } = built(q);
    assert.match(p.name, /closet/i, q);
    assert.ok(plan.bom.some((b) => b.catalogId === "closet-rod" && /^Closet rod/.test(b.name)), q);
  }
});

test("a toy train's boiler is a 1 1/4 inch dowel: no closet rod on the Buy list or in the notes", () => {
  for (const q of ["wooden toy train in pine", "toy train 24 long from 2x4", "toy train 30 long from 2x6", "wooden toy train 18 long from pine 2x4", "toy train 60 long from 2x6"]) {
    const { p, plan, text, v } = built(q);
    assert.ok(p.instances.some((i) => i.role === "boiler" || /boiler/i.test(i.name ?? "")) || /boiler/i.test(text), `${q}: has a boiler`);
    assert.doesNotMatch(text, /\bcloset\b/i, q);
    assert.ok(!plan.bom.some((b) => b.catalogId === "closet-rod"), q);
    const dowel = plan.bom.find((b) => b.catalogId === "dowel-1-1-4-36");
    assert.ok(dowel && (dowel.estimatedCost ?? 0) > 0, `${q}: ${plan.bom.map((b) => b.name).join("; ")}`);
    assert.deepEqual(v.filter((x) => x.id === "I11"), [], `${q}: ${JSON.stringify(v)}`);
  }
});

test("Critic #673: a use-named armoire, a ruled-out rod and a shallow rack never build a clothes rod", () => {
  // A bar, liquor, wine, office, pantry or linen armoire (or an armoire dresser) is another cabinet: no hanging rod, no "with rod" header.
  for (const q of ["bar armoire", "liquor armoire 36x20x60", "wine armoire", "office armoire 40x24x72", "pantry armoire", "coffee bar armoire", "armoire dresser"]) {
    const { p, hud } = built(q);
    assert.equal(rods(p).length, 0, q);
    assert.doesNotMatch(hud, /with rod/i, q);
  }
  // "no rod" / "shelves only" is honored: never a rod with a "with rod" header.
  for (const q of ["armoire with no rod", "armoire without a rod", "armoire with shelves and no rod", "armoire with shelves only"]) {
    const { p, hud } = built(q);
    assert.equal(rods(p).length, 0, q);
    assert.doesNotMatch(hud, /with rod/i, q);
  }
  // A garment rack too shallow for a hanger is refused, never a rodless box titled Garment rack.
  for (const q of ["garment rack 48x18x72", "kids garment rack 36x16x48", "clothes rack 40x18x66"]) {
    const p = generateFromPrompt(q);
    assert.ok(p.refused || rods(p).length >= 1, `${q}: ${p.name}`);
  }
});

test("Critic #673: an armoire or a garment rack triple stands up (W x D x H), never laid on its back", () => {
  for (const [q, size] of [
    ["armoire 72x24x84", [72, 24, 84]],
    ["armoire 96x24x84", [96, 24, 84]],
    ["garment rack 72x20x72", [72, 20, 72]],
    ["garment rack 48x20x48", [48, 20, 48]],
  ] as const) {
    const { p } = built(q);
    assert.deepEqual([p.overall.width, p.overall.depth, p.overall.height], size, q);
  }
  // An unsized rack with a shelf is still full height, not an 18" shelf unit with rods in it.
  assert.ok(built("garment rack with top shelf 48 wide").p.overall.height >= 66);
});

test("Critic #673: a closet rod typed on a non-hanging host is never the stock the host is built from", () => {
  for (const q of ["desk with closet rod", "nightstand with closet rod", "bookshelf with closet rod", "mudroom bench with closet rod", "hutch with closet rod"]) {
    const { plan, v } = built(q);
    assert.ok(!plan.bom.some((b) => b.catalogId === "closet-rod" && (b.quantity ?? 0) > 2), `${q}: ${plan.bom.map((b) => b.name).join("; ")}`);
    assert.deepEqual(v.filter((x) => x.id === "C15"), [], `${q}: ${JSON.stringify(v)}`);
  }
});
