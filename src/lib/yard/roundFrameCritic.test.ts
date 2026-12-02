/**
 * Critic 2 (#463 r1): a round frame keeps the release build for prompts that are not a round
 * frame, the glass fits inside the ring, and a diameter in feet is honored.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { isRoundFrame } from "./roundFrame.ts";
import type { YardProject } from "./types.ts";

const rims = (p: YardProject) => p.panels.filter((x) => /^Rim \d+$/.test(x.name));
function outer(p: YardProject): number {
  const r = rims(p);
  return Math.max(...r.map((q) => q.position.x + q.size.width)) - Math.min(...r.map((q) => q.position.x));
}
/** Smallest distance from the ring centre to a rim's inner edge, doubled: the clear opening. */
function opening(p: YardProject): number {
  const D = outer(p), c = D / 2;
  let best = Infinity;
  for (const q of rims(p)) {
    const pts = (q.polygon?.pts ?? []).map(([x, z]) => [x + q.position.x, z + q.position.z]);
    const [, , a, b] = pts; // inner edge: corners 3 and 4
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((c - a[0]) * ex + (c - a[1]) * ez) / (ex * ex + ez * ez)));
    best = Math.min(best, Math.hypot(a[0] + t * ex - c, a[1] + t * ez - c));
  }
  return 2 * best;
}

describe("round frame: release builds stay, glass fits, feet count", () => {
  it("prompts that are not a round frame keep the release route", () => {
    for (const q of ["round trellis frame", "round greenhouse frame", "round trampoline frame", "round over edges picture frame 8x10", "round picture frame 8 by 10", "round table frame", "round tower", "round planter", "circular saw jig", "circular saw table"]) {
      assert.equal(isRoundFrame(q), false, q);
    }
    assert.equal(rims(generateFromPrompt("round trellis frame")).length, 0, "trellis");
    assert.match(generateFromPrompt("round over edges picture frame 8x10").name, /8×10/);
  });
  it("a round mirror inside a combined build is not laid flat beside it", () => {
    assert.equal(rims(generateFromPrompt("round mirror with shelf")).length, 0);
  });
  it("the glass fits inside the ring opening", () => {
    for (const q of ["round mirror 12 across", "round mirror 24 across", "circular mirror frame 30 inch diameter", "round mirror 36 inch diameter", "circular picture frame"]) {
      const p = generateFromPrompt(q);
      const g = p.panels.find((x) => x.type === "mirror" || x.type === "glass_panel");
      assert.ok(g, q);
      assert.ok(g!.size.width <= opening(p) - 0.0625, `${q}: glass ${g!.size.width} vs opening ${opening(p).toFixed(3)}`);
    }
  });
  it("a diameter in feet is the ring size", () => {
    assert.ok(Math.abs(outer(generateFromPrompt("round mirror 3 ft diameter")) - 36) < 0.25);
    assert.ok(Math.abs(outer(generateFromPrompt("round mirror 2 feet across")) - 24) < 0.25);
  });
  it("the near-miss list still routes: round mirror and circular frame do", () => {
    for (const q of ["round mirror", "circular mirror frame", "round wall frame", "oak round mirror frame", "frame for a round mirror", "round frame"]) assert.equal(isRoundFrame(q), true, q);
  });
});
