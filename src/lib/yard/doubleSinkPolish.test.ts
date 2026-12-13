/**
 * #644 F2 / F4 / 36" fallback. A double-sink vanity typed with no drawers keeps its two sink bays and the
 * note that says so. Common ways of saying "two sinks" route to two sink bays; doors and drawers counted
 * by two stay one sink. A double asked at 36" builds the same box as a single sink at 36".
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { checkBuild } from "./invariants.ts";
import type { Panel } from "./types.ts";

const sinkLeaves = (ps: Panel[]) => ps.filter((p) => /^(?:left|right) sink\b/i.test(p.name));
const bays = (ps: Panel[]) => new Set(sinkLeaves(ps).map((p) => p.name.split(" ")[0].toLowerCase()));
const drawerParts = (ps: Panel[]) => ps.filter((p) => p.type === "drawer" || /\bdrawer\b/i.test(p.name));
const sinkNote = (notes: string[]) => notes.find((n) => /two sink bays/.test(n));

describe("F2: no-drawer double-sink vanity keeps its sink bays and note", () => {
  for (const q of ["double sink vanity no drawers 60 wide", "double sink vanity without drawers 60 wide", "double sink vanity with no drawers", "double sink vanity, doors only, 60 wide"]) {
    it(q, () => {
      const p = generateFromPrompt(q);
      assert.equal(drawerParts(p.panels).length, 0, "no drawer parts");
      assert.deepEqual([...bays(p.panels)].sort(), ["left", "right"]);
      assert.equal(sinkLeaves(p.panels).length, 4, "a pair of doors under each sink");
      const note = sinkNote(p.notes ?? []);
      assert.ok(note, "sink-bay note kept");
      assert.match(note!, /^Sink base with 4 doors in two sink bays and a (?:toe kick|kick strip)\./);
      assert.doesNotMatch(note!, /\d+ drawers?/, "note claims no drawers");
      assert.match(note!, /A false front sits under each sink/);
      // The two bays fill the front: no empty center bay where a deleted drawer bank stood.
      const leaves = sinkLeaves(p.panels).sort((a, b) => a.position.x - b.position.x);
      for (let i = 1; i < leaves.length; i++) assert.ok(leaves[i].position.x - (leaves[i - 1].position.x + leaves[i - 1].size.width) < 2, `gap before ${leaves[i].name}`);
      assert.deepEqual(checkBuild(p, q).map((v) => v.msg), [], q);
    });
  }
  it("a plain double-sink vanity still gets its center drawers", () => {
    const p = generateFromPrompt("double sink vanity 60 wide");
    assert.equal(p.panels.filter((x) => /drawer front/i.test(x.name)).length, 3);
    assert.match(sinkNote(p.notes ?? [])!, /4 doors in two sink bays and 3 drawers between them/);
  });
});

describe("F4: natural two-sink phrasings route to two sink bays", () => {
  for (const q of [
    "sink vanity for two",
    "bathroom vanity for two people 60 wide",
    "two-person bathroom vanity",
    "vanity with a sink on each side",
    "60 inch vanity with sinks at both ends",
    "bathroom cabinet with two sinks",
    "bathroom cabinet with 2 sinks 72 wide",
    "his and her bathroom vanity",
  ]) {
    it(q, () => {
      const p = generateFromPrompt(q);
      assert.deepEqual([...bays(p.panels)].sort(), ["left", "right"], q);
      assert.ok(sinkNote(p.notes ?? []), "two sink bays note");
    });
  }
  for (const q of ["sink vanity with two doors", "sink vanity with two drawers", "2-drawer sink vanity", "double door sink vanity", "bathroom vanity with drawers on each side", "bathroom vanity for two drawers", "sink vanity 2 doors 36 wide"]) {
    it(`stays one sink: ${q}`, () => {
      const p = generateFromPrompt(q);
      assert.equal(sinkLeaves(p.panels).length, 0, q);
      assert.equal(sinkNote(p.notes ?? []), undefined);
    });
  }
});

describe('36" fallback: a double asked at 36" is the single-sink box', () => {
  it("same parts as a single sink at 36 wide, plus the one-bay note", () => {
    const d = generateFromPrompt("double sink vanity 36 wide");
    const s = generateFromPrompt("sink vanity 36 wide");
    const shape = (ps: Panel[]) => ps.map((p) => [p.name, p.size.width, p.size.height, p.size.depth].join("|")).sort();
    assert.deepEqual(shape(d.panels), shape(s.panels));
    assert.ok((d.notes ?? []).includes('You asked for two sinks. This 36" width fits one sink, so this vanity has one sink bay.'));
  });
});
