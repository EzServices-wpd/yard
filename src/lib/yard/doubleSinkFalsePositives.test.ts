/**
 * #655 r1. A sink vanity only becomes a two-sink vanity when the prompt counts sinks. "for two <thing>" counts the thing,
 * a sink said to be absent is no sink, and a bathroom cabinet named with two sinks keeps the vanity the builder made
 * instead of falling to the no-class stand-in body.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { asksDoubleSink } from "./sinkVanity.ts";
import { checkBuild } from "./invariants.ts";
import type { Panel } from "./types.ts";

const bays = (ps: Panel[]) => new Set(ps.filter((p) => /^(?:left|right) sink\b/i.test(p.name)).map((p) => p.name.split(" ")[0].toLowerCase()));
const noClass = (q: string) => checkBuild(generateFromPrompt(q), q).map((v) => v.msg).filter((m) => /no-class/.test(m));

describe("#655 F-FP: for two <thing> is not a sink count", () => {
  for (const q of [
    "bathroom vanity 60x21x34 with a drawer for two toothbrushes",
    "bathroom vanity 60x21x34 with doors, for two shoe pairs",
    "bathroom vanity for two hair dryers",
    "bathroom vanity 60x21x34 no sink, for two",
    "bathroom vanity 48x21x34 with room for two baskets",
  ]) {
    it("single: " + q, () => {
      assert.equal(asksDoubleSink(q.toLowerCase()), false, q);
    });
  }
  for (const q of ["bathroom vanity for two toothbrushes", "bathroom vanity 60x21x34 with doors, for two shoe pairs", "bathroom vanity 60x21x34 no sink, for two"]) {
    it("builds one sink bay set: " + q, () => assert.equal(bays(generateFromPrompt(q).panels).size, 0, q));
  }
  for (const q of ["bathroom vanity for two", "bathroom vanity, for two, 60x21x34", "bathroom vanity for two kids", "bathroom vanity for two people", "bathroom vanity for two 60x21x34"]) {
    it("still two sinks: " + q, () => assert.deepEqual([...bays(generateFromPrompt(q).panels)].sort(), ["left", "right"], q));
  }
});

describe("#655 F-VESSEL: a describing word between the count and the sink", () => {
  for (const q of ["vanity 60x21x34 with two vessel sinks", "dual vessel sink vanity 60x21x34", "bathroom vanity with two undermount sinks"]) {
    it(q, () => assert.deepEqual([...bays(generateFromPrompt(q).panels)].sort(), ["left", "right"], q));
  }
  for (const q of ["sink vanity 36x21x34 with two doors", "bathroom vanity with two drawer sink base", "sink vanity with two shelves"]) {
    it("single: " + q, () => assert.equal(asksDoubleSink(q), false, q));
  }
});

describe("#655 F-NOCLASS: a double-sink bathroom cabinet is built, not stood in", () => {
  for (const q of ["two sink bathroom cabinet", "double sink bathroom cabinet", "double sink bathroom cabinet 60 wide", "dual sink bath cabinet 72 wide", "2 sink bathroom cabinet"]) {
    it(q, () => {
      const p = generateFromPrompt(q);
      assert.deepEqual(noClass(q), [], "no no-class stand-in");
      assert.deepEqual([...bays(p.panels)].sort(), ["left", "right"], q);
    });
  }
});
