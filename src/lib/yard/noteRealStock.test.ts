/**
 * Notes that name stock name the stock the parts are cut from, after species, a typed board,
 * or a stock switch. The sentence stays the one the builder already writes.
 *
 *   npx tsx --test src/lib/yard/noteRealStock.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";

function note(q: string, material?: string): string {
  return (generateFromPrompt(q, material).notes ?? []).join("\n");
}

function stockLine(q: string, material?: string): string {
  return (generateFromPrompt(q, material).notes ?? []).join("\n");
}

describe("notes name the stock the parts are cut from", () => {
  it("a species stool names that species' 1×4, not the default plywood", () => {
    for (const [q, species] of [
      ["pine stool", "Pine"],
      ["oak stool", "Oak"],
      ["poplar stool", "Poplar"],
    ] as const) {
      const line = stockLine(q);
      assert.match(line, new RegExp(`${species} 1×4 legs, ${species} 1×4 seat and aprons`));
      assert.doesNotMatch(line, /plywood/);
      assert.match(line, /no craft stock was named/);
    }
  });

  it("a typed board, including the 1x4 wording, names that board", () => {
    for (const q of ["stool from 1x4", "1x4 stool", "stool from 1×4"]) {
      const line = stockLine(q);
      assert.match(line, /1×4 legs, 1×4 seat and aprons/);
      assert.doesNotMatch(line, /plywood/);
    }
    // "1 by 4" is not a stock word the builder binds, so the stool stays the default build.
    // The note still follows those parts: plywood seat, and it does not call the 1×4 aprons plywood.
    const spoken = stockLine("1 by 4 stool");
    assert.match(spoken, /2× legs, 3\/4" plywood seat\./);
    assert.doesNotMatch(spoken, /plywood seat and aprons/);
    const oneBy = stockLine("one by four stool");
    assert.match(oneBy, /2× legs, 3\/4" plywood seat\./);
    const six = stockLine("stool from 1x6");
    assert.match(six, /1×6 legs, 1×6 seat and aprons/);
    assert.doesNotMatch(six, /plywood/);
  });

  it("a plywood stool whose seat is plywood keeps the plywood note", () => {
    const line = stockLine("stool from 3/4 plywood");
    assert.match(line, /2× legs, 3\/4" plywood seat and aprons/);
    const back = stockLine("pine stool", "plywood-3-4-4x8");
    assert.match(back, /2× legs, 3\/4" plywood seat and aprons/);
  });

  it("a default stool keeps the plywood seat and does not call the 1×4 aprons plywood", () => {
    const line = stockLine("stool");
    assert.match(line, /2× legs, 3\/4" plywood seat\./);
    assert.doesNotMatch(line, /plywood seat and aprons/);
    assert.match(line, /no craft stock was named/);
  });

  it("a stock switch to 1× boards and back follows the parts", () => {
    const boards = stockLine("stool", "lumber-1x4-8");
    assert.match(boards, /1×4 legs, 1×4 seat and aprons/);
    assert.doesNotMatch(boards, /plywood/);
    const back = stockLine("stool", "plywood-3-4-4x8");
    assert.match(back, /2× legs, 3\/4" plywood seat\./);
    assert.doesNotMatch(back, /plywood seat and aprons/);
  });

  it("a typed-species bench, side table and shelf already name their boards, and a default table's aprons do too", () => {
    const bench = note("pine bench");
    assert.match(bench, /Pine 2×4 legs/);
    assert.match(bench, /solid Pine 1×4/);
    assert.doesNotMatch(bench, /plywood seat/);
    const table = note("oak side table");
    assert.match(table, /Oak 1×4 boards/);
    assert.doesNotMatch(table, /nest on the 3\/4" sheet/);
    const shelf = note("walnut shelf");
    assert.match(shelf, /solid Walnut 1×4/);
    assert.doesNotMatch(shelf, /¾" plywood\. Front/);
    const plain = stockLine("side table");
    assert.match(plain, /Aprons nest on the 1×4/);
    assert.doesNotMatch(plain, /3\/4" sheet/);
    const switched = note("side table", "lumber-1x4-8");
    assert.match(switched, /every ¾" part is 1×4/);
    assert.doesNotMatch(switched, /nest on the 3\/4" sheet/);
    const sheet = note("oak bookcase 30 wide", "plywood-3-4-4x8");
    assert.match(sheet, /¾" plywood/);
  });

  it("does not change Buy, parts, or steps on a species stool", () => {
    const p = generateFromPrompt("oak stool");
    const plan = buildPlan(p);
    assert.equal(p.panels.length, 9);
    assert.ok(p.panels.every((panel) => panel.materialId === "lumber-1x4-8"));
    assert.equal(plan.instructions.length, 7);
    assert.match(plan.instructions[1].title, /Oak 1×4/);
    const oak = plan.bom.find((b) => /Oak 1×4/.test(b.name));
    assert.ok(oak);
    assert.equal(oak?.quantity, 3);
    assert.equal(oak?.estimatedCost, 60);
  });
});

describe("the apron note after a stock switch", () => {
  it("non-wood sheets are named by what they are, never by a size in their Buy name", () => {
    for (const [id, want] of [
      ["cardboard-corrugated-sheet", /Aprons nest on the corrugated cardboard sheet\./],
      ["chipboard-sheet", /Aprons nest on the chipboard sheet\./],
      ["acrylic-sheet", /Aprons nest on the clear acrylic sheet\./],
    ] as const) {
      const line = stockLine("coffee table", id);
      assert.match(line, want);
      assert.doesNotMatch(line, /nest on the \d/);
    }
  });

  it("a board recut of a bar cart leaves no default apron sentence behind", () => {
    for (const id of ["lumber-1x3-8", "lumber-1x4-8", "lumber-1x6-8"]) {
      assert.doesNotMatch(stockLine("bar cart", id), /Aprons nest on/);
    }
  });
});
