import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCatalogItem } from "../src/lib/yard/catalog.ts";
import { checkBoard, compileBoard } from "../src/lib/yard/boardPlan/compile.ts";
import { planBoard } from "../src/lib/yard/boardPlan/plan.ts";
import { solveBoard, type BoardPlan } from "../src/lib/yard/boardPlan/schema.ts";
import { generateFromPrompt } from "../src/lib/yard/promptMain.ts";

const pineBoard = {
  kind: "board" as const,
  species: "pine",
  nominal: "1x4",
  actual: { thick: 0.75, face: 3.5 },
  length: 24,
  price: { source: "listing" as const, catalogId: "lumber-1x4-8" },
};

function plan(extra: Partial<BoardPlan> & Pick<BoardPlan, "parts">): BoardPlan {
  return {
    name: extra.name ?? "Trial",
    parts: extra.parts,
    relations: extra.relations ?? [],
    joints: extra.joints ?? [],
    features: extra.features ?? [],
  };
}

describe("board plan solver", () => {
  it("tilts a leg and moves its top by the sine and cosine of the angle", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "leg", name: "Leg", role: "leg", along: "y", stock: { ...pineBoard, length: 30, nominal: "2x4", actual: { thick: 1.5, face: 3.5 }, price: { source: "estimate", usd: 6 } } }],
      relations: [{ kind: "angled", part: "leg", axis: "z", degrees: 15 }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const leg = solved.poses[0];
    const rad = (15 * Math.PI) / 180;
    assert.equal(leg.rotation.degrees, 15);
    assert.ok(Math.abs(leg.top.y - 30 * Math.cos(rad)) < 0.05, String(leg.top.y));
    assert.ok(Math.abs(Math.abs(leg.top.x - leg.foot.x) - 30 * Math.sin(rad)) < 0.05, String(leg.top.x));
  });

  it("sets a rail between two posts and refuses one that does not fit the opening", () => {
    const posts = (rail: number): BoardPlan => plan({
      parts: [
        { id: "left", name: "Left", role: "post", along: "y", stock: { ...pineBoard, length: 20 } },
        { id: "right", name: "Right", role: "post", along: "y", stock: { ...pineBoard, length: 20 } },
        { id: "rail", name: "Rail", role: "rail", along: "x", stock: { ...pineBoard, length: rail } },
      ],
      relations: [
        { kind: "offset", part: "right", host: "left", axis: "x", inches: 20 },
        { kind: "between", part: "rail", a: "left", b: "right", axis: "x" },
      ],
    });
    const fit = solveBoard(posts(19.25));
    assert.equal(fit.ok, true);
    if (fit.ok) {
      const rail = fit.poses.find((pose) => pose.id === "rail");
      const left = fit.poses.find((pose) => pose.id === "left");
      assert.ok(rail && left);
      assert.ok(Math.abs(rail.position.x - (left.position.x + left.size.width)) < 0.05);
    }
    const miss = solveBoard(posts(10));
    assert.equal(miss.ok, false);
    if (!miss.ok) assert.match(miss.errors.join("\n"), /unsatisfiable: Rail/);
  });

  it("makes a flush face share the host face", () => {
    const solved = solveBoard(plan({
      parts: [
        { id: "host", name: "Host", role: "side", along: "y", stock: pineBoard },
        { id: "leaf", name: "Leaf", role: "side", along: "y", stock: { ...pineBoard, length: 12 } },
      ],
      relations: [{ kind: "flush-with", part: "leaf", host: "host", face: "left" }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const host = solved.poses.find((pose) => pose.id === "host");
    const leaf = solved.poses.find((pose) => pose.id === "leaf");
    assert.ok(host && leaf);
    assert.ok(Math.abs(leaf.position.x - host.position.x) < 0.001);
  });

  it("reports two positions for the same axis as unsatisfiable", () => {
    const solved = solveBoard(plan({
      parts: [
        { id: "host", name: "Host", role: "side", along: "x", stock: pineBoard },
        { id: "leaf", name: "Leaf", role: "side", along: "x", stock: pineBoard },
      ],
      relations: [
        { kind: "flush-with", part: "leaf", host: "host", face: "left" },
        { kind: "offset", part: "leaf", host: "host", axis: "x", inches: 4 },
      ],
    }));
    assert.equal(solved.ok, false);
    if (!solved.ok) assert.match(solved.errors.join("\n"), /unsatisfiable:/);
  });
});

describe("board plan rulebook", () => {
  it("declines a part that floats with no joint to the ground", () => {
    const built = solveBoard(plan({
      parts: [
        { id: "ground", name: "Ground", role: "cleat", along: "x", stock: pineBoard },
        { id: "float", name: "Float", role: "shelf", along: "x", stock: pineBoard },
      ],
      relations: [{ kind: "offset", part: "float", host: "ground", axis: "y", inches: 12 }],
    }));
    assert.equal(built.ok, true);
    if (!built.ok) return;
    const compiled = compileBoard(built.plan, built.poses);
    assert.match(checkBoard(built.plan, built.poses, compiled).join("\n"), /floater: Float/);
  });

  it("declines an overlap past a tenth of an inch when no joint is declared", () => {
    const solved = solveBoard(plan({
      parts: [
        { id: "a", name: "A", role: "side", along: "x", stock: pineBoard },
        { id: "b", name: "B", role: "side", along: "x", stock: pineBoard },
      ],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const compiled = compileBoard(solved.plan, solved.poses);
    assert.match(checkBoard(solved.plan, solved.poses, compiled).join("\n"), /overlap/);
  });

  it("declines a feature phrase that is not mapped to a part, a Buy row, or a step", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "board", name: "Board", role: "top", along: "x", stock: { ...pineBoard, length: 18 } }],
      features: [{ phrase: "rockers", partIds: [], buyNames: [], stepTitles: [] }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const compiled = compileBoard(solved.plan, solved.poses);
    assert.match(checkBoard(solved.plan, solved.poses, compiled).join("\n"), /unmapped feature: rockers/);
  });

  it("prices a listing from that catalog item and refuses a species the item is not", () => {
    const item = getCatalogItem("lumber-1x4-8");
    assert.ok(item);
    const solved = solveBoard(plan({
      parts: [{ id: "board", name: "Board", role: "top", along: "x", stock: { ...pineBoard, length: 18 } }],
      features: [{ phrase: "a board", partIds: ["board"], buyNames: [], stepTitles: [] }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const compiled = compileBoard(solved.plan, solved.poses);
    const line = compiled.buy.bom.find((row) => row.catalogId === "lumber-1x4-8");
    assert.ok(line);
    assert.equal(line.name, item.name);
    assert.equal(line.estimatedCost, item.unitCostUsd);
    const cedar = solveBoard(plan({
      parts: [{
        id: "side",
        name: "Side",
        role: "side",
        along: "x",
        stock: { ...pineBoard, species: "cedar", nominal: "2x6", actual: { thick: 1.5, face: 5.5 }, price: { source: "listing", catalogId: "lumber-2x6-8" } },
      }],
    }));
    assert.equal(cedar.ok, true);
    if (!cedar.ok) return;
    const wrong = compileBoard(cedar.plan, cedar.poses);
    assert.match(checkBoard(cedar.plan, cedar.poses, wrong).join("\n"), /cedar/);
    assert.equal(wrong.buy.bom.some((row) => /Cedar 2/.test(row.name) && row.catalogId === "lumber-2x6-8"), false);
  });
});

describe("board plan flag", () => {
  it("stays on the engine when the flag is off", async () => {
    const previous = process.env.YARD_BOARD_PLAN;
    delete process.env.YARD_BOARD_PLAN;
    const prompt = "bookcase 36 wide 12 deep 72 tall with 4 shelves";
    let called = false;
    const out = await planBoard(prompt, { complete: async () => { called = true; return { ok: true, text: "{}" }; } });
    assert.equal(called, false);
    assert.equal(out.served, "engine");
    const stable = (project: { id: string; panels: { id: string; name: string }[] }) => JSON.stringify({
      ...project,
      id: "id",
      panels: project.panels.map((panel) => ({ ...panel, id: panel.name })),
    });
    assert.equal(stable(out.project), stable(generateFromPrompt(prompt)));
    if (previous === undefined) delete process.env.YARD_BOARD_PLAN;
    else process.env.YARD_BOARD_PLAN = previous;
  });
});
