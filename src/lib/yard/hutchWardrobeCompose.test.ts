/**
 * #668 F1/F2/F4, #673 F1/F2, #674 compose (YS-31). Seams: prompt -> parts, notes, Buy and overall size.
 * - A door count qualified by its place ("2 upper doors", "3 top doors") is that set's count, and "no upper doors"
 *   is checked against the upper set, not every door in the case.
 * - A glass / sliding word in front of the place ("glass upper doors", "sliding lower doors") faces that set.
 * - "no rod" / "without hanging rod" / "skipping the rod" on a wardrobe, closet or armoire builds no rod.
 * - A freestanding tall case never stands on its depth: "wardrobe 72x24x84" is 72 W x 24 D x 84 H.
 * - "..., and a shelf in each door bay" / "shelves inside" is the host's shelf, not a second Shelf product.
 * Expected values are the typed counts and sizes.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { generateFromPrompt } from "./promptMain";
import { headerTitle } from "./pdf";
import { buildPlan } from "./report";

type P = ReturnType<typeof generateFromPrompt>;
const top = (p: P) => Math.max(...p.panels.map((x) => x.position.y + x.size.height));
const upper = (p: P, x: P["panels"][number]) => x.position.y + x.size.height / 2 > top(p) / 2;
function doors(p: P) {
  const d = p.panels.filter((x) => x.type === "door");
  return { up: d.filter((x) => upper(p, x)).length, low: d.filter((x) => !upper(p, x)).length };
}
const glass = (p: P) => p.panels.filter((x) => x.type === "glass_panel").map((x) => (upper(p, x) ? "U" : "L")).sort().join("");
const sliding = (p: P) => p.panels.filter((x) => x.name === "Sliding door").map((x) => (upper(p, x) ? "U" : "L")).sort().join("");
const asked = (p: P) => (p.notes ?? []).filter((n) => /you asked/i.test(n));

test("#668 F1: a door count qualified by its place is that set's count", () => {
  for (const [q, up, low] of [
    ["hutch 24 wide with 2 upper doors and 2 lower doors", 2, 2],
    ["hutch 48 wide with 3 upper doors and 2 lower doors", 3, 2],
    ["hutch 30 wide with two top doors and two bottom doors", 2, 2],
    ["hutch 36 wide with 3 upper doors", 3, 0],
    ["hutch 24 wide 72 tall with 2 upper doors", 2, 0],
  ] as const) {
    const p = generateFromPrompt(q);
    assert.deepEqual(doors(p), { up, low }, q);
    assert.deepEqual(asked(p).filter((n) => /\bdoors?\b/.test(n)), [], q);
  }
  // Not only hutches: a place word between the count and "doors" is still the count.
  for (const q of ["storage cabinet 24 wide with 2 bottom doors", "nightstand with 2 lower doors"]) {
    assert.equal(generateFromPrompt(q).panels.filter((x) => x.type === "door").length, 2, q);
  }
});

test("#668 F2: 'no upper doors' is checked against the upper set", () => {
  for (const q of ["hutch with no upper doors", "hutch with lower doors and no upper doors", "hutch 48 wide without upper doors"]) {
    const p = generateFromPrompt(q);
    assert.equal(doors(p).up, 0, q);
    assert.ok(doors(p).low >= 1, q);
    assert.deepEqual(asked(p), [], q);
  }
  // An unmet place count still says so: lower doors are built on a base that was asked to have none.
  const n = generateFromPrompt("hutch with no lower doors");
  if (doors(n).low) assert.ok(asked(n).some((x) => /no lower doors/.test(x)));
});

test("#668 F4: a glass or sliding word in front of the place faces that set only", () => {
  for (const [q, g, s] of [
    ["hutch with glass upper doors", "UU", ""],
    ["hutch with glass upper doors and lower doors", "UU", ""],
    ["hutch with glass lower doors and upper doors", "LL", ""],
    ["hutch 48 wide with glass bottom doors and top doors", "LL", ""],
    ["hutch with sliding upper doors", "", "UU"],
    ["hutch with sliding upper doors and lower doors", "", "UU"],
  ] as const) {
    const p = generateFromPrompt(q);
    assert.equal(glass(p), g, `${q}: glass`);
    assert.equal(sliding(p), s, `${q}: sliding`);
  }
  // Controls: the place-first wording already faced its set.
  assert.equal(glass(generateFromPrompt("hutch with upper glass doors and lower doors")), "UU");
});

test("#673 F1: a negated rod on a wardrobe, closet or armoire builds no rod", () => {
  for (const [q, stem] of [
    ["wardrobe with no rod", "Wardrobe"],
    ["closet without hanging rod", "Closet"],
    ["armoire no closet rod", "Armoire"],
    ["wardrobe skipping hanging rod", "Wardrobe"],
    ["wardrobe 36x22x72 without a clothes rod", "Wardrobe"],
    ["armoire 40 wide 72 tall with no hanging rod", "Armoire"],
    ["closet with no rods", "Closet"],
    ["closet without rods", "Closet"],
    ["walk in closet without a rod", "Closet"],
  ] as const) {
    const p = generateFromPrompt(q);
    const plan = buildPlan(p);
    assert.ok(p.name.startsWith(stem), `${q}: ${p.name}`);
    assert.deepEqual(p.panels.filter((x) => /\brod\b/i.test(x.name)).map((x) => x.name), [], q);
    assert.deepEqual(plan.bom.filter((b) => /\brod\b/i.test(b.name)).map((b) => b.name), [], q);
    assert.doesNotMatch(headerTitle(p), /with rod/i, q);
    assert.deepEqual(asked(p).filter((n) => /\brod\b/.test(n)), [], q);
    // A ruled-out closet rod is not typed stock either: no "Not closet rod: ... cut pegs from the closet rod".
    assert.doesNotMatch((p.notes ?? []).join("\n"), /\bNot (?:closet|hanging|clothes) rod\b/, q);
  }
  // No rod, so no hanger depth is owed: a 16" deep armoire or wardrobe with no rod is built, not refused.
  for (const q of ["armoire 36 wide 16 deep 72 tall with no rod", "wardrobe 36 wide 16 deep 72 tall with no rod"]) {
    const p = generateFromPrompt(q);
    assert.ok(!p.refused && p.panels.length > 0, `${q}: ${p.refused ?? "empty"}`);
  }
  for (const q of ["wardrobe", "wardrobe with rod", "closet with hanging rod", "armoire 40x22x72"]) {
    assert.ok(generateFromPrompt(q).panels.some((x) => /hanging rod/i.test(x.name)), `${q}: keeps its rod`);
  }
});

test("#673 F2: a freestanding tall case never stands on its depth", () => {
  for (const [q, size] of [
    ["wardrobe 72x24x84", [72, 24, 84]],
    ["wardrobe 72x84x24", [72, 24, 84]],
    ["armoire 70x22x80", [70, 22, 80]],
    ["pantry cabinet 72x16x84", [72, 16, 84]],
    ["wardrobe 60x24x80", [60, 24, 80]],
    ["linen closet 31.5x78x16", [31.5, 16, 78]],
    ["closet 72x84x24", [72, 24, 84]],
    ["tall cabinet 30x80x16", [30, 16, 80]],
  ] as const) {
    const p = generateFromPrompt(q);
    assert.deepEqual([p.overall.width, p.overall.depth, p.overall.height], size, q);
  }
});

test("#674: a shelf placed inside the host's bays is the host's shelf, not a second product", () => {
  for (const [q, w] of [
    ["credenza 60 wide with 2 doors, and a shelf in each door bay", 60],
    ["media console 72 wide with doors, and a shelf in each door bay", 72],
    ["sideboard 60 wide with 2 doors, and one shelf in each bay", 60],
    ["tv stand 60 wide with doors and adjustable shelves inside", 60],
    ["buffet 48 wide with 2 doors, and a shelf behind each door", 48],
  ] as const) {
    const p = generateFromPrompt(q);
    assert.doesNotMatch(p.name, /with shelf/i, q);
    assert.ok(!(p.notes ?? []).some((n) => n.startsWith("Combined:")), q);
    assert.equal(p.overall.width, w, q);
  }
  for (const q of ["desk, and a wall shelf", "bench and a shoe rack", "coffee table with an open shelf", "picture frame with a shelf"]) {
    assert.ok((generateFromPrompt(q).notes ?? []).some((n) => n.startsWith("Combined:")), `${q}: still two products`);
  }
});
