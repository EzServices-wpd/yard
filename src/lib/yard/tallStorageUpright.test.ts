/**
 * Freestanding tall storage stands up. An unlabeled triple whose one tall number
 * only makes sense as a height is that height, in any slot and any joiner.
 * Explicit wide/deep/tall words, and every non-tall family, keep the axes they have.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";

function box(prompt: string) {
  const p = generateFromPrompt(prompt);
  return { p, w: p.overall.width, h: p.overall.height, d: p.overall.depth };
}

function near(got: number, want: number, tol = 0.75) {
  assert.ok(Math.abs(got - want) <= tol, `expected ${want} ± ${tol}, got ${got}`);
}

/** Height is the standing number, and it is strictly the largest axis. */
function stands(prompt: string, width: number, depth: number, height: number) {
  const { p, w, h, d } = box(prompt);
  near(w, width);
  near(d, depth, 1.25);
  near(h, height);
  assert.ok(h > w + 0.5 && h > d + 0.5, `${prompt} is not standing: ${w}×${h}×${d}`);
  return p;
}

test("tall storage typed 48×24×72 stands: width × depth × height, not on its back", () => {
  const wardrobe = stands("wardrobe 48x24x72", 48, 24, 72);
  assert.match(wardrobe.name, /48" × 24" × 72"/);
  assert.doesNotMatch(wardrobe.name, /48" × 72" × 24"/);

  stands("pantry 30x16x84", 30, 16, 84);
  stands("closet 60x24x84", 60, 24, 84);
  stands("closet 60x24x84 with sliding doors", 60, 24, 84);
  stands("closet 60 by 24 by 84 with bypass doors", 60, 24, 84);
});

test("synonym heads in the same family stand, including a cabinet whose name says tall", () => {
  stands("coat closet 40x22x80", 40, 22, 80);
  stands("pantry cabinet 24x16x84", 24, 16, 84);
  stands("linen closet 24x16x80", 24, 16, 80);
  stands("hall closet 36x24x80", 36, 24, 80);
  stands("tall cabinet 24x16x84", 24, 16, 84);
  stands("utility cabinet 30x72x16", 30, 16, 72);
  stands("garage cabinet 36x72x18", 36, 18, 72);
  stands("hutch 48x72x18", 48, 18, 72);
  // Already upright on the furniture read — the rule must reproduce it, not spin it.
  stands("broom cabinet 18x14x80", 18, 14, 80);
  stands("utility cabinet 30x16x72", 30, 16, 72);
});

test("the same triple stands in every slot, with x, by, or inch marks", () => {
  for (const q of ["wardrobe 48x24x72", "wardrobe 48x72x24", "wardrobe 48 by 24 by 72"]) {
    stands(q, 48, 24, 72);
  }
  stands('wardrobe 48" x 24" x 72"', 48, 24, 72);
  stands("wardrobe 24x48x72", 24, 48, 72);
});

test("the first typed number stays the width: a wide low cabinet is not stood on end", () => {
  for (const q of [
    "storage cabinet 72x18x36",
    "kitchen cabinet 72x24x36",
    "base cabinet 72x24x34.5",
    "buffet cabinet 72x18x34",
    "hutch 72x18x36",
    "filing cabinet 72x24x30",
    "closet 72x60x24",
    "wardrobe 72x48x24",
  ]) {
    const { w } = box(q);
    near(w, 72);
  }
});

test("explicit wide / deep / tall words keep the typed axes, even when width is the long side", () => {
  const upright = box("wardrobe 48 wide 24 deep 72 tall");
  near(upright.w, 48);
  near(upright.h, 72);
  near(upright.d, 24);
  const wide = box("wardrobe 72 wide 24 deep 48 tall");
  near(wide.w, 72);
  near(wide.h, 48);
  near(wide.d, 24);
  assert.ok(wide.w > wide.h, "a typed width stays the width");
});

test("near-miss: a dining table, a desk, a dresser, a bookcase, a wall cabinet and an island do not move", () => {
  const table = box("dining table 72x36x30");
  near(table.w, 72);
  near(table.h, 30);
  near(table.d, 36);
  const desk = box("desk 60x30x29");
  near(desk.w, 60);
  near(desk.h, 29);
  near(desk.d, 30);
  const dresser = box("dresser 72x20x36");
  near(dresser.w, 72);
  near(dresser.h, 36);
  near(dresser.d, 20);
  const book = box("bookcase 36x84x12");
  near(book.w, 36);
  near(book.h, 84);
  near(book.d, 12);
  const wall = box("wall cabinet 30x15x72");
  near(wall.w, 30);
  near(wall.h, 72);
  near(wall.d, 15);
  const island = box("kitchen island 72x36x36");
  near(island.w, 72);
  near(island.h, 36);
  near(island.d, 36);
});

test("the linen 31.5×78×16 triple stays the upright canary", () => {
  const linen = stands("linen closet 31.5x78x16", 31.5, 16, 78);
  assert.match(linen.name, /31 1\/2" × 16" × 78"/);
  const by = stands("linen closet 31.5 by 78 by 16", 31.5, 16, 78);
  assert.equal(by.panels.length, linen.panels.length);
});
