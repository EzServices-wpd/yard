/**
 * Row 841: a typed sliding / bypass / slider door count is a leaf count across the opening,
 * not the internal bay count. A count that would make strip doors keeps a width floor and says so.
 * A hinged door count is not this rule.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { generateFromPrompt } from "./promptMain.ts";

/** A hinged leaf narrower than this is a strip (frontSections LEAF_MIN). Sliding leaves use the same floor. */
const SLIDING_LEAF_MIN = 10.5;

const GARBLED = /earn keep(?!\s+their)/i;
const FALSE_COUNT = /You asked for \d+ (?:sliding|bypass|slider) doors; this [a-z]+ has \d+/;

function build(q: string) {
  const p = generateFromPrompt(q);
  const doors = (p.panels ?? []).filter((x) => x.name === "Sliding door");
  const notes = (p.notes ?? []).join("\n");
  return { p, doors, notes };
}

test("a typed sliding or bypass count that fits the opening is built across it", () => {
  const cases: [string, number][] = [
    ["credenza 72 wide 30 tall 18 deep with 4 sliding doors", 4],
    ["media console 72 wide with 4 sliding doors", 4],
    ["sideboard 60 wide with 3 sliding doors", 3],
    ["credenza 48 wide with 2 sliding doors", 2],
    ["cabinet 72 wide with 4 bypass doors", 4],
    ["buffet 66 wide with four slider doors", 4],
    ["bookcase 40 wide 72 tall 12 deep with 3 bypass doors", 3],
    ["wardrobe 72 wide 80 tall 24 deep with 4 sliding doors", 4],
    ["credenza 72 wide with 3 sliding doors", 3],
  ];
  for (const [q, n] of cases) {
    const { p, doors, notes } = build(q);
    assert.equal(doors.length, n, `${q}: ${doors.map((d) => d.size.width.toFixed(2)).join(",")}`);
    assert.ok(p.panels.some((x) => x.name === "Sliding track"), `${q}: no track`);
    assert.ok(doors.every((d) => d.size.width + 1e-6 >= SLIDING_LEAF_MIN), `${q}: ${doors.map((d) => d.size.width).join(",")}`);
    assert.doesNotMatch(notes, FALSE_COUNT, q);
    assert.doesNotMatch(notes, GARBLED, notes);
  }
});

test("an uncounted sliding ask still follows the bay fallback and does not invent a count note", () => {
  const { doors, notes } = build("credenza 72 wide 30 tall 18 deep with sliding doors");
  assert.equal(doors.length, 3);
  assert.doesNotMatch(notes, FALSE_COUNT);
  assert.doesNotMatch(notes, GARBLED);
});

test("a sliding count that cannot keep the door-width floor is cut back and explained", () => {
  const { doors, notes } = build("credenza 24 wide with 4 sliding doors");
  assert.ok(doors.length >= 1 && doors.length < 4, `built ${doors.length}`);
  assert.equal(doors.length, 2, doors.map((d) => d.size.width.toFixed(3)).join(","));
  assert.ok(doors.every((d) => d.size.width + 1e-6 >= SLIDING_LEAF_MIN), doors.map((d) => d.size.width).join(","));
  assert.match(notes, /You asked for 4 sliding doors/);
  assert.match(notes, /10 1\/2/);
  assert.doesNotMatch(notes, FALSE_COUNT);
  assert.doesNotMatch(notes, GARBLED);
});

test("a hinged door count on a narrow box is not treated as sliding doors", () => {
  const p = generateFromPrompt("credenza 24 wide with 4 doors");
  const hinged = (p.panels ?? []).filter((x) => x.type === "door");
  const notes = (p.notes ?? []).join("\n");
  assert.equal(hinged.length, 4, hinged.map((d) => `${d.name} ${d.size.width.toFixed(2)}`).join(", "));
  assert.equal(p.panels.filter((x) => x.name === "Sliding door" || x.name === "Sliding track").length, 0);
  assert.doesNotMatch(notes, /sliding door/i);
  assert.doesNotMatch(notes, /10 1\/2/);
});

test("face words and pairs between the count and 'doors' are the same typed sliding count", () => {
  const cases: [string, number][] = [
    ["credenza 48 wide with 3 sliding glass doors", 3],
    ["credenza 72 wide with 2 glass sliding doors", 2],
    ["cabinet 72 wide with 2 slatted sliding doors", 2],
    ["sideboard 72 wide with 4 frosted sliding doors", 4],
    ["wardrobe 72 wide with 3 mirrored sliding doors", 3],
    ["credenza 72 wide with a pair of sliding doors", 2],
    ["wardrobe 72 wide with two pairs of sliding doors", 4],
    ["credenza 72 wide with 2 bypass glass doors", 2],
  ];
  for (const [q, n] of cases) {
    const p = generateFromPrompt(q);
    const leaves = (p.panels ?? []).filter((x) => x.name === "Sliding door");
    assert.equal(leaves.length, n, q);
    assert.doesNotMatch((p.notes ?? []).join("\n"), FALSE_COUNT, q);
  }
  const { doors, notes } = build("credenza 24 wide with 4 sliding glass doors");
  assert.equal(doors.length, 2);
  assert.match(notes, /You asked for 4 sliding glass doors\. 2 doors are built/);
});

test("a count of something else before a sliding ask is not the door count", () => {
  for (const q of ["credenza 72 wide with 4 shelves and sliding doors", "credenza 72 wide with 3 drawers and sliding glass doors"]) {
    const { doors, notes } = build(q);
    assert.notEqual(doors.length, q.includes("4 shelves") ? 4 : -1, q);
    assert.doesNotMatch(notes, /You asked for \d+ (?:shelves|drawers)/, q);
  }
});
