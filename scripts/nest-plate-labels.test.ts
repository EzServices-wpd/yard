import assert from "node:assert/strict";
import test from "node:test";
import { fitNestLabel, MIN_LABEL_PX } from "../src/components/workspace/nest-plate.tsx";
import { nestLabelLayout } from "../src/lib/yard/inchText.ts";

/**
 * Cut-sheet labels stay readable (plan drawer legibility): a label never renders under MIN_LABEL_PX tall.
 * Roomy sheets keep the full label, tight ones drop to the piece letter, and a piece too small for the letter draws no text.
 * `scale` is rendered px per sheet inch: 535 / 96 at 1440 wide, 349 / 96 at 390 wide.
 */
const DESK = 535 / 96;
const PHONE = 349 / 96;
const piece = (width: number, height: number, label = "A") => ({ x: 10, y: 20, width, height, label, name: "Side panel" });
const fit = (p: ReturnType<typeof piece>, scale: number | null) => fitNestLabel(p, nestLabelLayout(p), scale);

test("not measured yet: the label is drawn as laid out", () => {
  const p = piece(30, 20);
  assert.deepEqual(fit(p, null), nestLabelLayout(p));
  assert.deepEqual(fit(p, 0), nestLabelLayout(p));
});

test("a big piece keeps its letter, size and name where they fit", () => {
  const f = fit(piece(58.5, 20.75), DESK)!;
  assert.equal(f.text, "A");
  assert.ok(f.dims && f.name);
  assert.ok(f.fontSize * DESK >= MIN_LABEL_PX);
});

test("a mid piece at phone width drops the size and name lines, keeps a letter of 8 px or more", () => {
  const p = piece(20, 14);
  const full = nestLabelLayout(p);
  assert.ok(full.dims, "desktop layout has a size line");
  const f = fit(p, PHONE)!;
  assert.equal(f.text, "A");
  assert.equal(f.dims, null);
  assert.equal(f.name, false);
  assert.ok(f.fontSize * PHONE >= MIN_LABEL_PX - 1e-9);
  assert.equal(f.anchor, "middle");
  assert.equal(f.y, p.y + p.height / 2 + f.fontSize * 0.35, "letter alone is centred");
});

test("a thin strip with room keeps its one-line label; a thinner one falls to the letter", () => {
  const roomy = piece(40, 5.5, "E");
  assert.deepEqual(fit(roomy, DESK), nestLabelLayout(roomy));
  const thin = piece(40, 2, "E");
  const f = fit(thin, DESK)!;
  assert.equal(f.text, "E");
  assert.ok(f.fontSize * DESK >= MIN_LABEL_PX - 1e-9);
  assert.equal(f.anchor, "start");
  assert.equal(f.rotate, 0);
});

test("a narrow upright strip turns its letter along the strip", () => {
  const f = fit(piece(2, 40, "K"), DESK)!;
  assert.equal(f.text, "K");
  assert.equal(f.rotate, 90);
  assert.ok(f.fontSize * DESK >= MIN_LABEL_PX - 1e-9);
});

test("a piece too small for even the letter draws no text", () => {
  assert.equal(fit(piece(40, 1.2, "E"), PHONE), null, "1.2 in is 4 px on a phone");
  assert.equal(fit(piece(1, 1), DESK), null);
  assert.equal(fit(piece(0, 0), DESK), null);
  assert.equal(fit(piece(0, 30), DESK), null);
});

test("a piece with no letter falls back to the same ? mark the full layout uses", () => {
  const p = { ...piece(40, 2), label: "" };
  assert.equal(fit(p, DESK)!.text, "?");
});

test("every label that is drawn is 8 px or taller at both widths, for a sweep of piece sizes", () => {
  for (const scale of [PHONE, DESK, 2.5]) {
    for (const w of [1, 1.5, 2, 3, 5, 5.9, 6, 8, 12, 20, 36, 58.5, 96]) {
      for (const h of [1, 1.5, 2, 3, 5, 5.9, 6, 8, 12, 20, 36, 48]) {
        const p = piece(w, h);
        const f = fit(p, scale);
        if (!f) continue;
        assert.ok(f.fontSize * scale >= MIN_LABEL_PX - 1e-9, `letter ${w}x${h} @${scale}`);
        if (f.dims) assert.ok(Math.min(2.4, f.fontSize * 0.42) * scale >= MIN_LABEL_PX - 1e-9, `size line ${w}x${h} @${scale}`);
        if (f.name) assert.ok(Math.min(2.2, f.fontSize * 0.38) * scale >= MIN_LABEL_PX - 1e-9, `name ${w}x${h} @${scale}`);
      }
    }
  }
});
