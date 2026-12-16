import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCatalogItem } from "../src/lib/yard/catalog.ts";
import { checkBoard, compileBoard } from "../src/lib/yard/boardPlan/compile.ts";
import { normalizeBoardPlan, schemaFaults, WORKED_TABLE } from "../src/lib/yard/boardPlan/normalize.ts";
import { planBoard } from "../src/lib/yard/boardPlan/plan.ts";
import { boardPlanSchema, solveBoard, type BoardPlan } from "../src/lib/yard/boardPlan/schema.ts";
import { panelWorldCorners } from "../src/lib/yard/geometry.ts";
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
    assert.ok(leg.bounds.min.y > -0.02 && leg.bounds.min.y < 0.02, String(leg.bounds.min.y));
    assert.ok(Math.abs(leg.top.y - (30 * Math.cos(rad) + 0.75 * Math.sin(rad))) < 0.05, String(leg.top.y));
    assert.ok(Math.abs(Math.abs(leg.top.x - leg.foot.x) - 30 * Math.sin(rad)) < 1, String(leg.top.x));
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

describe("board plan aliases and cycles", () => {
  it("turns type, a, b, edge, and dx into the schema fields", () => {
    const normalized = normalizeBoardPlan({
      name: "Shelf",
      parts: [
        { id: "shelf", name: "Shelf", role: "shelf", along: "x", stock: pineBoard },
        { id: "cleat", name: "Cleat", role: "cleat", along: "x", stock: pineBoard },
      ],
      relations: [{ type: "flush-with", a: "shelf", b: "cleat", edge: "back" }],
      joints: [],
      features: [],
    });
    const parsed = boardPlanSchema.safeParse(normalized);
    assert.equal(parsed.success, true);
    if (!parsed.success) return;
    assert.equal(parsed.data.relations[0].kind, "flush-with");
    assert.equal((parsed.data.relations[0] as { part: string }).part, "shelf");
    assert.equal((parsed.data.relations[0] as { host: string }).host, "cleat");
    assert.equal((parsed.data.relations[0] as { face: string }).face, "back");
  });

  it("round-trips the worked table, including one angled leg", () => {
    const parsed = boardPlanSchema.safeParse(WORKED_TABLE);
    assert.equal(parsed.success, true);
    const solved = solveBoard(WORKED_TABLE);
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    assert.ok(solved.poses.some((pose) => Math.abs(pose.rotation.degrees) > 0));
  });

  it("places a top on aprons when each relation only knows the other's height", () => {
    const solved = solveBoard(plan({
      parts: [
        { id: "leg", name: "Leg", role: "leg", along: "y", stock: { ...pineBoard, length: 16, actual: { thick: 1.5, face: 1.5 } } },
        { id: "apron", name: "Apron", role: "apron", along: "x", stock: { ...pineBoard, length: 18, actual: { thick: 0.75, face: 3.5 } } },
        { id: "top", name: "Top", role: "top", along: "x", stock: { ...pineBoard, length: 22, actual: { thick: 0.75, face: 16 } } },
      ],
      relations: [
        { kind: "offset", part: "apron", host: "leg", axis: "y", inches: 15.25 },
        { kind: "on-top-of", part: "top", host: "apron" },
        { kind: "flush-with", part: "apron", host: "top", face: "bottom" },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const top = solved.poses.find((pose) => pose.id === "top");
    const apron = solved.poses.find((pose) => pose.id === "apron");
    assert.ok(top && apron);
    assert.ok(Math.abs(top.position.y - (apron.position.y + apron.size.height)) < 0.1);
  });

  it("spaces copies along an axis instead of stretching one board across the gap", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "slat", name: "Slat", role: "slat", along: "z", stock: { ...pineBoard, length: 12, actual: { thick: 0.75, face: 3.5 } } }],
      relations: [{ kind: "spaced", part: "slat", axis: "x", count: 3, start: 0, gap: 1 }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    assert.equal(solved.poses.length, 3);
    const xs = solved.poses.map((pose) => pose.position.x).sort((a, b) => a - b);
    assert.ok(Math.abs(xs[1] - xs[0] - (3.5 + 1)) < 0.05, xs.join(","));
  });

  it("keeps a splayed sawhorse from a false beam-through-leg hit and stands the feet on the floor", () => {
    const leg = { kind: "board" as const, species: "pine", nominal: "2x4", actual: { thick: 1.5, face: 3.5 }, length: 30, price: { source: "estimate" as const, usd: 6 } };
    const solved = solveBoard(plan({
      name: "Sawhorse",
      parts: [
        { id: "legA", name: "Leg A", role: "leg", along: "y", stock: leg },
        { id: "legB", name: "Leg B", role: "leg", along: "y", stock: leg },
        { id: "beam", name: "Beam", role: "beam", along: "x", stock: { ...leg, length: 28, nominal: "2x6", actual: { thick: 1.5, face: 5.5 } } },
      ],
      relations: [
        { kind: "angled", part: "legA", axis: "z", degrees: -15 },
        { kind: "angled", part: "legB", axis: "z", degrees: 15 },
        { kind: "offset", part: "legB", host: "legA", axis: "x", inches: 22 },
        { kind: "on-top-of", part: "beam", host: "legA" },
      ],
      joints: [
        { a: "beam", b: "legA", kind: "screw" },
        { a: "beam", b: "legB", kind: "screw" },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    for (const pose of solved.poses.filter((item) => item.id.startsWith("leg"))) {
      assert.ok(pose.bounds.min.y > -0.02, `${pose.name} foot ${pose.bounds.min.y}`);
    }
    const compiled = compileBoard(solved.plan, solved.poses);
    assert.equal(checkBoard(solved.plan, solved.poses, compiled).some((line) => /overlap/.test(line)), false, checkBoard(solved.plan, solved.poses, compiled).join(" | "));
    const panel = compiled.project.panels.find((item) => item.id === "legA");
    assert.ok(panel);
    assert.equal(panel.yaw, undefined);
    assert.ok(panel.rotation && panel.rotation.axis === "z");
    assert.ok(Math.abs(panel.size.height - 30) < 0.05, String(panel.size.height));
  });

  it("turns a part about Y once, not as a fat box that is yawed again", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "rail", name: "Rail", role: "rail", along: "x", stock: { ...pineBoard, length: 24 } }],
      relations: [{ kind: "angled", part: "rail", axis: "y", degrees: 30 }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const compiled = compileBoard(solved.plan, solved.poses);
    const panel = compiled.project.panels[0];
    assert.equal(panel.yaw, undefined);
    assert.ok(Math.abs(panel.size.width - 24) < 0.05);
    const corners = panelWorldCorners(panel);
    const twice = panelWorldCorners({ ...panel, yaw: (30 * Math.PI) / 180, size: { width: 24, height: panel.size.height, depth: 24 } });
    const span = (pts: { x: number }[]) => Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
    assert.ok(Math.abs(span(corners) - span(panelWorldCorners({ ...panel, rotation: undefined, yaw: (30 * Math.PI) / 180 }))) > 1 || panel.rotation?.axis === "y");
    assert.ok(span(corners) + 0.5 < span(twice));
  });

  it("reads the three bad reply shapes into a plan or a short error", () => {
    const shelf = { id: "shelf", name: "Shelf", role: "shelf", along: "x", stock: pineBoard };
    const cleat = { id: "cleat", name: "Cleat", role: "cleat", along: "x", stock: pineBoard };
    const bracket = { id: "bracketL", name: "Bracket", role: "cleat", along: "y", stock: pineBoard };
    const shapes = [
      { name: "Between", parts: [bracket, shelf, cleat], relations: [{ type: "between", a: "bracketL", b: "shelf", c: "cleat", axis: "y" }] },
      { name: "Flush", parts: [shelf, cleat], relations: [{ type: "flush-with", a: "shelf", b: "cleat", edge: "back" }] },
      { name: "Delta", parts: [shelf, cleat], relations: [{ type: "offset", a: "shelf", b: "cleat", dx: 1, dy: 0, dz: 2 }] },
    ];
    for (const shape of shapes) {
      const normalized = normalizeBoardPlan(shape);
      const parsed = boardPlanSchema.safeParse(normalized);
      if (!parsed.success) {
        const faults = schemaFaults(parsed.error.issues, shape);
        assert.ok(faults.length <= 10, faults.join("\n"));
        assert.ok(faults.every((line) => line.length < 240), faults.join("\n"));
      } else {
        assert.ok(parsed.data.relations.length >= 1);
      }
    }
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
