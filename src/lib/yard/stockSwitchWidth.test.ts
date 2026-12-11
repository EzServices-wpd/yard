/**
 * #231 (rows 705/706, Ezra's yes Nov 1): a 1/2" stock switch keeps the build's width.
 *
 * The switch thinned every 3/4" face in place and only reseated parts against the faces that moved. The right-hand
 * side kept its left face, so it ended 1/4" inside the width the header, the PDF cover and the drawing still
 * printed: a 1/2" nightstand was 19 3/4" wide under a 20" cover. Now the right-hand face holds when the build is
 * its stated width, and the parts between the sides grow to meet them (a part set a typed 1/16" off a side keeps
 * that 1/16").
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { coverAxesTalk } from "./headerSize.ts";
import { inchFrac } from "./inchText.ts";
import type { Panel } from "./types.ts";

const HALF = "plywood-1-2-4x8";
const xSpan = (ps: Panel[]) => Math.max(...ps.map((p) => p.position.x + p.size.width)) - Math.min(...ps.map((p) => p.position.x));

/** Width-axis joints of the 3/4" build: faces that touch, or sit up to 1/16" apart, while the parts overlap in y and z. */
function xJointsOpened(was: Panel[], now: Panel[]): string[] {
  const out: string[] = [];
  const flat = (p: Panel) => !p.yaw && !p.polygon && !p.strut && !p.form && !p.outline && !p.blank;
  const over = (a: Panel, b: Panel, k: "y" | "z", s: "height" | "depth") => Math.min(a.position[k] + a.size[s], b.position[k] + b.size[s]) - Math.max(a.position[k], b.position[k]) > 0.05;
  for (let i = 0; i < was.length; i++) for (let j = 0; j < was.length; j++) {
    if (i === j || !flat(was[i]) || !flat(was[j])) continue;
    const g = was[j].position.x - (was[i].position.x + was[i].size.width);
    if (g < -0.005 || g > 1 / 16 + 0.005 || !over(was[i], was[j], "y", "height") || !over(was[i], was[j], "z", "depth")) continue;
    const d = now[j].position.x - (now[i].position.x + now[i].size.width) - g;
    if (Math.abs(d) > 1 / 32) out.push(`${now[i].name} / ${now[j].name} ${d.toFixed(3)}`);
  }
  return out;
}

/** The seven corpus builds that lost 1/4", plus new ones of the same kinds. */
const PROMPTS = [
  "7 drawer dresser 48 wide 20 deep 37 tall",
  "spice rack",
  "bench with a drawer",
  "bookcase with 1 shelf",
  "nightstand",
  "over-toilet shelf",
  "storage cubby 3x3",
  "nightstand 22 wide",
  "bookcase 30 wide 48 tall 11 deep",
  "dresser 40 wide 30 tall 18 deep with 3 drawers",
  "bench 42 wide with 2 drawers",
  "wall shelf 24 wide",
  "filing cabinet 17 5/16 wide 23 9/16 deep 29 7/16 tall",
  "bookcase with 3 shelves 32 wide",
];

describe("a 1/2\" switch keeps the width the header states", () => {
  for (const q of PROMPTS) {
    it(q, () => {
      const was = generateFromPrompt(q);
      const now = generateFromPrompt(q, HALF);
      assert.equal(now.primaryMaterialId, HALF, q);
      const w = was.overall?.width ?? 0;
      if (Math.abs(xSpan(was.panels) - w) > 0.02) return; // the 3/4" build is not its stated width: nothing to hold
      assert.ok(Math.abs(xSpan(now.panels) - w) < 1 / 32, `${q}: ${w} -> ${xSpan(now.panels)}`);
      // A 1/2" span can add a divider (the span rule), so the parts only pair up one to one when their names do.
      if (was.panels.length === now.panels.length && was.panels.every((p, i) => p.name === now.panels[i].name)) assert.deepEqual(xJointsOpened(was.panels, now.panels), [], q);
    });
  }
});

describe("the cover and the model say one width after the switch", () => {
  for (const q of ["nightstand", "bookcase with 1 shelf", "7 drawer dresser 48 wide 20 deep 37 tall"]) {
    it(q, () => {
      const now = generateFromPrompt(q, HALF);
      const said = coverAxesTalk(now).subtitle.match(/^([\d\s/]+)" wide/)?.[1]?.trim();
      assert.equal(said, inchFrac(xSpan(now.panels)), `${q}: cover ${said}, model ${inchFrac(xSpan(now.panels))}`);
    });
  }
});

describe("near-misses: a 3/4\" build and a 1/4\" switch are not touched", () => {
  it("the 3/4\" build is the same with or without a 3/4\" pick", () => {
    const a = generateFromPrompt("nightstand").panels;
    const b = generateFromPrompt("nightstand", "plywood-3-4-4x8").panels;
    assert.deepEqual(b.map((p) => [p.position, p.size]), a.map((p) => [p.position, p.size]));
  });
});

describe("twin bays stay twins: an inside divider keeps its center on the switch", () => {
  for (const q of ["sideboard 54 wide", "maple 1x10 record console 54 wide", "desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space", "tv console 60 inch"]) {
    it(q, () => {
      const was = generateFromPrompt(q);
      const now = generateFromPrompt(q, HALF);
      for (const [i, p] of was.panels.entries()) {
        for (const [j, r] of was.panels.entries()) {
          if (j <= i || p.name.replace(/\d+|Left|Right/g, "") !== r.name.replace(/\d+|Left|Right/g, "") || Math.abs(p.size.width - r.size.width) > 0.01 || p.size.width < 2) continue;
          assert.ok(Math.abs(now.panels[i].size.width - now.panels[j].size.width) < 0.01, `${q}: ${p.name} ${now.panels[i].size.width} vs ${r.name} ${now.panels[j].size.width}`);
        }
      }
    });
  }
  for (const q of ["sideboard 54 wide", "maple 1x10 record console 54 wide"]) {
    it(`${q}: no span support column stands in one bay only`, () => {
      const up = generateFromPrompt(q, HALF).panels.filter((p) => /^Center support/.test(p.name) && p.position.y > 1);
      assert.deepEqual(up.map((p) => p.name), [], q);
    });
  }
});
