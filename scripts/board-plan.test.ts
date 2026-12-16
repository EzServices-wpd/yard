import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCatalogItem } from "../src/lib/yard/catalog.ts";
import { JOINT_ALLOWANCE, checkBoard, checkBoardFixes, compileBoard, unbackedClaims } from "../src/lib/yard/boardPlan/compile.ts";
import { normalizeBoardPlan, schemaFaults, WORKED_TABLE } from "../src/lib/yard/boardPlan/normalize.ts";
import { BOARD_MAX_TOKENS, isSmallBuild, boardBudgetMs, boardCallCapMs, boardJudgeBrief, boardRepairEffort, boardRepairModel, planBoard } from "../src/lib/yard/boardPlan/plan.ts";
import { boardPlanSchema, isWallHung, solveBoard, type BoardPlan } from "../src/lib/yard/boardPlan/schema.ts";
import { autoFix } from "../src/lib/yard/boardPlan/autofix.ts";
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
    const miss = solveBoard(posts(5));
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
      relations: [{ kind: "offset", part: "b", host: "a", axis: "x", inches: 0 }],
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
    assert.equal(line.name, `pine ${item.name}`);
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

describe("board plan round 3", () => {
  it("returns the engine when the model call never answers", async () => {
    const previous = process.env.YARD_BOARD_PLAN;
    process.env.YARD_BOARD_PLAN = "1";
    const out = await planBoard("stool", {
      timeoutMs: 30,
      complete: () => new Promise(() => {}),
    });
    assert.equal(out.served, "engine");
    assert.match(out.reason, /timeout|model|error/i);
    if (previous === undefined) delete process.env.YARD_BOARD_PLAN;
    else process.env.YARD_BOARD_PLAN = previous;
  });

  it("keeps a back leg's x when it is only offset in z", () => {
    const leg = { ...pineBoard, length: 17, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate" as const, usd: 4 } };
    const solved = solveBoard(plan({
      parts: [
        { id: "mark", name: "Mark", role: "cleat", along: "x", stock: { ...leg, length: 1 } },
        { id: "front", name: "Front leg", role: "leg", along: "y", stock: leg },
        { id: "back", name: "Back leg", role: "leg", along: "y", stock: leg },
      ],
      relations: [
        { kind: "offset", part: "front", host: "mark", axis: "x", inches: 12 },
        { kind: "offset", part: "back", host: "front", axis: "z", inches: 12 },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const back = solved.poses.find((pose) => pose.id === "back");
    const front = solved.poses.find((pose) => pose.id === "front");
    assert.ok(back && front);
    assert.ok(Math.abs(back.position.x - front.position.x) < 0.05, String(back.position.x));
  });

  it("puts spaced pegs in front of the rail, not inside it", () => {
    const solved = solveBoard(plan({
      parts: [
        { id: "rail", name: "Rail", role: "rail", along: "x", orient: "on-edge", stock: { ...pineBoard, length: 24 } },
        { id: "peg", name: "Peg", role: "peg", along: "z", stock: { ...pineBoard, length: 3, actual: { thick: 0.75, face: 0.75 } } },
      ],
      relations: [
        { kind: "offset", part: "peg", host: "rail", axis: "z", inches: 1.5 },
        { kind: "offset", part: "peg", host: "rail", axis: "y", inches: 1 },
        { kind: "spaced", part: "peg", axis: "x", count: 4, gap: 2 },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const pegs = solved.poses.filter((pose) => pose.id === "peg" || pose.id.startsWith("peg~"));
    assert.equal(pegs.length, 4);
    assert.equal(new Set(pegs.map((pose) => pose.id)).size, 4);
    for (const peg of pegs) assert.ok(Math.abs(peg.position.z - 1.5) < 0.05, `${peg.id} z ${peg.position.z}`);
    const compiled = compileBoard(solved.plan, solved.poses);
    assert.equal(checkBoard(solved.plan, solved.poses, compiled).some((line) => /Peg/.test(line) && /passes through|embeds/.test(line)), false);
  });

  it("names both relations when they disagree on one axis", () => {
    const solved = solveBoard(plan({
      parts: [
        { id: "post", name: "Post", role: "post", along: "y", stock: { ...pineBoard, length: 60, actual: { thick: 1.5, face: 3.5 } } },
        { id: "cap", name: "Cap", role: "top", along: "x", stock: pineBoard },
      ],
      relations: [
        { kind: "angled", part: "post", axis: "z", degrees: 15 },
        { kind: "offset", part: "cap", host: "post", axis: "y", inches: 60 },
        { kind: "on-top-of", part: "cap", host: "post" },
      ],
    }));
    assert.equal(solved.ok, false);
    if (solved.ok) return;
    assert.equal(solved.errors.length, 1);
    assert.match(solved.errors[0], /offset/);
    assert.match(solved.errors[0], /on-top-of/);
    assert.match(solved.errors[0], /60/);
  });

  it("stands an apron on edge and the worked table does not pass through itself", () => {
    const solved = solveBoard(WORKED_TABLE);
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const apron = solved.poses.find((pose) => pose.id === "apron");
    assert.ok(apron);
    assert.ok(Math.abs(apron.size.height - 3.5) < 0.05, String(apron.size.height));
    const compiled = compileBoard(solved.plan, solved.poses);
    assert.equal(checkBoard(solved.plan, solved.poses, compiled).some((line) => /passes through/.test(line)), false, checkBoard(solved.plan, solved.poses, compiled).join(" | "));
  });

  it("composes two tilts and keeps the foot on the floor", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "leg", name: "Leg", role: "leg", along: "y", orient: "upright", stock: { ...pineBoard, length: 30, actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate" as const, usd: 5 } } }],
      relations: [
        { kind: "angled", part: "leg", axis: "z", degrees: 10 },
        { kind: "angled", part: "leg", axis: "x", degrees: 8 },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const leg = solved.poses[0];
    assert.equal(leg.rotations.length, 2);
    assert.ok(leg.bounds.min.y > -0.02, String(leg.bounds.min.y));
  });

  it("refuses a wall shelf with no cleat and accepts one that has a cleat and screws", () => {
    const shelf = { ...pineBoard, length: 24, orient: undefined };
    const bare = solveBoard(plan({
      name: "Wall shelf",
      parts: [
        { id: "shelf", name: "Shelf", role: "shelf", along: "x", stock: shelf },
        { id: "left", name: "Left bracket", role: "bracket", along: "z", stock: { ...pineBoard, length: 8 } },
        { id: "right", name: "Right bracket", role: "bracket", along: "z", stock: { ...pineBoard, length: 8 } },
      ],
      relations: [
        { kind: "offset", part: "shelf", host: "left", axis: "y", inches: 8 },
        { kind: "offset", part: "right", host: "left", axis: "x", inches: 20 },
      ],
      joints: [{ a: "left", b: "right", kind: "hang" }],
      features: [{ phrase: "a wall shelf", partIds: ["shelf"], buyNames: [], stepTitles: [] }],
    }));
    assert.equal(bare.ok, true, bare.ok ? "" : bare.errors.join(" | "));
    if (!bare.ok) return;
    const bareGaps = checkBoard(bare.plan, bare.poses, compileBoard(bare.plan, bare.poses));
    assert.ok(bareGaps.some((line) => /hang joint|wall-hung|rests on the floor/.test(line)), bareGaps.join(" | "));
    const hung = solveBoard(plan({
      name: "Wall shelf",
      parts: [
        { id: "shelf", name: "Shelf", role: "shelf", along: "x", stock: shelf },
        { id: "cleat", name: "Cleat", role: "cleat", along: "x", orient: "on-edge", stock: { ...pineBoard, length: 24 } },
        { id: "wall", name: "Wall", role: "wall", along: "x", stock: { ...shelf, kind: "hardware", length: 1, actual: { thick: 0.5, face: 0.5 }, price: { source: "estimate", usd: 1 } } },
      ],
      relations: [
        { kind: "offset", part: "cleat", host: "wall", axis: "z", inches: 0 },
        { kind: "on-top-of", part: "shelf", host: "cleat" },
      ],
      joints: [
        { a: "cleat", b: "wall", kind: "screw" },
        { a: "shelf", b: "cleat", kind: "hang" },
      ],
      features: [{ phrase: "a wall shelf", partIds: ["shelf"], buyNames: [], stepTitles: [] }],
    }));
    assert.equal(hung.ok, true, hung.ok ? "" : hung.errors.join(" | "));
    if (!hung.ok) return;
    const hungGaps = checkBoard(hung.plan, hung.poses, compileBoard(hung.plan, hung.poses));
    assert.equal(hungGaps.some((line) => /hang joint|wall-hung|has no hinge|rests on the floor/.test(line)), false, hungGaps.join(" | "));
  });

  it("refuses a lid that has no hinge", () => {
    const solved = solveBoard(plan({
      parts: [
        { id: "box", name: "Box", role: "side", along: "x", orient: "on-edge", stock: pineBoard },
        { id: "lid", name: "Lid", role: "lid", along: "x", stock: pineBoard },
      ],
      relations: [{ kind: "on-top-of", part: "lid", host: "box" }],
      joints: [{ a: "lid", b: "box", kind: "screw" }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    assert.ok(checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses)).some((line) => /hinge/i.test(line)));
  });

  it("names the board length on an estimated Buy row", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "board", name: "Board", role: "top", along: "x", stock: { ...pineBoard, nominal: "1x8", length: 40, price: { source: "estimate", usd: 9 } } }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const line = compileBoard(solved.plan, solved.poses).buy.bom.find((row) => /1x8|1×8/i.test(row.name));
    assert.ok(line, compileBoard(solved.plan, solved.poses).buy.bom.map((row) => row.name).join(" | "));
    assert.match(line.name, /6 ft|72/);
    assert.match(`${line.name} ${line.notes ?? ""}`, /Estimated price/);
    assert.ok(line.quantity >= 1);
  });
});

describe("board plan round 4", () => {
  it("stops a slow model call inside the prompt budget", async () => {
    const previous = process.env.YARD_BOARD_PLAN;
    process.env.YARD_BOARD_PLAN = "1";
    const started = Date.now();
    const out = await planBoard("blanket chest", {
      budgetMs: 70,
      timeoutMs: 5_000,
      complete: () => new Promise((resolve) => setTimeout(() => resolve({ ok: false, error: "slow" }), 500)),
    });
    const elapsed = Date.now() - started;
    assert.equal(out.served, "engine");
    assert.match(out.reason, /timeout/);
    assert.equal(out.trace.length, 1);
    assert.ok(out.trace[0].ms < 450, String(out.trace[0].ms));
    assert.ok(elapsed < 2_000, String(elapsed));
    if (previous === undefined) delete process.env.YARD_BOARD_PLAN;
    else process.env.YARD_BOARD_PLAN = previous;
  });

  it("turns an 18 in center-to-center rail into a 16.5 in clear span", () => {
    const post = { ...pineBoard, length: 16, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate" as const, usd: 4 } };
    const solved = solveBoard(plan({
      parts: [
        { id: "a", name: "Post A", role: "post", along: "y", stock: post },
        { id: "b", name: "Post B", role: "post", along: "y", stock: post },
        { id: "rail", name: "Rail", role: "rail", along: "x", orient: "on-edge", stock: { ...pineBoard, length: 18, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } } },
      ],
      relations: [
        { kind: "offset", part: "b", host: "a", axis: "x", inches: 18 },
        { kind: "between", part: "rail", a: "a", b: "b", axis: "x", measure: "center" },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const rail = solved.poses.find((pose) => pose.id === "rail");
    assert.ok(rail);
    assert.ok(Math.abs(rail.size.width - 16.5) < 0.05, String(rail.size.width));
  });

  it("gives the judge the parts and the features", () => {
    const solved = solveBoard(WORKED_TABLE);
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const brief = boardJudgeBrief(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses));
    assert.match(brief, /Apron/);
    assert.match(brief, /a top/);
    assert.match(brief, /Joints:/);
    assert.ok(brief.length > 40);
  });

  it("rejects a beam joined to a leg it does not touch", () => {
    const leg = { ...pineBoard, length: 24, nominal: "2x4", actual: { thick: 1.5, face: 3.5 }, price: { source: "estimate" as const, usd: 5 } };
    const solved = solveBoard(plan({
      parts: [
        { id: "a", name: "Leg A", role: "leg", along: "y", stock: leg },
        { id: "b", name: "Leg B", role: "leg", along: "y", stock: leg },
        { id: "beam", name: "Beam", role: "beam", along: "x", stock: { ...leg, length: 4, nominal: "2x4" } },
      ],
      relations: [
        { kind: "offset", part: "b", host: "a", axis: "x", inches: 30 },
        { kind: "on-top-of", part: "beam", host: "a" },
      ],
      joints: [
        { a: "beam", b: "a", kind: "screw" },
        { a: "beam", b: "b", kind: "screw" },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const gaps = checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses));
    assert.ok(gaps.some((line) => /do not touch/.test(line)), gaps.join(" | "));
  });

  it("rejects a floor that sits outside the walls", () => {
    const wall = { ...pineBoard, length: 20, nominal: "1x4", orient: undefined };
    const solved = solveBoard(plan({
      parts: [
        { id: "left", name: "Left wall", role: "wall", along: "z", orient: "on-edge", stock: { ...pineBoard, length: 18 } },
        { id: "right", name: "Right wall", role: "wall", along: "z", orient: "on-edge", stock: { ...pineBoard, length: 18 } },
        { id: "floor", name: "Floor", role: "floor", along: "x", stock: { ...wall, length: 12, kind: "sheet", actual: { thick: 0.75, face: 12 } } },
      ],
      relations: [
        { kind: "offset", part: "right", host: "left", axis: "x", inches: 16 },
        { kind: "offset", part: "floor", host: "left", axis: "x", inches: 40 },
        { kind: "offset", part: "floor", host: "left", axis: "z", inches: 30 },
      ],
      joints: [{ a: "floor", b: "left", kind: "screw" }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const gaps = checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses));
    assert.ok(gaps.some((line) => /outside the parts that support it/.test(line)), gaps.join(" | "));
  });

  it("rejects legs that lean inward", () => {
    const leg = { ...pineBoard, length: 30, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate" as const, usd: 4 } };
    const solved = solveBoard(plan({
      parts: [
        { id: "left", name: "Left leg", role: "leg", along: "y", stock: leg },
        { id: "right", name: "Right leg", role: "leg", along: "y", stock: leg },
      ],
      relations: [
        { kind: "offset", part: "right", host: "left", axis: "x", inches: 20 },
        { kind: "angled", part: "left", axis: "z", degrees: 12 },
        { kind: "angled", part: "right", axis: "z", degrees: -12 },
      ],
      joints: [{ a: "left", b: "right", kind: "screw" }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const gaps = checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses));
    assert.ok(gaps.some((line) => /lean inward/.test(line)), gaps.join(" | "));
  });

  it("rejects a claimed entrance that has no cutout", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "front", name: "Front", role: "side", along: "x", orient: "on-edge", stock: pineBoard }],
      features: [{ phrase: "an entrance cutout", partIds: ["front"], buyNames: [], stepTitles: [] }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const gaps = checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses));
    assert.ok(gaps.some((line) => /entrance/.test(line) && /no part has that cut/.test(line)), gaps.join(" | "));
  });

  it("buys an 18 in top from 1x10 as edge-glued boards and accepts edge-glued leaves", () => {
    const wide = solveBoard(plan({
      parts: [{ id: "top", name: "Top", role: "top", along: "x", stock: { ...pineBoard, nominal: "1x10", length: 22, actual: { thick: 0.75, face: 18 }, price: { source: "estimate", usd: 12 } } }],
    }));
    assert.equal(wide.ok, true);
    if (!wide.ok) return;
    const wideBuy = compileBoard(wide.plan, wide.poses);
    assert.equal(checkBoard(wide.plan, wide.poses, wideBuy).some((line) => /edge-glued|sheet goods/.test(line)), false);
    assert.match(wideBuy.buy.cutList[0].notes ?? "", /Edge-glue 2 boards 9.25 in wide/);
    assert.ok(wideBuy.buy.bom.some((line) => /glue/i.test(line.name)));
    assert.equal(wideBuy.buy.instructions[0].title, "Glue up Top");
    const glued = solveBoard(plan({
      parts: [
        { id: "a", name: "Leaf A", role: "top", along: "x", stock: { ...pineBoard, nominal: "1x10", length: 22, actual: { thick: 0.75, face: 9.25 } } },
        { id: "b", name: "Leaf B", role: "top", along: "x", stock: { ...pineBoard, nominal: "1x10", length: 22, actual: { thick: 0.75, face: 9.25 } } },
      ],
      relations: [{ kind: "offset", part: "b", host: "a", axis: "z", inches: 9.25 }],
      joints: [{ a: "a", b: "b", kind: "glue" }],
    }));
    assert.equal(glued.ok, true, glued.ok ? "" : glued.errors.join(" | "));
    if (!glued.ok) return;
    assert.equal(checkBoard(glued.plan, glued.poses, compileBoard(glued.plan, glued.poses)).some((line) => /edge-glued|sheet goods/.test(line)), false);
  });

  it("rejects wall-hung hardware that is only screws and accepts a French cleat", () => {
    const shelf = { ...pineBoard, length: 24 };
    const screws = solveBoard(plan({
      name: "Shelf",
      parts: [
        { id: "shelf", name: "Shelf", role: "shelf", along: "x", stock: shelf },
        { id: "wall", name: "Wall", role: "wall", along: "x", stock: { ...shelf, kind: "hardware", length: 1, actual: { thick: 0.5, face: 0.5 }, price: { source: "estimate", usd: 1 } } },
      ],
      relations: [{ kind: "offset", part: "shelf", host: "wall", axis: "y", inches: 48 }],
      joints: [{ a: "shelf", b: "wall", kind: "screw" }],
      features: [{ phrase: "hang it on the wall", partIds: ["shelf"], buyNames: [], stepTitles: [] }],
    }));
    assert.equal(screws.ok, true, screws.ok ? "" : screws.errors.join(" | "));
    if (!screws.ok) return;
    assert.ok(checkBoard(screws.plan, screws.poses, compileBoard(screws.plan, screws.poses)).some((line) => /wall hardware/.test(line)));
    const hung = solveBoard(plan({
      name: "Shelf",
      parts: [
        { id: "shelf", name: "Shelf", role: "shelf", along: "x", stock: shelf },
        { id: "cleat", name: "French cleat", role: "cleat", along: "x", orient: "on-edge", stock: { ...pineBoard, length: 24 } },
        { id: "wall", name: "Wall", role: "wall", along: "x", stock: { ...shelf, kind: "hardware", length: 1, actual: { thick: 0.5, face: 0.5 }, price: { source: "estimate", usd: 1 } } },
      ],
      relations: [
        { kind: "offset", part: "cleat", host: "wall", axis: "z", inches: 0 },
        { kind: "on-top-of", part: "shelf", host: "cleat" },
      ],
      joints: [
        { a: "cleat", b: "wall", kind: "screw" },
        { a: "shelf", b: "cleat", kind: "hang" },
      ],
      features: [{ phrase: "hang it on the wall", partIds: ["shelf"], buyNames: [], stepTitles: [] }],
    }));
    assert.equal(hung.ok, true, hung.ok ? "" : hung.errors.join(" | "));
    if (!hung.ok) return;
    const gaps = checkBoard(hung.plan, hung.poses, compileBoard(hung.plan, hung.poses));
    assert.equal(gaps.some((line) => /wall hardware/.test(line)), false, gaps.join(" | "));
  });

  it("keeps the species on an estimated Buy row", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "strip", name: "Strip", role: "top", along: "x", stock: { ...pineBoard, species: "maple", nominal: "8/4", length: 40, actual: { thick: 2, face: 2 }, price: { source: "estimate", usd: 8 } } }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const line = compileBoard(solved.plan, solved.poses).buy.bom.find((row) => /maple/i.test(row.name));
    assert.ok(line, compileBoard(solved.plan, solved.poses).buy.bom.map((row) => row.name).join(" | "));
    assert.match(line.name, /8\/4/);
    assert.match(`${line.name} ${line.notes ?? ""}`, /Estimated price/);
  });

  it("merges sheet parts onto one sheet row", () => {
    const ply = { ...pineBoard, kind: "sheet" as const, nominal: "3/4 plywood", actual: { thick: 0.75, face: 20 }, price: { source: "estimate" as const, usd: 40 } };
    const solved = solveBoard(plan({
      parts: [
        { id: "a", name: "Panel A", role: "side", along: "x", stock: { ...ply, length: 20 } },
        { id: "b", name: "Panel B", role: "side", along: "x", stock: { ...ply, length: 20 } },
        { id: "c", name: "Panel C", role: "side", along: "x", stock: { ...ply, length: 12, actual: { thick: 0.75, face: 12 } } },
      ],
      relations: [
        { kind: "offset", part: "b", host: "a", axis: "z", inches: 12 },
        { kind: "offset", part: "c", host: "a", axis: "y", inches: 12 },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const sheets = compileBoard(solved.plan, solved.poses).buy.bom.filter((row) => /plywood|sheet/i.test(`${row.name} ${row.unit}`));
    assert.equal(sheets.length, 1, sheets.map((row) => row.name).join(" | "));
    assert.equal(sheets[0].quantity, 1);
  });

  it("lists both tilts on the cut note", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "leg", name: "Leg", role: "leg", along: "y", stock: { ...pineBoard, length: 30, actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate", usd: 5 } } }],
      relations: [
        { kind: "angled", part: "leg", axis: "z", degrees: 15 },
        { kind: "angled", part: "leg", axis: "x", degrees: 8 },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const note = compileBoard(solved.plan, solved.poses).project.panels[0].cutNote ?? "";
    assert.match(note, /15/);
    assert.match(note, /8/);
    assert.match(note, /z/);
    assert.match(note, /x/);
  });

  it("lets mitered rails share a corner", () => {
    const rail = { ...pineBoard, length: 12, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } };
    const solved = solveBoard(plan({
      parts: [
        { id: "bottom", name: "Bottom rail", role: "rail", along: "x", stock: rail },
        { id: "side", name: "Side rail", role: "rail", along: "z", stock: { ...rail, length: 8 } },
      ],
      relations: [
        { kind: "mitered", part: "bottom", end: "end", degrees: 45 },
        { kind: "mitered", part: "side", end: "start", degrees: 45 },
        { kind: "offset", part: "side", host: "bottom", axis: "x", inches: 10.5 },
      ],
      joints: [{ a: "bottom", b: "side", kind: "glue" }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const gaps = checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses));
    assert.equal(gaps.some((line) => /passes through|embeds/.test(line)), false, gaps.join(" | "));
  });

  it("names both parts when an overlap uses the same name", () => {
    const solved = solveBoard(plan({
      parts: [
        { id: "a", name: "Left rail", role: "rail", along: "x", stock: pineBoard },
        { id: "b", name: "Left rail", role: "rail", along: "x", stock: pineBoard },
      ],
      joints: [{ a: "a", b: "b", kind: "glue" }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const gaps = checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses));
    const line = gaps.find((item) => /embeds/.test(item));
    assert.ok(line, gaps.join(" | "));
    assert.match(line, /a/);
    assert.match(line, /b/);
    assert.notEqual(line, "overlap: Left rail embeds 0.75 in into Left rail");
  });

  it("starts a spaced row at start", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "peg", name: "Peg", role: "peg", along: "x", stock: { ...pineBoard, length: 2, actual: { thick: 0.75, face: 0.75 } } }],
      relations: [{ kind: "spaced", part: "peg", axis: "x", count: 3, start: 5, gap: 1 }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const pegs = solved.poses.filter((pose) => pose.id === "peg" || pose.id.startsWith("peg~")).sort((a, b) => a.position.x - b.position.x);
    assert.equal(pegs.length, 3);
    assert.ok(Math.abs(pegs[0].position.x - 5) < 0.05, String(pegs[0].position.x));
  });

  it("keeps the raw model reply for a replay", async () => {
    const previous = process.env.YARD_BOARD_PLAN;
    process.env.YARD_BOARD_PLAN = "1";
    const raw = "{\"name\":\"Nope\"}";
    const out = await planBoard("stool", {
      budgetMs: 2_000,
      complete: async () => ({ ok: true, text: raw, usage: { prompt_tokens: 12, completion_tokens: 4 } }),
    });
    assert.equal(out.served, "engine");
    assert.ok(out.attempts.includes(raw));
    assert.equal(out.trace[0]?.promptTokens, 12);
    assert.equal(out.trace[0]?.completionTokens, 4);
    if (previous === undefined) delete process.env.YARD_BOARD_PLAN;
    else process.env.YARD_BOARD_PLAN = previous;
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

describe("board plan copies and face contacts", () => {
  const plank = (length: number, thick: number, face: number) => ({ ...pineBoard, length, actual: { thick, face } });
  const overlaps = (lines: string[], name: RegExp) => lines.filter((line) => /passes through|embeds|floater/.test(line) && name.test(line));

  it("sets spaced pegs against the front face of a key board, each fastened like the first", () => {
    const solved = solveBoard(plan({
      name: "Key holder",
      parts: [
        { id: "back", name: "Backboard", role: "back", along: "x", stock: plank(16, 0.75, 5.5) },
        { id: "peg", name: "Key Peg", role: "peg", along: "z", stock: plank(2.5, 0.5, 0.5) },
      ],
      relations: [
        { kind: "attached-to-face", part: "peg", host: "back", face: "front" },
        { kind: "centered", part: "peg", host: "back", axis: "y" },
        { kind: "spaced", part: "peg", axis: "x", count: 5, start: 1.5, gap: 2.75 },
      ],
      joints: [{ a: "back", b: "peg", kind: "screw" }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const back = solved.poses.find((pose) => pose.id === "back")!;
    const pegs = solved.poses.filter((pose) => pose.id === "peg" || pose.id.startsWith("peg~"));
    assert.equal(pegs.length, 5);
    for (const peg of pegs) assert.ok(peg.bounds.min.z >= back.bounds.max.z - 0.05, `${peg.name} starts at z ${peg.bounds.min.z}, board ends at ${back.bounds.max.z}`);
    const lines = checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses));
    assert.deepEqual(overlaps(lines, /Peg|Backboard/), []);
  });

  it("sets a seat rail and an arm against the leg faces they name, not inside the legs", () => {
    const leg = plank(21, 0.75, 3.5);
    const solved = solveBoard(plan({
      name: "Chair side",
      parts: [
        { id: "frontLeg", name: "Front Leg", role: "leg", along: "y", stock: leg },
        { id: "backLeg", name: "Back Leg", role: "leg", along: "y", stock: plank(36, 0.75, 3.5) },
        { id: "rail", name: "Seat Rail", role: "rail", along: "z", orient: "on-edge", stock: plank(20, 0.75, 3.5) },
        { id: "arm", name: "Arm", role: "arm", along: "z", stock: plank(28, 0.75, 5.5) },
      ],
      relations: [
        { kind: "offset", part: "backLeg", host: "frontLeg", axis: "z", inches: 23.5 },
        { kind: "offset", part: "rail", host: "frontLeg", axis: "y", inches: 13 },
        { kind: "between", part: "rail", a: "frontLeg", b: "backLeg", axis: "z" },
        { kind: "attached-to-face", part: "rail", host: "frontLeg", face: "right" },
        { kind: "on-top-of", part: "arm", host: "frontLeg" },
        { kind: "attached-to-face", part: "arm", host: "backLeg", face: "left" },
        { kind: "offset", part: "arm", host: "frontLeg", axis: "z", inches: -2 },
      ],
      joints: [
        { a: "rail", b: "frontLeg", kind: "screw" },
        { a: "rail", b: "backLeg", kind: "screw" },
        { a: "arm", b: "frontLeg", kind: "screw" },
        { a: "arm", b: "backLeg", kind: "screw" },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const get = (id: string) => solved.poses.find((pose) => pose.id === id)!;
    assert.ok(Math.abs(get("rail").bounds.min.x - get("frontLeg").bounds.max.x) < 0.05, `rail x ${get("rail").bounds.min.x}`);
    assert.ok(Math.abs(get("arm").bounds.max.x - get("backLeg").bounds.min.x) < 0.05, `arm x ${get("arm").bounds.max.x}`);
    const lines = checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses));
    assert.deepEqual(overlaps(lines, /Seat Rail|Arm|Leg/), []);
  });

  it("gives every spaced back slat the joint written for the first one", () => {
    const solved = solveBoard(plan({
      name: "Chair back",
      parts: [
        { id: "cleat", name: "Back Cleat", role: "rail", along: "x", orient: "on-edge", stock: plank(20, 0.75, 2.5) },
        { id: "slat", name: "Back Slat", role: "slat", along: "y", stock: plank(30, 0.75, 2.5) },
      ],
      relations: [
        { kind: "offset", part: "slat", host: "cleat", axis: "y", inches: -10 },
        { kind: "attached-to-face", part: "slat", host: "cleat", face: "front" },
        { kind: "spaced", part: "slat", axis: "x", count: 5, gap: 1.5 },
      ],
      joints: [{ a: "slat", b: "cleat", kind: "screw" }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    for (let i = 2; i <= 5; i++) assert.ok(solved.plan.joints.some((joint) => joint.a === `slat~${i}` && joint.b === "cleat"), `slat~${i} has no joint`);
    const lines = checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses));
    assert.deepEqual(overlaps(lines, /Back Slat|Back Cleat/), []);
  });
});

describe("board plan round 5: budget, repair slice and between spans", () => {
  const withEnv = async (vars: Record<string, string | undefined>, fn: () => Promise<void> | void) => {
    const saved: Record<string, string | undefined> = {};
    for (const key of Object.keys(vars)) saved[key] = process.env[key];
    for (const [key, value] of Object.entries(vars)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    try { await fn(); } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  };

  it("reads the budget, the call cap and the repair model from the environment", async () => {
    await withEnv({ YARD_BOARD_PLAN_BUDGET_MS: undefined, YARD_BOARD_PLAN_TIMEOUT_MS: undefined, YARD_BOARD_PLAN_REPAIR_MODEL: undefined, YARD_BOARD_PLAN_REPAIR_EFFORT: undefined }, () => {
      assert.equal(boardBudgetMs(), 150_000);
      assert.equal(boardCallCapMs(), 150_000);
      assert.equal(boardRepairModel(), "grok-4.5");
      assert.equal(boardRepairEffort(), "low");
    });
    await withEnv({ YARD_BOARD_PLAN_BUDGET_MS: "300000", YARD_BOARD_PLAN_TIMEOUT_MS: "90000", YARD_BOARD_PLAN_REPAIR_MODEL: "grok-4.3", YARD_BOARD_PLAN_REPAIR_EFFORT: "default" }, () => {
      assert.equal(boardBudgetMs(), 300_000);
      assert.equal(boardCallCapMs(), 90_000);
      assert.equal(boardRepairModel(), "grok-4.3");
      assert.equal(boardRepairEffort(), undefined);
    });
    assert.equal(BOARD_MAX_TOKENS, 6000);
  });

  it("stops a model call at the budget that the environment sets", async () => {
    await withEnv({ YARD_BOARD_PLAN: "1", YARD_BOARD_PLAN_BUDGET_MS: "60", YARD_BOARD_PLAN_TIMEOUT_MS: undefined }, async () => {
      const started = Date.now();
      const out = await planBoard("blanket chest", { complete: () => new Promise((resolve) => setTimeout(() => resolve({ ok: false, error: "slow" }), 600)) });
      assert.equal(out.served, "engine");
      assert.match(out.reason, /timeout/);
      assert.ok(out.trace[0].ms < 400, String(out.trace[0].ms));
      assert.ok(Date.now() - started < 2_000);
    });
  });

  it("gives a repair its minimum slice when the plan call used the budget", async () => {
    await withEnv({ YARD_BOARD_PLAN: "1", YARD_BOARD_PLAN_BUDGET_MS: undefined }, async () => {
      const slices: { kind?: string; timeoutMs?: number }[] = [];
      const out = await planBoard("stool", {
        budgetMs: 200,
        complete: async (_messages, call) => {
          slices.push({ kind: call?.kind, timeoutMs: call?.timeoutMs });
          if (call?.kind === "plan") await new Promise((resolve) => setTimeout(resolve, 150));
          return { ok: true, text: "not json" };
        },
      });
      assert.equal(out.served, "engine");
      assert.deepEqual(slices.map((item) => item.kind), ["plan", "repair"]);
      assert.ok((slices[1].timeoutMs ?? 0) >= 59_000, String(slices[1].timeoutMs));
    });
  });

  it("does not stretch the budget when the plan call itself timed out", async () => {
    await withEnv({ YARD_BOARD_PLAN: "1" }, async () => {
      const kinds: string[] = [];
      const out = await planBoard("stool", {
        budgetMs: 80,
        complete: async (_messages, call) => {
          kinds.push(call?.kind ?? "?");
          await new Promise((resolve) => setTimeout(resolve, 300));
          return { ok: true, text: "{}" };
        },
      });
      assert.equal(out.served, "engine");
      assert.deepEqual(kinds, ["plan"]);
    });
  });
});

describe("board plan round 6: spans derived from the opening", () => {
  const post = { ...pineBoard, length: 16, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate" as const, usd: 4 } };
  const railBetween = (railLength: number, gap: number, extra: { fixed?: boolean; kind?: "board" | "hardware"; measure?: "clear" | "center" } = {}) => plan({
    parts: [
      { id: "a", name: "Post A", role: "post", along: "y", stock: post },
      { id: "b", name: "Post B", role: "post", along: "y", stock: post },
      { id: "c", name: "Post C", role: "post", along: "y", stock: post },
      { id: "rail", name: "Rail", role: "rail", along: "x", orient: "on-edge", ...(extra.fixed ? { fixed: true, fixedWhy: "bought part" } : {}), stock: { ...pineBoard, kind: extra.kind ?? "board", length: railLength, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } } },
    ],
    relations: [
      { kind: "offset", part: "b", host: "a", axis: "x", inches: gap },
      { kind: "offset", part: "c", host: "a", axis: "z", inches: 10 },
      { kind: "between", part: "rail", a: "a", b: "b", axis: "x", ...(extra.measure ? { measure: extra.measure } : {}) },
    ],
  });
  const railOf = (solved: ReturnType<typeof solveBoard>) => {
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) throw new Error("unsolved");
    return { pose: solved.poses.find((item) => item.id === "rail")!, part: solved.plan.parts.find((item) => item.id === "rail")!, notes: solved.notes ?? [], solved };
  };

  it("keeps a rail that already fits the opening and says nothing", () => {
    const rail = railOf(solveBoard(railBetween(16.5, 18)));
    assert.ok(Math.abs(rail.pose.size.width - 16.5) < 0.01);
    assert.equal(rail.notes.length, 0);
  });

  it("cuts a wall to the opening when the stated length and the hosts disagree (24 against 30)", () => {
    const rail = railOf(solveBoard(railBetween(24, 31.5)));
    assert.ok(Math.abs(rail.pose.size.width - 30) < 0.01, String(rail.pose.size.width));
    assert.ok(Math.abs(rail.part.stock.length - 30) < 0.01, "the cut list length is the derived one");
    assert.match(rail.notes.join(" "), /Rail: cut to the 30\.00 in opening, not the stated 24\.00 in/);
    const left = rail.solved.poses.find((item) => item.id === "a")!;
    assert.ok(Math.abs(rail.pose.position.x - (left.position.x + left.size.width)) < 0.05);
  });

  it("reads a center to center hint as a hint, the same way", () => {
    const rail = railOf(solveBoard(railBetween(18, 18)));
    assert.ok(Math.abs(rail.pose.size.width - 16.5) < 0.01, String(rail.pose.size.width));
  });

  it("fails a derived length under half or over double the stated one, naming both numbers", () => {
    const over = solveBoard(railBetween(10, 31.5));
    assert.equal(over.ok, false);
    if (!over.ok) assert.match(over.errors.join(" "), /Rail is 10\.00 in along x and the opening between Post A and Post B is 30\.00 in; .*over double/);
    const under = solveBoard(railBetween(70, 31.5));
    assert.equal(under.ok, false);
    if (!under.ok) assert.match(under.errors.join(" "), /Rail is 70\.00 in .* 30\.00 in; .*under half/);
    assert.equal(solveBoard(railBetween(15.1, 31.5)).ok, true);
  });

  it("moves the host, and the posts that share its spacing, to fit a fixed rail", () => {
    const rail = railOf(solveBoard(railBetween(24, 31.5, { fixed: true })));
    assert.ok(Math.abs(rail.pose.size.width - 24) < 0.01, String(rail.pose.size.width));
    const b = rail.solved.poses.find((item) => item.id === "b")!;
    assert.ok(Math.abs(b.position.x - 25.5) < 0.05, String(b.position.x));
    assert.match(rail.notes.join(" "), /Post B moved from 31\.50 to 25\.50 in from Post A/);
    const hardware = railOf(solveBoard(railBetween(24, 31.5, { kind: "hardware" })));
    assert.ok(Math.abs(hardware.pose.size.width - 24) < 0.01);
  });

  it("fails a fixed rail between hosts it may not move", () => {
    const tilted = plan({
      parts: [
        { id: "a", name: "Post A", role: "post", along: "y", stock: post },
        { id: "b", name: "Post B", role: "post", along: "y", stock: post },
        { id: "rail", name: "Rail", role: "rail", along: "x", orient: "on-edge", fixed: true, fixedWhy: "bought", stock: { ...pineBoard, length: 24, actual: { thick: 0.75, face: 1.5 } } },
      ],
      relations: [
        { kind: "angled", part: "a", axis: "z", degrees: 10 },
        { kind: "offset", part: "b", host: "a", axis: "x", inches: 31.5 },
        { kind: "between", part: "rail", a: "a", b: "b", axis: "x" },
        { kind: "offset", part: "rail", host: "a", axis: "y", inches: 10 },
      ],
    });
    const solved = solveBoard(tilted);
    assert.equal(solved.ok, false);
    if (!solved.ok) assert.match(solved.errors.join(" "), /Rail is 24\.00 in along x and the opening between/);
  });

  it("measures the opening between splayed legs at the height of the stretcher", () => {
    const leg = { ...pineBoard, length: 30, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate" as const, usd: 4 } };
    const at = (height: number) => plan({
      parts: [
        { id: "l", name: "Leg L", role: "leg", along: "y", stock: leg },
        { id: "r", name: "Leg R", role: "leg", along: "y", stock: leg },
        { id: "rail", name: "Stretcher", role: "stretcher", along: "x", orient: "on-edge", stock: { ...pineBoard, length: 20, actual: { thick: 0.75, face: 1.5 } } },
      ],
      relations: [
        { kind: "angled", part: "l", axis: "z", degrees: -15 },
        { kind: "angled", part: "r", axis: "z", degrees: 15 },
        { kind: "offset", part: "r", host: "l", axis: "x", inches: 30 },
        { kind: "offset", part: "rail", host: "l", axis: "y", inches: height },
        { kind: "between", part: "rail", a: "l", b: "r", axis: "x" },
      ],
    });
    const low = railOf(solveBoard(at(4)));
    const high = railOf(solveBoard(at(16)));
    const drop = low.pose.size.width - high.pose.size.width;
    const expected = 2 * 12 * Math.tan((15 * Math.PI) / 180);
    assert.ok(drop > expected - 1 && drop < expected + 1, "low " + low.pose.size.width + " high " + high.pose.size.width + " drop " + drop + " expected " + expected);
    assert.ok(low.pose.size.width > 15 && high.pose.size.width > 8);
  });

  it("still solves the worked example without changing a length", () => {
    const solved = solveBoard(WORKED_TABLE);
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    assert.equal(solved.notes, undefined);
    for (const part of WORKED_TABLE.parts) {
      const kept = solved.plan.parts.find((item) => item.id === part.id);
      assert.equal(kept?.stock.length, part.stock.length);
    }
  });
});

describe("board plan round 5 rulebook", () => {
  it("lets a countertop slab sit on the floor and rejects a shelf with nothing under it", () => {
    const slab = solveBoard(plan({
      name: "Butcher block",
      parts: [{ id: "top", name: "Butcher block", role: "top", along: "x", stock: { ...pineBoard, nominal: "8/4", length: 72, actual: { thick: 1.5, face: 25 }, price: { source: "estimate", usd: 8 } } }],
    }));
    assert.equal(slab.ok, true, slab.ok ? "" : slab.errors.join(" | "));
    if (!slab.ok) return;
    assert.equal(checkBoard(slab.plan, slab.poses, compileBoard(slab.plan, slab.poses)).some((line) => /rests on the floor/.test(line)), false);
    const shelf = solveBoard(plan({
      parts: [{ id: "shelf", name: "Shelf", role: "shelf", along: "x", stock: pineBoard }],
    }));
    assert.equal(shelf.ok, true);
    if (!shelf.ok) return;
    assert.ok(checkBoard(shelf.plan, shelf.poses, compileBoard(shelf.plan, shelf.poses)).some((line) => /rests on the floor/.test(line)));
  });

  it("accepts a stretcher that meets the legs on the oriented boxes", () => {
    const leg = { ...pineBoard, length: 17, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate" as const, usd: 4 } };
    const solved = solveBoard(plan({
      parts: [
        { id: "a", name: "Leg A", role: "leg", along: "y", stock: leg },
        { id: "b", name: "Leg B", role: "leg", along: "y", stock: leg },
        { id: "side", name: "Stretcher", role: "stretcher", along: "x", orient: "on-edge", stock: { ...leg, length: 10.5, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } } },
      ],
      relations: [
        { kind: "offset", part: "b", host: "a", axis: "x", inches: 12 },
        { kind: "between", part: "side", a: "a", b: "b", axis: "x" },
      ],
      joints: [
        { a: "side", b: "a", kind: "screw" },
        { a: "side", b: "b", kind: "screw" },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    assert.equal(checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses)).some((line) => /do not touch/.test(line)), false);
  });

  it("does not require a hardware peg to touch like a board", () => {
    const solved = solveBoard(plan({
      parts: [
        { id: "rail", name: "Rail", role: "rail", along: "x", orient: "on-edge", stock: pineBoard },
        { id: "peg", name: "Peg", role: "peg", along: "z", stock: { ...pineBoard, kind: "hardware", length: 2, actual: { thick: 0.25, face: 0.25 }, price: { source: "estimate", usd: 1 } } },
      ],
      relations: [{ kind: "offset", part: "peg", host: "rail", axis: "z", inches: 8 }],
      joints: [{ a: "peg", b: "rail", kind: "screw" }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    assert.equal(checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses)).some((line) => /do not touch/.test(line)), false);
  });

  it("does not treat a dog house wall as a wall hanging", () => {
    const solved = solveBoard(plan({
      name: "Dog house",
      parts: [
        { id: "left", name: "Left wall", role: "wall", along: "z", orient: "on-edge", stock: pineBoard },
        { id: "right", name: "Right wall", role: "wall", along: "z", orient: "on-edge", stock: pineBoard },
      ],
      relations: [{ kind: "offset", part: "right", host: "left", axis: "x", inches: 20 }],
      joints: [{ a: "left", b: "right", kind: "screw" }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    assert.equal(checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses)).some((line) => /wall hardware|hangs on the wall/.test(line)), false);
  });

  it("requires a cleat for a hanging shelf and rejects screws alone", () => {
    const shelf = { ...pineBoard, length: 24 };
    const screws = solveBoard(plan({
      parts: [
        { id: "shelf", name: "Shelf", role: "shelf", along: "x", stock: shelf },
        { id: "wall", name: "Wall plane", role: "wall-mount", along: "x", stock: { ...shelf, kind: "hardware", length: 1, actual: { thick: 0.5, face: 0.5 }, price: { source: "estimate", usd: 1 } } },
      ],
      relations: [{ kind: "offset", part: "shelf", host: "wall", axis: "y", inches: 40 }],
      joints: [{ a: "shelf", b: "wall", kind: "screw" }],
    }));
    assert.equal(screws.ok, true, screws.ok ? "" : screws.errors.join(" | "));
    if (!screws.ok) return;
    assert.ok(checkBoard(screws.plan, screws.poses, compileBoard(screws.plan, screws.poses)).some((line) => /wall hardware|hangs on the wall/.test(line)));
    const hung = solveBoard(plan({
      parts: [
        { id: "shelf", name: "Shelf", role: "shelf", along: "x", stock: shelf },
        { id: "cleat", name: "French cleat", role: "cleat", along: "x", orient: "on-edge", stock: pineBoard },
        { id: "wall", name: "Wall plane", role: "wall-mount", along: "x", stock: { ...shelf, kind: "hardware", length: 1, actual: { thick: 0.5, face: 0.5 }, price: { source: "estimate", usd: 1 } } },
      ],
      relations: [
        { kind: "offset", part: "cleat", host: "wall", axis: "y", inches: 40 },
        { kind: "on-top-of", part: "shelf", host: "cleat" },
      ],
      joints: [
        { a: "cleat", b: "wall", kind: "screw" },
        { a: "shelf", b: "cleat", kind: "hang" },
      ],
    }));
    assert.equal(hung.ok, true, hung.ok ? "" : hung.errors.join(" | "));
    if (!hung.ok) return;
    const gaps = checkBoard(hung.plan, hung.poses, compileBoard(hung.plan, hung.poses));
    assert.equal(gaps.some((line) => /wall hardware|hangs on the wall/.test(line)), false, gaps.join(" | "));
  });

  it("rejects a claimed entrance that has no cut on a front or wall", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "front", name: "Front", role: "side", along: "x", orient: "on-edge", stock: pineBoard }],
      features: [{ phrase: "an entrance cutout", partIds: ["front"], buyNames: [], stepTitles: [] }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const compiled = compileBoard(solved.plan, solved.poses);
    assert.ok(checkBoard(solved.plan, solved.poses, compiled).some((line) => /entrance/.test(line) && /no part has that cut/.test(line)));
    assert.equal(compiled.project.panels[0].cutouts, undefined);
  });

  it("buys a 1.5 by 25 face that no single board can supply as edge-glued boards, glue and a glue-up step", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "top", name: "Top", role: "top", along: "x", stock: { ...pineBoard, nominal: "1.5x25", length: 22, actual: { thick: 1.5, face: 25 }, price: { source: "estimate", usd: 12 } } }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const out = compileBoard(solved.plan, solved.poses);
    assert.deepEqual(checkBoard(solved.plan, solved.poses, out).filter((line) => /edge-glued|sheet goods/.test(line)), []);
    const row = out.buy.bom.find((line) => /1.5x25/.test(line.name))!;
    assert.match(row.notes ?? "", /edge-glued, 5 boards per panel/);
    assert.equal(row.quantity, 2, "five 22 in strips nest three to a 6 ft board");
    assert.ok(out.buy.bom.some((line) => /glue/i.test(line.name)));
    assert.match(out.buy.instructions[0].description, /Edge-glue 5 boards/);
  });

  it("buys a 6 ft butcher block from estimated maple as five 8 ft boards (a 6 ft cut needs trim) and glue, not one 25 in board", () => {
    const solved = solveBoard(plan({
      name: "Butcher block",
      parts: [{ id: "top", name: "Countertop", role: "top", along: "x", orient: "flat", stock: { kind: "board", species: "maple", nominal: "8/4", actual: { thick: 1.5, face: 25 }, length: 72, price: { source: "estimate", usd: 300 } } }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const out = compileBoard(solved.plan, solved.poses);
    const row = out.buy.bom.find((line) => /maple/.test(line.name))!;
    assert.match(row.name, /maple 8\/4 × 5.5 in × 8 ft/);
    assert.equal(row.quantity, 5);
    assert.ok(out.buy.bom.some((line) => /glue/i.test(line.name)));
    assert.equal(out.buy.instructions[0].title, "Glue up Countertop");
  });

  it("allows a mitered corner and still rejects a full overlap", () => {
    const rail = { ...pineBoard, length: 12, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } };
    const corner = solveBoard(plan({
      parts: [
        { id: "bottom", name: "Bottom rail", role: "rail", along: "x", stock: rail },
        { id: "side", name: "Side rail", role: "rail", along: "z", stock: { ...rail, length: 8 } },
      ],
      relations: [
        { kind: "mitered", part: "bottom", end: "end", degrees: 45 },
        { kind: "mitered", part: "side", end: "start", degrees: 45 },
        { kind: "offset", part: "side", host: "bottom", axis: "x", inches: 10.5 },
      ],
      joints: [{ a: "bottom", b: "side", kind: "glue" }],
    }));
    assert.equal(corner.ok, true, corner.ok ? "" : corner.errors.join(" | "));
    if (!corner.ok) return;
    assert.equal(checkBoard(corner.plan, corner.poses, compileBoard(corner.plan, corner.poses)).some((line) => /passes through|embeds/.test(line)), false);
    const buried = solveBoard(plan({
      parts: [
        { id: "a", name: "Rail A", role: "rail", along: "x", stock: rail },
        { id: "b", name: "Rail B", role: "rail", along: "x", stock: rail },
      ],
      relations: [
        { kind: "mitered", part: "a", end: "end", degrees: 45 },
        { kind: "mitered", part: "b", end: "end", degrees: 45 },
      ],
      joints: [{ a: "a", b: "b", kind: "glue" }],
    }));
    assert.equal(buried.ok, true);
    if (!buried.ok) return;
    assert.ok(checkBoard(buried.plan, buried.poses, compileBoard(buried.plan, buried.poses)).some((line) => /passes through|embeds/.test(line)));
  });

  it("buys wood glue when a joint is glued", () => {
    const solved = solveBoard(plan({
      parts: [
        { id: "a", name: "Leaf A", role: "top", along: "x", stock: pineBoard },
        { id: "b", name: "Leaf B", role: "top", along: "x", stock: pineBoard },
      ],
      relations: [{ kind: "offset", part: "b", host: "a", axis: "z", inches: 3.5 }],
      joints: [{ a: "a", b: "b", kind: "glue" }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const glue = compileBoard(solved.plan, solved.poses).buy.bom.find((row) => row.catalogId === "glue" || /wood glue/i.test(row.name));
    assert.ok(glue);
    assert.equal(glue.estimatedCost, getCatalogItem("glue")?.unitCostUsd);
  });

  it("reports overall size from the true extents", () => {
    const solved = solveBoard(plan({
      parts: [{ id: "leg", name: "Leg", role: "leg", along: "y", stock: { ...pineBoard, length: 30, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate", usd: 4 } } }],
      relations: [{ kind: "angled", part: "leg", axis: "z", degrees: 12 }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const span = (axis: "x" | "y" | "z") => Math.max(...solved.poses.map((pose) => pose.bounds.max[axis])) - Math.min(...solved.poses.map((pose) => pose.bounds.min[axis]));
    const overall = compileBoard(solved.plan, solved.poses).project.overall;
    assert.ok(Math.abs(overall.width - span("x")) < 0.05, String(overall.width));
    assert.ok(Math.abs(overall.depth - span("z")) < 0.05);
    assert.ok(overall.width > solved.poses[0].size.width + 0.2);
  });

  it("prices a butcher block from the catalog section, not the model's unit guess", () => {
    const item = getCatalogItem("lumber-2x4-8");
    assert.ok(item?.unitCostUsd);
    const strip = { ...pineBoard, species: "maple", nominal: "2x4", length: 40, actual: { thick: 1.5, face: 3.5 }, price: { source: "estimate" as const, usd: 20 } };
    const solved = solveBoard(plan({
      parts: [
        { id: "a", name: "Strip A", role: "top", along: "x", stock: strip },
        { id: "b", name: "Strip B", role: "top", along: "x", stock: strip },
      ],
      relations: [{ kind: "offset", part: "b", host: "a", axis: "z", inches: 3.5 }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const line = compileBoard(solved.plan, solved.poses).buy.bom.find((row) => /maple/i.test(row.name));
    assert.ok(line, compileBoard(solved.plan, solved.poses).buy.bom.map((row) => row.name).join(" | "));
    assert.equal(line.catalogId, "lumber-2x4-8");
    assert.equal(line.estimatedCost, Math.round((item.unitCostUsd ?? 0) * line.quantity * 100) / 100);
    assert.notEqual(line.estimatedCost, 20 * line.quantity);
  });
});

describe("board plan round 6 rulebook", () => {
  it("accepts a round candle recess given by diameter", () => {
    const solved = solveBoard(plan({
      parts: [{
        id: "top",
        name: "Top plate",
        role: "top",
        along: "x",
        stock: pineBoard,
        ops: [{ kind: "hole" }],
      }],
      features: [{ phrase: "a candle hole 1.5 in diameter and 0.5 in deep", partIds: ["top"], buyNames: [], stepTitles: [] }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const gaps = checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses));
    assert.equal(gaps.some((line) => /width and a height|needs a size/.test(line)), false, gaps.join(" | "));
    const cut = compileBoard(solved.plan, solved.poses).project.panels[0].cutouts?.[0];
    assert.ok(cut);
    assert.equal(cut.width, 1.5);
    assert.equal(cut.height, 0.5);
  });

  it("rejects 1.5 in stock cut from 3/4 plywood and accepts 8/4 lumber", () => {
    const ply = solveBoard(plan({
      parts: [{ id: "strip", name: "Strip", role: "top", along: "x", stock: { ...pineBoard, kind: "sheet", species: "maple", nominal: "3/4 plywood", length: 40, actual: { thick: 1.5, face: 2 }, price: { source: "estimate", usd: 20 } } }],
    }));
    assert.equal(ply.ok, true);
    if (!ply.ok) return;
    const plyGaps = checkBoard(ply.plan, ply.poses, compileBoard(ply.plan, ply.poses));
    assert.ok(plyGaps.some((line) => /1\.50 in thick/.test(line) && /0\.75 in/.test(line)), plyGaps.join(" | "));
    const buy = compileBoard(ply.plan, ply.poses).buy.bom.map((row) => row.name).join(" | ");
    assert.equal(/3\/4.*[Pp]lywood/.test(buy) && /maple/.test(buy), false, buy);
    const lumber = solveBoard(plan({
      parts: [{ id: "strip", name: "Strip", role: "top", along: "x", stock: { ...pineBoard, species: "maple", nominal: "8/4", length: 40, actual: { thick: 1.5, face: 2 }, price: { source: "estimate", usd: 8 } } }],
    }));
    assert.equal(lumber.ok, true);
    if (!lumber.ok) return;
    assert.equal(checkBoard(lumber.plan, lumber.poses, compileBoard(lumber.plan, lumber.poses)).some((line) => /thick and/.test(line)), false);
  });

  it("allows a tenon-length overlap and rejects a deeper one", () => {
    const block = { ...pineBoard, length: 6, nominal: "4x4", actual: { thick: 3.5, face: 3.5 }, price: { source: "estimate" as const, usd: 6 } };
    const pair = (inches: number) => solveBoard(plan({
      parts: [
        { id: "a", name: "Stile", role: "post", along: "x", stock: block },
        { id: "b", name: "Rail", role: "rail", along: "x", stock: block },
      ],
      relations: [{ kind: "offset", part: "b", host: "a", axis: "x", inches }],
      joints: [{ a: "a", b: "b", kind: "dowel" }],
    }));
    const tenon = JOINT_ALLOWANCE.mortise;
    const shallow = pair(6 - tenon);
    assert.equal(shallow.ok, true, shallow.ok ? "" : shallow.errors.join(" | "));
    if (!shallow.ok) return;
    shallow.plan.joints[0] = { ...shallow.plan.joints[0], kind: "mortise" as "dowel" };
    assert.equal(checkBoard(shallow.plan, shallow.poses, compileBoard(shallow.plan, shallow.poses)).some((line) => /embeds|allowance/.test(line)), false);
    const deep = pair(6 - tenon - 1);
    assert.equal(deep.ok, true, deep.ok ? "" : deep.errors.join(" | "));
    if (!deep.ok) return;
    deep.plan.joints[0] = { ...deep.plan.joints[0], kind: "mortise" as "dowel" };
    assert.ok(checkBoard(deep.plan, deep.poses, compileBoard(deep.plan, deep.poses)).some((line) => /embeds|allowance/.test(line)));
  });

  it("names both parts, the depth, and the axis when two parts overlap with no joint", () => {
    const solved = solveBoard(plan({
      parts: [
        { id: "rail", name: "Rail", role: "rail", along: "x", orient: "on-edge", stock: pineBoard },
        { id: "slat", name: "Slat 3", role: "slat", along: "x", stock: pineBoard },
      ],
      relations: [{ kind: "offset", part: "slat", host: "rail", axis: "x", inches: 0 }],
    }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const line = checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses)).find((item) => /passes through/.test(item));
    assert.ok(line, "expected an overlap");
    assert.match(line, /Rail/);
    assert.match(line, /Slat 3/);
    assert.match(line, /by \d+\.\d+ in along [xyz]/);
    assert.match(line, /or add a joint/);
  });

  it("accepts a screwed joint whose faces meet within 1/16 in", () => {
    const board = { ...pineBoard, length: 10, nominal: "1x4" };
    const solved = solveBoard(plan({
      parts: [
        { id: "a", name: "Apron", role: "apron", along: "x", stock: board },
        { id: "b", name: "Leg", role: "leg", along: "x", stock: board },
      ],
      relations: [{ kind: "offset", part: "b", host: "a", axis: "x", inches: 10.05 }],
      joints: [{ a: "a", b: "b", kind: "screw" }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    assert.equal(checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses)).some((line) => /do not touch/.test(line)), false);
  });

  it("does not call a splayed sawhorse a tip risk", () => {
    const leg = { ...pineBoard, length: 30, nominal: "2x4", actual: { thick: 1.5, face: 3.5 }, price: { source: "estimate" as const, usd: 5 } };
    const solved = solveBoard(plan({
      name: "Sawhorse",
      parts: [
        { id: "left", name: "Left leg", role: "leg", along: "y", stock: leg },
        { id: "right", name: "Right leg", role: "leg", along: "y", stock: leg },
      ],
      relations: [
        { kind: "offset", part: "right", host: "left", axis: "x", inches: 20 },
        { kind: "angled", part: "left", axis: "z", degrees: -12 },
        { kind: "angled", part: "right", axis: "z", degrees: 12 },
      ],
      joints: [{ a: "left", b: "right", kind: "screw" }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const left = solved.poses.find((pose) => pose.id === "left");
    const right = solved.poses.find((pose) => pose.id === "right");
    assert.ok(left && right);
    const foot = Math.abs(left.foot.x - right.foot.x);
    const top = Math.abs(left.top.x - right.top.x);
    assert.ok(foot > top, `feet ${foot} tops ${top}`);
    assert.equal(checkBoard(solved.plan, solved.poses, compileBoard(solved.plan, solved.poses)).some((line) => /tip/.test(line)), false);
  });

  it("puts wood glue on a glued blanket chest", () => {
    const side = { ...pineBoard, length: 24, nominal: "1x6", actual: { thick: 0.75, face: 5.5 } };
    const solved = solveBoard(plan({
      name: "Blanket chest",
      parts: [
        { id: "front", name: "Front", role: "side", along: "x", orient: "on-edge", stock: side },
        { id: "back", name: "Back", role: "side", along: "x", orient: "on-edge", stock: side },
      ],
      relations: [{ kind: "offset", part: "back", host: "front", axis: "z", inches: 12 }],
      joints: [{ a: "front", b: "back", kind: "glue" }],
      features: [{ phrase: "glue the chest", partIds: ["front"], buyNames: [], stepTitles: ["Glue the front to the back"] }],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    assert.ok(compileBoard(solved.plan, solved.poses).buy.bom.some((row) => row.catalogId === "glue" || /wood glue/i.test(row.name)));
  });
});

describe("board plan round 7: root fixes from the dev6 live run", () => {
  const post = { ...pineBoard, length: 16, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate" as const, usd: 4 } };
  const hosts = (gap: number): BoardPlan["parts"] => [
    { id: "a", name: "Post A", role: "post", along: "y", stock: post },
    { id: "b", name: "Post B", role: "post", along: "y", stock: post },
  ];

  it("does not move hosts for a fixed part whose length does not run across the opening (frame rails cannot collapse)", () => {
    const rail = { ...pineBoard, length: 10, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } };
    const solved = solveBoard(plan({
      parts: [
        { id: "top", name: "Top rail", role: "rail", along: "x", orient: "flat", stock: { ...rail, length: 12 } },
        { id: "bottom", name: "Bottom rail", role: "rail", along: "x", orient: "flat", stock: { ...rail, length: 12 } },
        // Its length runs front to back, so it cannot span the up-and-down opening between the rails.
        { id: "left", name: "Left rail", role: "rail", along: "z", orient: "flat", fixed: true, fixedWhy: "bought rail", stock: rail },
      ],
      relations: [
        { kind: "offset", part: "bottom", host: "top", axis: "y", inches: -10 },
        { kind: "between", part: "left", a: "top", b: "bottom", axis: "y" },
      ],
    }));
    assert.equal(solved.ok, false);
    if (!solved.ok) assert.match(solved.errors.join(" "), /Left rail .* its length does not run across that opening/);
  });

  it("bridges the opening with a tilted part along its own tilt instead of calling it fixed", () => {
    const brace = { ...pineBoard, length: 14, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } };
    const solved = solveBoard(plan({
      parts: [
        ...hosts(20),
        { id: "brace", name: "Brace", role: "brace", along: "x", orient: "flat", stock: brace },
      ],
      relations: [
        { kind: "offset", part: "b", host: "a", axis: "x", inches: 20 },
        { kind: "angled", part: "brace", axis: "z", degrees: 30 },
        { kind: "offset", part: "brace", host: "a", axis: "y", inches: 6 },
        { kind: "between", part: "brace", a: "a", b: "b", axis: "x" },
      ],
    }));
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return;
    const left = solved.poses.find((pose) => pose.id === "a")!;
    const right = solved.poses.find((pose) => pose.id === "b")!;
    const tilted = solved.poses.find((pose) => pose.id === "brace")!;
    assert.ok(Math.abs(tilted.bounds.min.x - left.bounds.max.x) < 0.1, String(tilted.bounds.min.x));
    assert.ok(Math.abs(tilted.bounds.max.x - right.bounds.min.x) < 0.1, String(tilted.bounds.max.x));
    const part = solved.plan.parts.find((item) => item.id === "brace")!;
    assert.ok(part.stock.length > 14 && part.stock.length < 28, String(part.stock.length));
    assert.match((solved.notes ?? []).join(" "), /along its tilt/);
  });

  it("says a fixed tilted part is fixed stock and what spacing it needs", () => {
    const hinge = { ...pineBoard, kind: "hardware" as const, length: 14, nominal: undefined, actual: { thick: 0.25, face: 1.5 }, price: { source: "estimate" as const, usd: 3 } };
    const solved = solveBoard(plan({
      parts: [...hosts(20), { id: "bar", name: "Bar", role: "bar", along: "x", orient: "flat", stock: hinge }],
      relations: [
        { kind: "offset", part: "b", host: "a", axis: "x", inches: 20 },
        { kind: "angled", part: "bar", axis: "z", degrees: 30 },
        { kind: "offset", part: "bar", host: "a", axis: "y", inches: 6 },
        { kind: "between", part: "bar", a: "a", b: "b", axis: "x" },
      ],
    }));
    assert.equal(solved.ok, false);
    if (!solved.ok) assert.match(solved.errors.join(" "), /Bar is .* in along x and the opening between Post A and Post B is .* in; Bar is fixed stock at .* in; space the hosts/);
  });

  it("ignores fixed on cut stock with a note, and honors it for a bought part that says why", () => {
    const rail = { ...pineBoard, length: 24, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } };
    const make = (extra: Record<string, unknown>, stock = rail) => plan({
      parts: [...hosts(31.5), { id: "rail", name: "Rail", role: "rail", along: "x", orient: "on-edge", ...extra, stock }],
      relations: [
        { kind: "offset", part: "b", host: "a", axis: "x", inches: 31.5 },
        { kind: "between", part: "rail", a: "a", b: "b", axis: "x" },
      ],
    } as never);
    const ignored = solveBoard(make({ fixed: true }));
    assert.equal(ignored.ok, true, ignored.ok ? "" : ignored.errors.join(" | "));
    if (ignored.ok) {
      assert.ok(Math.abs(ignored.poses.find((pose) => pose.id === "rail")!.size.width - 30) < 0.01);
      assert.match((ignored.notes ?? []).join(" "), /Rail: fixed was ignored, it is cut stock/);
    }
    const honored = solveBoard(make({ fixed: true, fixedWhy: "a bought 24 in slide" }));
    assert.equal(honored.ok, true);
    if (honored.ok) assert.ok(Math.abs(honored.poses.find((pose) => pose.id === "rail")!.size.width - 24) < 0.01);
    const hardware = solveBoard(make({}, { ...rail, kind: "hardware" as const }));
    assert.equal(hardware.ok, true);
    if (hardware.ok) assert.ok(Math.abs(hardware.poses.find((pose) => pose.id === "rail")!.size.width - 24) < 0.01);
  });

  it("names the offset that puts hosts closer than their width and what to set it to", () => {
    const rail = { ...pineBoard, length: 10, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } };
    const solved = solveBoard(plan({
      parts: [...hosts(1), { id: "rail", name: "Rail", role: "rail", along: "x", orient: "on-edge", stock: rail }],
      relations: [
        { kind: "offset", part: "b", host: "a", axis: "x", inches: 1 },
        { kind: "between", part: "rail", a: "a", b: "b", axis: "x" },
      ],
    }));
    assert.equal(solved.ok, false);
    if (!solved.ok) assert.match(solved.errors.join(" "), /Post B is offset 1\.00 in along x from Post A, but they are 1\.50 and 1\.50 in wide\. Set that offset to 11\.50 in so there is room for the 10\.00 in Rail/);
  });

  const wallPlan = (orient: "flat" | "on-edge") => plan({
    name: "Key board",
    parts: [
      { id: "panel", name: "Back panel", role: "back", along: "x", orient, stock: { ...pineBoard, length: 18, nominal: "1x6", actual: { thick: 0.75, face: 5.5 } } },
      { id: "cleat", name: "French cleat", role: "cleat", along: "x", orient: "on-edge", stock: { ...pineBoard, length: 16, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } } },
      { id: "anchor", name: "Wall anchor", role: "anchor", along: "z", stock: { ...pineBoard, kind: "hardware" as const, length: 1.5, nominal: undefined, actual: { thick: 0.25, face: 0.25 }, price: { source: "estimate" as const, usd: 4 } } },
    ],
    relations: [
      { kind: "attached-to-face", part: "cleat", host: "panel", face: "back" },
      { kind: "centered", part: "cleat", host: "panel", axis: "x" },
      { kind: "attached-to-face", part: "anchor", host: "cleat", face: "back" },
    ],
    joints: [{ a: "cleat", b: "panel", kind: "screw" }, { a: "anchor", b: "cleat", kind: "hang" }],
    features: [{ phrase: "French cleat and wall anchors for hanging", partIds: ["cleat", "anchor"], buyNames: [], stepTitles: [] }],
  });
  const gapsOf = (input: BoardPlan) => {
    const solved = solveBoard(input);
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return { gaps: [] as string[], compiled: undefined as never, solved };
    const compiled = compileBoard(solved.plan, solved.poses);
    return { gaps: checkBoard(solved.plan, solved.poses, compiled), compiled, solved };
  };

  it("sends back a wall-hung back panel that lies flat and accepts one that stands", () => {
    assert.match(gapsOf(wallPlan("flat")).gaps.join(" | "), /Back panel hangs on the wall but lies flat/);
    assert.doesNotMatch(gapsOf(wallPlan("on-edge")).gaps.join(" | "), /lies flat/);
  });

  it("buys hinges for a hinge joint, with a count that follows the swinging part", () => {
    const hingePlan = (lid: number, name = "Lid") => plan({
      parts: [
        { id: "base", name: "Base", role: "base", along: "x", stock: { ...pineBoard, length: lid, nominal: "1x8", actual: { thick: 0.75, face: 7.25 } } },
        { id: "lid", name: name, role: name.toLowerCase(), along: "x", stock: { ...pineBoard, length: lid, nominal: "1x8", actual: { thick: 0.75, face: 7.25 } } },
      ],
      relations: [{ kind: "on-top-of", part: "lid", host: "base" }],
      joints: [{ a: "lid", b: "base", kind: "hinge" }],
    });
    const rows = (input: BoardPlan) => gapsOf(input).compiled.buy.bom.filter((line) => /hinge/i.test(line.name));
    assert.equal(rows(hingePlan(12))[0]?.quantity, 2);
    assert.equal(rows(hingePlan(40))[0]?.quantity, 3);
    assert.equal(rows(hingePlan(8, "Stand brace"))[0]?.quantity, 1);
    assert.match(rows(hingePlan(12))[0].name, /Hinge for Lid/);
    assert.doesNotMatch(gapsOf(hingePlan(12)).gaps.join(" | "), /no hinge/);
  });

  it("does not buy a second set of hinges when a hinge part is already joined", () => {
    const withPart = plan({
      parts: [
        { id: "base", name: "Base", role: "base", along: "x", stock: { ...pineBoard, length: 12, nominal: "1x8", actual: { thick: 0.75, face: 7.25 } } },
        { id: "lid", name: "Lid", role: "lid", along: "x", stock: { ...pineBoard, length: 12, nominal: "1x8", actual: { thick: 0.75, face: 7.25 } } },
        { id: "hinge", name: "Hinge", role: "hinge", along: "x", stock: { ...pineBoard, kind: "hardware" as const, length: 3, nominal: undefined, actual: { thick: 0.125, face: 2 }, price: { source: "estimate" as const, usd: 6 } } },
      ],
      relations: [{ kind: "on-top-of", part: "lid", host: "base" }, { kind: "attached-to-face", part: "hinge", host: "lid", face: "top" }],
      joints: [{ a: "lid", b: "base", kind: "hinge" }, { a: "hinge", b: "lid", kind: "screw" }],
    });
    const rows = gapsOf(withPart).compiled.buy.bom.filter((line) => /hinge/i.test(line.name));
    assert.equal(rows.length, 1);
    assert.doesNotMatch(rows[0].name, /Hinge for/);
  });

  it("drops a claimed feature the plan does not have from the served sentence", () => {
    const bare = gapsOf(wallPlan("on-edge"));
    assert.deepEqual(unbackedClaims("A board with a hinged stand brace and a bird entrance.", bare.solved.ok ? bare.solved.plan : wallPlan("on-edge"), bare.compiled), ["hinged", "entrance", "hole or recess"].filter((item) => item !== "hole or recess"));
    assert.deepEqual(unbackedClaims("Back panel with a French cleat.", wallPlan("on-edge"), bare.compiled), []);
  });

  it("serves the model's sentence without the unbacked claim", async () => {
    const holder = plan({
      name: "Napkin holder",
      parts: [
        { id: "base", name: "Base", role: "base", along: "x", orient: "flat", stock: { ...pineBoard, length: 7, nominal: "1x6", actual: { thick: 0.75, face: 5.5 } } },
        { id: "sideL", name: "Left side", role: "side", along: "z", orient: "on-edge", stock: { ...pineBoard, length: 5.5, nominal: "1x4", actual: { thick: 0.75, face: 3.5 } } },
        { id: "sideR", name: "Right side", role: "side", along: "z", orient: "on-edge", stock: { ...pineBoard, length: 5.5, nominal: "1x4", actual: { thick: 0.75, face: 3.5 } } },
      ],
      relations: [
        { kind: "on-top-of", part: "sideL", host: "base" }, { kind: "flush-with", part: "sideL", host: "base", face: "left" },
        { kind: "on-top-of", part: "sideR", host: "base" }, { kind: "flush-with", part: "sideR", host: "base", face: "right" },
      ],
      joints: [{ a: "sideL", b: "base", kind: "glue" }, { a: "sideR", b: "base", kind: "glue" }],
      features: [{ phrase: "holds napkins", partIds: ["base", "sideL", "sideR"], buyNames: [], stepTitles: [] }],
    });
    const mine = gapsOf(holder);
    assert.deepEqual(mine.gaps, []);
    const previous = process.env.YARD_BOARD_PLAN;
    process.env.YARD_BOARD_PLAN = "1";
    const out = await planBoard("napkin holder", {
      budgetMs: 5_000,
      complete: async () => ({ ok: true, text: JSON.stringify(holder) }),
      judge: async () => ({ real: true, reason: "A napkin holder with a hinged drop leaf." }),
    });
    if (previous === undefined) delete process.env.YARD_BOARD_PLAN;
    else process.env.YARD_BOARD_PLAN = previous;
    assert.equal(out.served, "board", out.reason);
    assert.match(out.reason, /Left out of the summary because the plan has no such part or cut: hinged/);
    assert.doesNotMatch(out.reason, /drop leaf/);
  });

  it("tells the model to use fixed rarely and to stand wall-hung backs upright", async () => {
    let system = "";
    const previous = process.env.YARD_BOARD_PLAN;
    process.env.YARD_BOARD_PLAN = "1";
    await planBoard("stool", { budgetMs: 2_000, complete: async (messages) => { system = messages[0].content; return { ok: false, error: "stop" }; } });
    if (previous === undefined) delete process.env.YARD_BOARD_PLAN;
    else process.env.YARD_BOARD_PLAN = previous;
    assert.match(system, /fixed:true needs fixedWhy/);
    assert.match(system, /wall-hung back or board stands upright/);
  });
});

describe("board plan round 8: group centering, overhang, actionable messages, two first plans", () => {
  const gapsOf = (input: BoardPlan) => {
    const solved = solveBoard(input);
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return { gaps: [] as string[], compiled: undefined as never, solved };
    const compiled = compileBoard(solved.plan, solved.poses);
    return { gaps: checkBoard(solved.plan, solved.poses, compiled), compiled, solved };
  };
  const leg = (id: string, name: string) => ({ id, name, role: "leg", along: "y" as const, orient: "upright" as const, stock: { ...pineBoard, length: 18, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate" as const, usd: 3 } } });
  const stool = (joinAll: boolean) => plan({
    name: "Stool",
    parts: [
      leg("leg1", "Leg 1"), leg("leg2", "Leg 2"), leg("leg3", "Leg 3"), leg("leg4", "Leg 4"),
      { id: "seat", name: "Seat", role: "seat", along: "x", orient: "flat", stock: { kind: "sheet", species: "pine", nominal: "3/4 plywood", actual: { thick: 0.75, face: 14 }, length: 14, price: { source: "estimate", usd: 20 } } },
    ],
    relations: [
      { kind: "offset", part: "leg2", host: "leg1", axis: "x", inches: 12.5 },
      { kind: "offset", part: "leg3", host: "leg1", axis: "z", inches: 12.5 },
      { kind: "offset", part: "leg4", host: "leg2", axis: "z", inches: 12.5 },
      { kind: "on-top-of", part: "seat", host: "leg1" },
      { kind: "centered", part: "seat", host: "leg1", axis: "x" },
      { kind: "centered", part: "seat", host: "leg1", axis: "z" },
    ],
    // Without joinAll the seat names one leg, and the legs are tied to each other (as stretchers would) so they are one body.
    joints: joinAll
      ? ["leg1", "leg2", "leg3", "leg4"].map((id) => ({ a: "seat", b: id, kind: "screw" as const }))
      : [{ a: "seat", b: "leg1", kind: "screw" as const }, { a: "leg1", b: "leg2", kind: "screw" as const }, { a: "leg1", b: "leg3", kind: "screw" as const }, { a: "leg2", b: "leg4", kind: "screw" as const }],
  });
  const mid = (pose: { bounds: { min: Record<string, number>; max: Record<string, number> } }, axis: "x" | "z") => (pose.bounds.min[axis] + pose.bounds.max[axis]) / 2;
  const box = (poses: { id: string; bounds: { min: Record<string, number>; max: Record<string, number> } }[], ids: string[], axis: "x" | "z") => {
    const own = poses.filter((pose) => ids.includes(pose.id));
    return (Math.min(...own.map((pose) => pose.bounds.min[axis])) + Math.max(...own.map((pose) => pose.bounds.max[axis]))) / 2;
  };

  it("centers a seat over all the legs it is joined to, not the one leg it names", () => {
    const out = gapsOf(stool(true));
    assert.equal(out.solved.ok, true);
    if (!out.solved.ok) return;
    const seat = out.solved.poses.find((pose) => pose.id === "seat")!;
    for (const axis of ["x", "z"] as const) assert.ok(Math.abs(mid(seat, axis) - box(out.solved.poses, ["leg1", "leg2", "leg3", "leg4"], axis)) < 0.05, axis + " " + mid(seat, axis));
    assert.deepEqual(out.gaps.filter((gap) => /do not touch|overhangs/.test(gap)), []);
  });

  const chest = () => {
    const wall = (id: string, name: string, along: "x" | "z", length: number) => ({ id, name, role: "side", along, orient: "on-edge" as const, stock: { kind: "sheet" as const, species: "pine", nominal: "3/4 plywood", actual: { thick: 0.75, face: 18 }, length, price: { source: "estimate" as const, usd: 20 } } });
    return plan({
      name: "Blanket chest",
      parts: [
        wall("left", "Left side", "z", 16), wall("right", "Right side", "z", 16), wall("back", "Back", "x", 34.5), wall("front", "Front", "x", 34.5),
        { id: "lid", name: "Lid", role: "lid", along: "x", orient: "flat", stock: { kind: "sheet", species: "pine", nominal: "3/4 plywood", actual: { thick: 0.75, face: 16 }, length: 36, price: { source: "estimate", usd: 20 } } },
      ],
      relations: [
        { kind: "offset", part: "right", host: "left", axis: "x", inches: 35.25 },
        { kind: "offset", part: "back", host: "left", axis: "x", inches: 0.75 },
        { kind: "offset", part: "front", host: "left", axis: "x", inches: 0.75 },
        { kind: "offset", part: "front", host: "left", axis: "z", inches: 15.25 },
        { kind: "on-top-of", part: "lid", host: "left" },
        { kind: "centered", part: "lid", host: "left", axis: "x" },
        { kind: "centered", part: "lid", host: "left", axis: "z" },
      ],
      joints: [
        { a: "back", b: "left", kind: "screw" }, { a: "back", b: "right", kind: "screw" }, { a: "front", b: "left", kind: "screw" }, { a: "front", b: "right", kind: "screw" },
        { a: "lid", b: "back", kind: "hinge" },
      ],
    });
  };

  it("centers a lid over the chest body through the walls joined to its supports", () => {
    const out = gapsOf(chest());
    assert.equal(out.solved.ok, true);
    if (!out.solved.ok) return;
    const lid = out.solved.poses.find((pose) => pose.id === "lid")!;
    for (const axis of ["x", "z"] as const) assert.ok(Math.abs(mid(lid, axis) - box(out.solved.poses, ["left", "right", "back", "front"], axis)) < 0.05, axis + " " + mid(lid, axis));
    assert.deepEqual(out.gaps.filter((gap) => /overhangs/.test(gap)), []);
  });

  it("leaves a top centered on its one support where it is", () => {
    const candle = plan({
      name: "Candle holder",
      parts: [
        { id: "base", name: "Base", role: "base", along: "x", orient: "flat", stock: { ...pineBoard, length: 6, nominal: "1x6", actual: { thick: 0.75, face: 5.5 } } },
        { id: "stem", name: "Stem", role: "stem", along: "y", orient: "upright", stock: { ...pineBoard, length: 8, nominal: "2x2", actual: { thick: 1.5, face: 1.5 } } },
        { id: "top", name: "Top", role: "top", along: "x", orient: "flat", stock: { ...pineBoard, length: 4, nominal: "1x4", actual: { thick: 0.75, face: 3.5 } } },
      ],
      relations: [
        { kind: "on-top-of", part: "stem", host: "base" }, { kind: "centered", part: "stem", host: "base", axis: "x" }, { kind: "centered", part: "stem", host: "base", axis: "z" },
        { kind: "on-top-of", part: "top", host: "stem" }, { kind: "centered", part: "top", host: "stem", axis: "x" }, { kind: "centered", part: "top", host: "stem", axis: "z" },
      ],
      joints: [{ a: "stem", b: "base", kind: "screw" }, { a: "top", b: "stem", kind: "screw" }],
    });
    const out = gapsOf(candle);
    assert.equal(out.solved.ok, true);
    if (!out.solved.ok) return;
    const top = out.solved.poses.find((pose) => pose.id === "top")!;
    const stem = out.solved.poses.find((pose) => pose.id === "stem")!;
    assert.ok(Math.abs(mid(top, "x") - mid(stem, "x")) < 0.01);
    assert.deepEqual(out.gaps.filter((gap) => /overhangs/.test(gap)), []);
  });

  it("sends back a seat that hangs off the legs and says how far to move it", () => {
    const out = gapsOf(stool(false));
    const hang = out.gaps.find((gap) => /Seat overhangs the body below it/.test(gap));
    assert.ok(hang, out.gaps.join(" | "));
    assert.match(hang!, /Seat must move (to the right|forward) \d+\.\d\d in along [xz] to center over the body: Seat's [xz] comes from its centered on Leg 1; replace that centered with an offset from Leg 1 of/);
  });

  it("says which part to move, which way and how far for a gap or a joint that sinks in", () => {
    const pair = (inches: number, kind: "screw" | "glue") => plan({
      parts: [leg("post", "Post"), { id: "rail", name: "Rail", role: "rail", along: "x", orient: "on-edge", stock: { ...pineBoard, length: 10 } }],
      relations: [{ kind: "offset", part: "rail", host: "post", axis: "x", inches }],
      joints: [{ a: "rail", b: "post", kind }],
    });
    const apart = gapsOf(pair(6, "screw")).gaps.find((gap) => /do not touch/.test(gap));
    assert.ok(apart);
    assert.match(apart!, /\. Rail must move to the left 4\.50 in along x to meet Post: Rail's x comes from its offset from Post; set that offset to 1\.50 \(now 6\.00\)$/);
    const sunk = gapsOf(pair(0.5, "glue")).gaps.find((gap) => /embeds/.test(gap));
    assert.ok(sunk);
    assert.match(sunk!, /^overlap: Rail embeds .* allowance\. Rail must move (to the right|to the left|up|down|forward|back) \d+\.\d\d in along [xyz] to sit against Post: /);
  });

  it("asks for two first plans at once and serves the first that passes, else repairs the one that got further", async () => {
    const good = stool(true);
    // A stock size no store sells has no exact fix, so the code cannot make it and the repair is asked.
    const bad = { ...good, parts: good.parts.map((part, index) => (index === 0 ? { ...part, stock: { ...part.stock, nominal: "odd stick" } } : part)) };
    const previous = process.env.YARD_BOARD_PLAN;
    process.env.YARD_BOARD_PLAN = "1";
    try {
      let n = 0;
      const served = await planBoard("stool", {
        budgetMs: 10_000,
        parallel: 2,
        complete: (_messages, call) => { const mine = n++; return new Promise((resolve) => setTimeout(() => resolve({ ok: true, text: mine === 0 ? "not json" : JSON.stringify(good) }), mine === 0 ? 5 : 40)); },
        judge: async () => ({ real: true, reason: "A stool." }),
      });
      assert.equal(served.served, "board", served.reason);
      assert.deepEqual(served.trace.map((call) => call.kind), ["plan", "plan", "judge"]);
      const seen: string[] = [];
      let m = 0;
      await planBoard("stool", {
        budgetMs: 10_000,
        parallel: 2,
        complete: async (messages, call) => {
          if (call?.kind === "repair") { seen.push(messages[1].content); return { ok: false, error: "stop" }; }
          return { ok: true, text: m++ === 0 ? "not json" : JSON.stringify(bad) };
        },
        judge: async () => ({ real: true, reason: "A stool." }),
      });
      assert.equal(seen.length, 1);
      assert.doesNotMatch(seen[0], /not JSON/);
      assert.match(seen[0], /The plan that failed:/);
    } finally {
      if (previous === undefined) delete process.env.YARD_BOARD_PLAN;
      else process.env.YARD_BOARD_PLAN = previous;
    }
  });

  it("tells the model to center a seat, lid or top on the whole group", async () => {
    let system = "";
    const previous = process.env.YARD_BOARD_PLAN;
    process.env.YARD_BOARD_PLAN = "1";
    await planBoard("stool", { budgetMs: 2_000, complete: async (messages) => { system = messages[0].content; return { ok: false, error: "stop" }; } });
    if (previous === undefined) delete process.env.YARD_BOARD_PLAN;
    else process.env.YARD_BOARD_PLAN = previous;
    assert.match(system, /Center a seat, lid or top on the whole group/);
  });
});

describe("board plan round 9: relation hints, hardware, group cover, glue-ups, mitered frames", () => {
  const gapsOf = (input: BoardPlan) => {
    const solved = solveBoard(input);
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) return { gaps: [] as string[], compiled: undefined as never, solved };
    const compiled = compileBoard(solved.plan, solved.poses);
    return { gaps: checkBoard(solved.plan, solved.poses, compiled), compiled, solved };
  };
  const two = { ...pineBoard, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: { source: "estimate" as const, usd: 3 } };
  const leg = (id: string, name: string, length = 18) => ({ id, name, role: "leg", along: "y" as const, orient: "upright" as const, stock: { ...two, length } });
  const legs = [leg("l1", "Leg 1"), leg("l2", "Leg 2"), leg("l3", "Leg 3"), leg("l4", "Leg 4")];
  const legRelations = [
    { kind: "offset" as const, part: "l2", host: "l1", axis: "x" as const, inches: 12.5 },
    { kind: "offset" as const, part: "l3", host: "l1", axis: "z" as const, inches: 12.5 },
    { kind: "offset" as const, part: "l4", host: "l2", axis: "z" as const, inches: 12.5 },
  ];
  const seat = (face: number) => ({ id: "seat", name: "Seat", role: "seat", along: "x" as const, orient: "flat" as const, stock: { kind: "sheet" as const, species: "pine", nominal: "3/4 plywood", actual: { thick: 0.75, face }, length: 14, price: { source: "estimate" as const, usd: 20 } } });

  it("names both relations in a clash and says which one to drop", () => {
    const solved = solveBoard(plan({
      parts: [leg("l1", "Leg 1"), seat(14)],
      relations: [{ kind: "on-top-of", part: "seat", host: "l1" }, { kind: "offset", part: "seat", host: "l1", axis: "y", inches: 10 }],
      joints: [{ a: "seat", b: "l1", kind: "screw" }],
    }));
    assert.equal(solved.ok, false);
    if (solved.ok) return;
    assert.match(solved.errors[0], /wants y at .* wants y at/);
    assert.match(solved.errors[0], /Two relations set Seat's y: .*Drop or change its offset from Leg 1 \(10\.00 in\); its on-top-of Leg 1 already sets y\. Never put two relations on one axis/);
  });

  it("points a gap at the relation that placed the part and the number to give it", () => {
    const rail = { id: "rail", name: "Rail", role: "rail", along: "x" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 10 } };
    const offset = gapsOf(plan({ parts: [leg("post", "Post"), rail], relations: [{ kind: "offset", part: "rail", host: "post", axis: "x", inches: 6 }], joints: [{ a: "rail", b: "post", kind: "screw" }] }));
    assert.ok(offset.gaps.some((gap) => /Rail's x comes from its offset from Post; set that offset to 1\.50 \(now 6\.00\)/.test(gap)), offset.gaps.join(" | "));
    const reverse = gapsOf(plan({ parts: [leg("post", "Post"), rail], relations: [{ kind: "offset", part: "post", host: "rail", axis: "x", inches: -6 }], joints: [{ a: "rail", b: "post", kind: "screw" }] }));
    assert.ok(reverse.gaps.some((gap) => /comes from (its offset from|the offset of) /.test(gap) && /set that offset to/.test(gap)), reverse.gaps.join(" | "));
  });

  it("tells the repair to edit the named relation and never add a second one on an axis", async () => {
    const seen: string[] = [];
    let system = "";
    const previous = process.env.YARD_BOARD_PLAN;
    process.env.YARD_BOARD_PLAN = "1";
    try {
      await planBoard("stool", {
        budgetMs: 5_000,
        complete: async (messages, call) => {
          system = messages[0].content;
          if (call?.kind === "repair") { seen.push(messages[1].content); return { ok: false, error: "stop" }; }
          return { ok: true, text: JSON.stringify(plan({ parts: [{ ...leg("l1", "Leg 1"), stock: { ...leg("l1", "Leg 1").stock, nominal: "odd stick" } }, seat(14)], relations: [{ kind: "on-top-of", part: "seat", host: "l1" }, { kind: "offset", part: "seat", host: "l1", axis: "y", inches: 10 }] })) };
        },
      });
    } finally {
      if (previous === undefined) delete process.env.YARD_BOARD_PLAN;
      else process.env.YARD_BOARD_PLAN = previous;
    }
    assert.match(system, /edit the relation that sets that axis .*never add a second relation on the same axis/);
    assert.match(seen[0], /Edit that relation in place/);
    // The clash names one relation to drop, so the code drops it; the repair sees what is left and the plan with the drop made.
    assert.match(seen[0], /Leg 1 needs a stock size/);
    assert.doesNotMatch(seen[0], /"axis":"y","inches":10/);
  });

  it("lets hardware and dowel pins go into the wood without a joint", () => {
    const board = { id: "back", name: "Back board", role: "back", along: "x" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 12 } };
    const anchor = { id: "anchor", name: "Wall anchor", role: "wall anchor", along: "z" as const, stock: { ...pineBoard, kind: "hardware" as const, length: 2, actual: { thick: 0.25, face: 0.25 }, price: { source: "estimate" as const, usd: 1 } } };
    const peg = { id: "peg", name: "Peg", role: "peg", along: "z" as const, stock: { kind: "dowel" as const, species: "oak", nominal: "1/2 dowel", actual: { thick: 0.5, face: 0.5 }, length: 3, price: { source: "estimate" as const, usd: 1 } } };
    const out = gapsOf(plan({ parts: [board, anchor, peg], relations: [{ kind: "offset", part: "anchor", host: "back", axis: "x", inches: 2 }, { kind: "offset", part: "peg", host: "back", axis: "x", inches: 6 }], joints: [{ a: "peg", b: "back", kind: "glue" }] }));
    assert.deepEqual(out.gaps.filter((gap) => /overlap/.test(gap)), []);
  });

  const cleatPlan = (halves: 1 | 2) => plan({
    name: "Key holder",
    parts: [
      { id: "back", name: "Back board", role: "back", along: "x", orient: "on-edge", stock: { ...pineBoard, length: 12, nominal: "1x6", actual: { thick: 0.75, face: 5.5 } } },
      { id: "cleat", name: "French cleat", role: "french cleat", along: "x", orient: "on-edge", stock: { ...pineBoard, length: 10, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } } },
      ...(halves === 2 ? [{ id: "wallCleat", name: "Wall cleat", role: "french cleat", along: "x" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 10, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } } }] : []),
      { id: "anchor", name: "Wall anchors", role: "wall anchor", along: "z", stock: { ...pineBoard, kind: "hardware", length: 1, actual: { thick: 0.25, face: 0.25 }, price: { source: "estimate", usd: 2 } } },
    ],
    relations: [
      { kind: "attached-to-face", part: "cleat", host: "back", face: "back" },
      { kind: "offset", part: "cleat", host: "back", axis: "y", inches: 3 },
      { kind: "centered", part: "cleat", host: "back", axis: "x" },
      ...(halves === 2 ? [
        { kind: "offset" as const, part: "wallCleat", host: "cleat", axis: "y" as const, inches: 0.75 },
        { kind: "offset" as const, part: "wallCleat", host: "cleat", axis: "z" as const, inches: -0.5 },
        { kind: "centered" as const, part: "wallCleat", host: "cleat", axis: "x" as const },
      ] : []),
      { kind: "attached-to-face", part: "anchor", host: halves === 2 ? "wallCleat" : "cleat", face: "back" },
    ],
    joints: [
      { a: "cleat", b: "back", kind: "screw" },
      ...(halves === 2 ? [{ a: "cleat", b: "wallCleat", kind: "hang" as const }, { a: "anchor", b: "wallCleat", kind: "screw" as const }] : [{ a: "anchor", b: "cleat", kind: "hang" as const }]),
    ],
    features: [{ phrase: "hangs on a French cleat", partIds: ["cleat"], buyNames: [], stepTitles: [] }],
  });

  it("needs both halves of a French cleat and lets them nest", () => {
    const one = gapsOf(cleatPlan(1));
    assert.ok(one.gaps.some((gap) => /a French cleat has two halves/.test(gap)), one.gaps.join(" | "));
    const both = gapsOf(cleatPlan(2));
    assert.deepEqual(both.gaps.filter((gap) => /two halves|embeds .*cleat|cleat .*embeds/i.test(gap)), []);
  });

  it("centers a seat that rests on several legs with no centering, and keeps a spaced row where it starts", () => {
    const out = gapsOf(plan({
      parts: [...legs, seat(10)],
      relations: [...legRelations, { kind: "on-top-of", part: "seat", host: "l1" }],
      joints: ["l1", "l2", "l3", "l4"].map((id) => ({ a: "seat", b: id, kind: "screw" as const })),
    }));
    assert.ok(out.solved.ok, JSON.stringify(out.solved));
    if (!out.solved.ok) return;
    const s = out.solved.poses.find((pose) => pose.id === "seat")!;
    assert.ok(Math.abs((s.bounds.min.x + s.bounds.max.x) / 2 - 7) < 0.05, String(s.bounds.min.x));
    assert.ok(Math.abs((s.bounds.min.z + s.bounds.max.z) / 2 - 7) < 0.05, String(s.bounds.min.z));
    const slats = gapsOf(plan({
      parts: [
        { id: "a", name: "Left side", role: "side", along: "z", orient: "on-edge", stock: { ...pineBoard, length: 7.25 } },
        { id: "b", name: "Right side", role: "side", along: "z", orient: "on-edge", stock: { ...pineBoard, length: 7.25 } },
        { id: "slat", name: "Slat", role: "slat", along: "x", orient: "flat", stock: { ...pineBoard, length: 11, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } } },
      ],
      relations: [
        { kind: "offset", part: "b", host: "a", axis: "x", inches: 11.75 },
        { kind: "between", part: "slat", a: "a", b: "b", axis: "x" },
        { kind: "on-top-of", part: "slat", host: "a" }, { kind: "on-top-of", part: "slat", host: "b" },
        { kind: "spaced", part: "slat", axis: "z", count: 4, gap: 0.25, measure: "clear" },
      ],
      joints: [{ a: "slat", b: "a", kind: "screw" }, { a: "slat", b: "b", kind: "screw" }],
    }));
    assert.deepEqual(slats.gaps.filter((gap) => /do not touch/.test(gap)), []);
  });

  it("sends back a top that does not cover the legs under it, with a resize or a move", () => {
    const small = gapsOf(plan({
      parts: [...legs, seat(11.25)],
      relations: [...legRelations, ...["l1", "l2", "l3", "l4"].map((id) => ({ kind: "on-top-of" as const, part: "seat", host: id }))],
      joints: ["l1", "l2", "l3", "l4"].map((id) => ({ a: "seat", b: id, kind: "screw" as const })),
    }));
    assert.ok(small.gaps.some((gap) => /Seat does not cover .* along z: the supports span 14\.00 in and Seat is 11\.25 in\. Make Seat at least 14\.00 in along z/.test(gap)), small.gaps.join(" | "));
    const shifted = gapsOf(plan({
      parts: [...legs, seat(14)],
      relations: [...legRelations, { kind: "on-top-of", part: "seat", host: "l1" }, { kind: "offset", part: "seat", host: "l1", axis: "x", inches: 2 }, { kind: "offset", part: "seat", host: "l1", axis: "z", inches: 0 }],
      joints: ["l1", "l2", "l3", "l4"].map((id) => ({ a: "seat", b: id, kind: "screw" as const })),
    }));
    assert.ok(shifted.gaps.some((gap) => /Seat does not cover .* along x: .* Seat must move to the left 2\.00 in along x to center over them: Seat's x comes from its offset from Leg 1; set that offset to 0\.00 \(now 2\.00\)/.test(gap)), shifted.gaps.join(" | "));
  });

  const frame = (stileMiters: boolean) => {
    const stick = { ...pineBoard, nominal: "1x2", actual: { thick: 0.75, face: 1.5 } };
    return plan({
      name: "Picture frame",
      parts: [
        { id: "left", name: "Left stile", role: "stile", along: "y", orient: "on-edge", stock: { ...stick, length: 14 } },
        { id: "right", name: "Right stile", role: "stile", along: "y", orient: "on-edge", stock: { ...stick, length: 14 } },
        { id: "top", name: "Top rail", role: "rail", along: "x", orient: "on-edge", stock: { ...stick, length: 16 } },
        { id: "bottom", name: "Bottom rail", role: "rail", along: "x", orient: "on-edge", stock: { ...stick, length: 16 } },
      ],
      relations: [
        { kind: "offset", part: "right", host: "left", axis: "x", inches: 18 },
        { kind: "between", part: "top", a: "left", b: "right", axis: "x" },
        { kind: "between", part: "bottom", a: "left", b: "right", axis: "x" },
        { kind: "flush-with", part: "top", host: "left", face: "top" },
        { kind: "flush-with", part: "bottom", host: "left", face: "bottom" },
        ...(["top", "bottom", ...(stileMiters ? ["left", "right"] : [])] as const).flatMap((id) => (["start", "end"] as const).map((end) => ({ kind: "mitered" as const, part: id, end, degrees: 45 }))),
      ],
      joints: [{ a: "top", b: "left", kind: "glue" }, { a: "top", b: "right", kind: "glue" }, { a: "bottom", b: "left", kind: "glue" }, { a: "bottom", b: "right", kind: "glue" }],
    });
  };

  it("lays mitered stiles in the rails' plane and runs mitered rails out to the corners", () => {
    const out = gapsOf(frame(true));
    if (!out.solved.ok) return;
    const left = out.solved.poses.find((pose) => pose.id === "left")!;
    const top = out.solved.poses.find((pose) => pose.id === "top")!;
    assert.equal(left.size.width, 1.5, "the stile's face runs across x, like the rails'");
    assert.equal(left.size.depth, 0.75);
    assert.ok(Math.abs(top.bounds.min.x - left.bounds.min.x) < 0.01 && Math.abs(top.size.width - 19.5) < 0.01, JSON.stringify(top.bounds));
    assert.equal(out.compiled.project.overall.width, 19.5);
    const cuts = Object.fromEntries(out.compiled.buy.cutList.map((cut) => [cut.name, cut.lengthIn]));
    assert.deepEqual(cuts, { "Left stile": 14, "Right stile": 14, "Top rail": 19.5, "Bottom rail": 19.5 });
    assert.deepEqual(out.gaps, []);
  });

  it("sends back a mitered rail butted to a square stile", () => {
    const out = gapsOf(frame(false));
    assert.ok(out.gaps.some((gap) => /Top rail is mitered and Left stile is cut square where they meet/.test(gap)), out.gaps.join(" | "));
  });
});


describe("board plan round 10: auto-fix, hardware contact, floor, ripped cleats, supports, dowels, Buy rows, box sides", () => {
  const solveCheck = (input: BoardPlan) => {
    const solved = solveBoard(input);
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) throw new Error("unsolved");
    const compiled = compileBoard(solved.plan, solved.poses);
    return { solved, compiled, gaps: checkBoard(solved.plan, solved.poses, compiled) };
  };
  const est = (usd: number) => ({ source: "estimate" as const, usd });
  const post = { id: "post", name: "Post", role: "post", along: "y" as const, orient: "upright" as const, stock: { ...pineBoard, length: 18, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: est(3) } };
  const rail = { id: "rail", name: "Rail", role: "rail", along: "x" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 10 } };
  const withFlag = async <T>(run: () => Promise<T>): Promise<T> => {
    const previous = process.env.YARD_BOARD_PLAN;
    process.env.YARD_BOARD_PLAN = "1";
    try {
      return await run();
    } finally {
      if (previous === undefined) delete process.env.YARD_BOARD_PLAN;
      else process.env.YARD_BOARD_PLAN = previous;
    }
  };

  it("makes an exact offset fix in code and serves the plan with no model repair", async () => {
    const apart = plan({ parts: [post, rail], relations: [{ kind: "offset", part: "rail", host: "post", axis: "x", inches: 6 }], joints: [{ a: "rail", b: "post", kind: "screw" }] });
    assert.ok(solveCheck(apart).gaps.some((gap) => /do not touch/.test(gap)));
    const fixed = autoFix(apart);
    assert.equal(fixed.stage, 4, fixed.failures.join(" | "));
    assert.equal(fixed.steps, 1);
    assert.deepEqual(fixed.plan.relations, [{ kind: "offset", part: "rail", host: "post", axis: "x", inches: 1.5 }]);
    const served = await withFlag(() => planBoard("rail", { budgetMs: 5_000, complete: async () => ({ ok: true, text: JSON.stringify(apart) }), judge: async () => ({ real: true, reason: "A rail on a post." }) }));
    assert.equal(served.served, "board", served.reason);
    assert.deepEqual(served.trace.map((call) => call.kind), ["plan", "judge"]);
    assert.equal(served.autoFixed, 1);
  });

  it("drops the relation a clash names and solves again", () => {
    const cap = { ...rail, id: "cap", name: "Cap", role: "cap", orient: "flat" as const };
    const clash = plan({ parts: [post, cap], relations: [{ kind: "on-top-of", part: "cap", host: "post" }, { kind: "offset", part: "cap", host: "post", axis: "y", inches: 4 }], joints: [{ a: "cap", b: "post", kind: "screw" }] });
    const raw = solveBoard(clash);
    assert.equal(raw.ok, false);
    if (raw.ok) return;
    assert.deepEqual(raw.fixes, [{ kind: "drop", match: { kind: "offset", part: "cap", host: "post", axis: "y" } }]);
    const fixed = autoFix(clash);
    assert.ok(fixed.stage >= 3, fixed.failures.join(" | "));
    assert.ok(!fixed.plan.relations.some((relation) => relation.kind === "offset" && relation.axis === "y"));
  });

  const back = { id: "back", name: "Back", role: "back", along: "x" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 12 } };
  const lid = { id: "lid", name: "Lid", role: "lid", along: "x" as const, orient: "flat" as const, stock: { ...pineBoard, length: 12 } };
  const hinge = (id: string, name: string) => ({ id, name, role: "hinge", along: "x" as const, stock: { ...pineBoard, kind: "hardware" as const, length: 2, actual: { thick: 0.1, face: 1 }, price: est(4) } });
  const hinged = (z: number) => plan({
    parts: [back, lid, hinge("h1", "Hinge"), hinge("h2", "Hinge 2")],
    relations: [
      { kind: "on-top-of", part: "lid", host: "back" },
      { kind: "on-top-of", part: "h1", host: "back" }, { kind: "offset", part: "h1", host: "back", axis: "z", inches: z }, { kind: "offset", part: "h1", host: "back", axis: "x", inches: 1 },
      { kind: "on-top-of", part: "h2", host: "back" }, { kind: "offset", part: "h2", host: "back", axis: "z", inches: 0 }, { kind: "offset", part: "h2", host: "back", axis: "x", inches: 9 },
    ],
    joints: [{ a: "lid", b: "back", kind: "hinge" }, { a: "h1", b: "lid", kind: "screw" }, { a: "h2", b: "lid", kind: "screw" }],
  });

  it("sends back a hinge drawn away from the part it is joined to, and moves it in code", () => {
    const out = solveCheck(hinged(16));
    const gap = out.gaps.find((line) => /^Hinge is joined to Lid but does not touch it/.test(line));
    assert.ok(gap, out.gaps.join(" | "));
    assert.match(gap!, /Hinge's z comes from its offset from Back; set that offset to \d+\.\d\d \(now 16\.00\)/);
    const fixed = autoFix(hinged(16));
    assert.ok(!fixed.failures.some((line) => /Hinge/.test(line)), fixed.failures.join(" | "));
  });

  it("buys two hinges as one row and takes a 6 ft cut from an 8 ft board", () => {
    const out = solveCheck(hinged(0));
    const rows = out.compiled.buy.bom.filter((line) => /hinge/i.test(line.name));
    assert.equal(rows.length, 1, rows.map((line) => line.name).join(" | "));
    assert.equal(rows[0].name, "Hinge — Estimated price");
    assert.equal(rows[0].quantity, 2);
    assert.equal(rows[0].estimatedCost, 8);
    const shelf = solveCheck(plan({ parts: [{ id: "s", name: "Shelf board", role: "board", along: "x", orient: "flat", stock: { kind: "board", species: "oak", nominal: "1x5", actual: { thick: 0.75, face: 4.5 }, length: 72, price: est(20) } }] }));
    assert.match(shelf.compiled.buy.bom[0].name, /oak 1x5 × 8 ft/);
  });

  it("stands a build on the floor and flags anything below it", () => {
    const top = { ...rail, id: "top", name: "Top rail", length: 12 };
    const low = { ...rail, id: "low", name: "Bottom rail" };
    const solved = solveBoard(plan({ parts: [top, low], relations: [{ kind: "offset", part: "low", host: "top", axis: "y", inches: -16 }] }));
    assert.equal(solved.ok, true);
    if (!solved.ok) return;
    const byId = new Map(solved.poses.map((pose) => [pose.id, pose]));
    assert.ok(Math.abs(byId.get("low")!.bounds.min.y) < 0.01);
    assert.ok(Math.abs(byId.get("top")!.bounds.min.y - 16) < 0.01);
    const sunk = solved.poses.map((pose) => (pose.id === "low" ? { ...pose, bounds: { min: { ...pose.bounds.min, y: -1 }, max: pose.bounds.max } } : pose));
    const gaps = checkBoard(solved.plan, sunk, compileBoard(solved.plan, solved.poses));
    assert.ok(gaps.includes("Bottom rail sits 1.00 in below the floor"), gaps.join(" | "));
  });

  it("rips French cleat halves at 45° instead of tilting them", () => {
    const board = { ...back, name: "Back board", stock: { ...pineBoard, length: 24 } };
    const cleat = (id: string, name: string) => ({ id, name, role: "french cleat", along: "x" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 24 } });
    const out = solveCheck(plan({
      parts: [board, cleat("c1", "Build cleat"), cleat("c2", "Wall cleat")],
      relations: [
        { kind: "attached-to-face", part: "c1", host: "back", face: "back" }, { kind: "attached-to-face", part: "c2", host: "c1", face: "back" },
        { kind: "angled", part: "c1", axis: "x", degrees: 45 }, { kind: "angled", part: "c2", axis: "x", degrees: -45 },
      ],
      joints: [{ a: "c1", b: "back", kind: "screw" }, { a: "c2", b: "c1", kind: "hang" }],
    }));
    assert.ok(out.solved.poses.every((pose) => pose.rotations.length === 0));
    const cuts = out.compiled.buy.cutList.filter((cut) => /cleat/i.test(cut.name));
    assert.equal(cuts.length, 2);
    for (const cut of cuts) {
      assert.match(cut.notes ?? "", /Rip at 45° along the length/);
      assert.doesNotMatch(cut.notes ?? "", /Set this piece/);
    }
    assert.equal(out.compiled.buy.instructions[0].title, "Rip the French cleat");
    assert.ok(out.solved.notes?.some((note) => /ripped at 45°/.test(note)));
  });

  it("says how to move a shelf that sits outside its sides, and the code makes that move", () => {
    const side = (id: string, name: string) => ({ id, name, role: "side", along: "y" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 18, nominal: "1x10", actual: { thick: 0.75, face: 9.25 }, price: est(9) } });
    const shelf = { id: "shelf", name: "Shelf", role: "shelf", along: "x" as const, orient: "flat" as const, stock: { ...pineBoard, length: 11, nominal: "1x10", actual: { thick: 0.75, face: 9.25 }, price: est(9) } };
    const input = plan({
      parts: [side("l", "Left side"), side("r", "Right side"), shelf],
      relations: [
        { kind: "offset", part: "r", host: "l", axis: "x", inches: 11.75 },
        { kind: "offset", part: "shelf", host: "l", axis: "x", inches: 8 }, { kind: "offset", part: "shelf", host: "l", axis: "y", inches: 6 },
      ],
    });
    const out = solveCheck(input);
    const gap = out.gaps.find((line) => /sits outside the parts that support it/.test(line));
    assert.ok(gap, out.gaps.join(" | "));
    assert.match(gap!, /^Shelf sits outside the parts that support it: it reaches \d+\.\d\d in past them along x\. Shelf must move to the left \d+\.\d\d in along x to sit over them: Shelf's x comes from its offset from Left side; set that offset to /);
    const fixed = autoFix(input);
    assert.ok(!fixed.failures.some((line) => /sits outside/.test(line)), fixed.failures.join(" | "));
  });

  it("accepts a dowel named by its diameter", () => {
    const dowel = (nominal: string) => ({ id: "d", name: "Rod", role: "rod", along: "x" as const, stock: { kind: "dowel" as const, species: "oak", nominal, actual: { thick: nominal.startsWith("3/4") ? 0.75 : 0.5, face: nominal.startsWith("3/4") ? 0.75 : 0.5 }, length: 12, price: est(3) } });
    for (const nominal of ["1/2 dowel", "3/4\" dowel", "0.5 in rod"]) {
      const out = solveCheck(plan({ parts: [dowel(nominal)] }));
      assert.ok(!out.gaps.some((line) => /needs a stock size/.test(line)), nominal + ": " + out.gaps.join(" | "));
    }
  });

  it("catches box sides that run past the back, and cuts them to the box in code", () => {
    const b = (length: number, face: number) => ({ ...pineBoard, nominal: face > 6 ? "1x8" : "1x6", actual: { thick: 0.75, face }, length, price: est(8) });
    const input = plan({
      parts: [
        { id: "bottom", name: "Bottom", role: "bottom", along: "x", orient: "flat", stock: b(12, 7.25) },
        { id: "left", name: "Left side", role: "side", along: "z", orient: "on-edge", stock: b(8, 5.5) },
        { id: "right", name: "Right side", role: "side", along: "z", orient: "on-edge", stock: b(8, 5.5) },
        { id: "front", name: "Front", role: "front", along: "x", orient: "on-edge", stock: b(10.5, 5.5) },
        { id: "back", name: "Back", role: "back", along: "x", orient: "on-edge", stock: b(10.5, 5.5) },
      ],
      relations: [
        { kind: "on-top-of", part: "left", host: "bottom" }, { kind: "flush-with", part: "left", host: "bottom", face: "left" }, { kind: "flush-with", part: "left", host: "bottom", face: "front" },
        { kind: "on-top-of", part: "right", host: "bottom" }, { kind: "flush-with", part: "right", host: "bottom", face: "right" }, { kind: "flush-with", part: "right", host: "bottom", face: "front" },
        { kind: "on-top-of", part: "front", host: "bottom" }, { kind: "between", part: "front", a: "left", b: "right", axis: "x" }, { kind: "flush-with", part: "front", host: "bottom", face: "front" },
        { kind: "on-top-of", part: "back", host: "bottom" }, { kind: "between", part: "back", a: "left", b: "right", axis: "x" }, { kind: "flush-with", part: "back", host: "bottom", face: "back" },
      ],
      joints: [
        { a: "left", b: "bottom", kind: "glue" }, { a: "right", b: "bottom", kind: "glue" }, { a: "front", b: "bottom", kind: "glue" }, { a: "back", b: "bottom", kind: "glue" },
        { a: "front", b: "left", kind: "glue" }, { a: "front", b: "right", kind: "glue" }, { a: "back", b: "left", kind: "glue" }, { a: "back", b: "right", kind: "glue" },
      ],
    });
    const out = solveCheck(input);
    const gap = out.gaps.find((line) => /^Left side runs/.test(line));
    assert.ok(gap, out.gaps.join(" | "));
    assert.match(gap!, /^Left side runs 0\.75 in past Back along z: the box is 7\.25 in there and Left side is 8\.00 in\. Cut Left side to 7\.25 in so it ends flush with Back and Front$/);
    const fixed = autoFix(input);
    assert.ok(!fixed.failures.some((line) => / runs /.test(line)), fixed.failures.join(" | "));
    assert.equal(fixed.plan.parts.find((part) => part.id === "left")!.stock.length, 7.25);
  });
});

describe("board plan round 11: cleat tilt, out-of-plane moves, hardware within parts, shelf on cleat, face snaps", () => {
  const est = (usd: number) => ({ source: "estimate" as const, usd });
  const solveCheck = (input: BoardPlan) => {
    const solved = solveBoard(input);
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) throw new Error("unsolved");
    const compiled = compileBoard(solved.plan, solved.poses);
    return { solved, compiled, gaps: checkBoard(solved.plan, solved.poses, compiled) };
  };
  const board = (id: string, name: string, along: "x" | "y" | "z", orient: "flat" | "on-edge" | "upright", length: number, face = 3.5) =>
    ({ id, name, role: name.toLowerCase(), along, orient, stock: { ...pineBoard, length, nominal: face > 6 ? "1x8" : "1x4", actual: { thick: 0.75, face }, price: est(5) } });
  const cleated = (axis: "x" | "y" | "z", degrees: number) => plan({
    name: "Wall shelf",
    parts: [board("back", "Back board", "x", "on-edge", 24, 7.25), { ...board("c1", "Build cleat", "x", "on-edge", 24), role: "french cleat" }, { ...board("c2", "Wall cleat", "x", "on-edge", 24), role: "french cleat" }],
    relations: [
      { kind: "attached-to-face", part: "c1", host: "back", face: "back" }, { kind: "attached-to-face", part: "c2", host: "c1", face: "back" },
      ...(degrees ? [{ kind: "angled" as const, part: "c1", axis, degrees }, { kind: "angled" as const, part: "c2", axis, degrees: -degrees }] : []),
    ],
    joints: [{ a: "c1", b: "back", kind: "screw" }, { a: "c2", b: "c1", kind: "hang" }],
  });

  it("strips a French cleat tilt about any axis: the halves stay parallel, nested and are not lifted", () => {
    const flat = solveCheck(cleated("x", 0));
    for (const axis of ["x", "y", "z"] as const) {
      const out = solveCheck(cleated(axis, 45));
      assert.ok(out.solved.poses.every((pose) => pose.rotations.length === 0), axis);
      for (const pose of out.solved.poses) {
        const same = flat.solved.poses.find((other) => other.id === pose.id)!;
        assert.deepEqual(pose.bounds, same.bounds, axis + " " + pose.id);
      }
      assert.ok(!out.gaps.some((line) => /French cleat/.test(line)), out.gaps.join(" | "));
    }
  });

  it("adds wall screws and anchors to a wall-hung Buy that lists none, and says so", () => {
    const out = solveCheck(cleated("x", 45));
    assert.equal(isWallHung(out.solved.plan), true);
    const row = out.compiled.buy.bom.find((line) => /Wall screws and anchors/.test(line.name));
    assert.ok(row, out.compiled.buy.bom.map((line) => line.name).join(" | "));
    assert.equal(row!.quantity, 1);
    assert.ok(out.compiled.project.notes.some((note) => /Added wall screws and anchors to the Buy/.test(note)));
    const anchored = cleated("x", 0);
    anchored.parts.push({ id: "anchor", name: "Drywall anchors", role: "anchors", along: "x", stock: { ...pineBoard, kind: "hardware", length: 1, actual: { thick: 0.25, face: 0.25 }, price: est(6) } });
    const kept = solveCheck(anchored);
    assert.ok(!kept.compiled.buy.bom.some((line) => /Wall screws and anchors/.test(line.name)));
    const floor = solveCheck(plan({ parts: [board("s", "Shelf", "x", "flat", 12)] }));
    assert.ok(!floor.compiled.buy.bom.some((line) => /Wall screws and anchors/.test(line.name)));
  });

  it("sends back a shelf hung only on a cleat, and passes it once a back carries it", () => {
    const shelf = board("shelf", "Shelf", "x", "flat", 24, 7.25);
    const cleat = { ...board("c", "Cleat", "x", "on-edge", 24), role: "french cleat" };
    const bare = solveCheck(plan({
      parts: [shelf, cleat],
      relations: [{ kind: "attached-to-face", part: "c", host: "shelf", face: "back" }],
      joints: [{ a: "c", b: "shelf", kind: "hang" }],
    }));
    assert.ok(bare.gaps.some((line) => /^Shelf hangs only on a cleat: a flat shelf needs a back board/.test(line)), bare.gaps.join(" | "));
    const backed = solveCheck(plan({
      parts: [shelf, board("back", "Back", "x", "on-edge", 24, 7.25), cleat],
      relations: [{ kind: "on-top-of", part: "shelf", host: "back" }, { kind: "attached-to-face", part: "c", host: "back", face: "back" }],
      joints: [{ a: "shelf", b: "back", kind: "screw" }, { a: "c", b: "back", kind: "hang" }],
    }));
    assert.ok(!backed.gaps.some((line) => /hangs only on a cleat/.test(line)), backed.gaps.join(" | "));
  });

  const hinge = { id: "h", name: "Hinge", role: "hinge", along: "x" as const, stock: { ...pineBoard, kind: "hardware" as const, length: 2, actual: { thick: 0.1, face: 1 }, price: est(4) } };
  const lidBox = (start: number) => plan({
    parts: [board("back", "Back", "x", "on-edge", 12), board("lid", "Lid", "x", "flat", 12), hinge],
    relations: [
      { kind: "on-top-of", part: "lid", host: "back" }, { kind: "flush-with", part: "lid", host: "back", face: "back" },
      { kind: "attached-to-face", part: "h", host: "back", face: "back" }, { kind: "flush-with", part: "h", host: "back", face: "top" },
      { kind: "spaced", part: "h", axis: "x", count: 2, start, gap: 6 },
    ],
    joints: [{ a: "lid", b: "back", kind: "hinge" }, { a: "h", b: "back", kind: "screw" }],
  });

  it("catches a row of hinges hanging past the part it fastens, and moves the whole row in code", () => {
    const out = solveCheck(lidBox(5));
    const gap = out.gaps.find((line) => /hardware sits within the part it fastens/.test(line));
    assert.ok(gap, out.gaps.join(" | "));
    assert.match(gap!, /Move the row of Hinge to the left \d+\.\d\d in along x: the row of Hinge starts at 5\.00; set its start to /);
    const fixed = autoFix(lidBox(5));
    assert.ok(!fixed.failures.some((line) => /hardware sits within/.test(line)), fixed.failures.join(" | "));
    const row = fixed.plan.relations.find((relation) => relation.kind === "spaced");
    assert.ok(row && row.kind === "spaced" && row.start! < 5);
    assert.ok(!solveCheck(lidBox(1)).gaps.some((line) => /hardware sits within/.test(line)));
  });

  const frame = (zOffset: number) => {
    const piece = (id: string, name: string, along: "x" | "y", length: number) => ({ id, name, role: name.toLowerCase(), along, orient: along === "x" ? "on-edge" as const : "flat" as const, stock: { ...pineBoard, length, nominal: "1x2", actual: { thick: 0.75, face: 1.5 }, price: est(3) } });
    return plan({
      name: "Frame",
      parts: [piece("left", "Left stile", "y", 12), piece("top", "Top rail", "x", 10)],
      relations: [
        { kind: "mitered", part: "left", end: "end", degrees: 45 }, { kind: "mitered", part: "top", end: "start", degrees: 45 },
        { kind: "offset", part: "top", host: "left", axis: "y", inches: 10.5 }, { kind: "offset", part: "top", host: "left", axis: "z", inches: zOffset },
      ],
      joints: [{ a: "top", b: "left", kind: "glue" }],
    });
  };

  it("sends back a mitered frame piece out of the frame's plane, and lines it up in code", () => {
    const out = solveCheck(frame(0.5));
    const gap = out.gaps.find((line) => /out of the frame's plane/.test(line));
    assert.ok(gap, out.gaps.join(" | "));
    assert.match(gap!, /^Top rail sits 0\.50 in out of the frame's plane: mitered frame pieces lie in one plane\. Top rail must move back 0\.50 in along z to line up with Left stile/);
    const fixed = autoFix(frame(0.5));
    assert.ok(!fixed.failures.some((line) => /frame's plane/.test(line)), fixed.failures.join(" | "));
    assert.ok(!solveCheck(frame(0)).gaps.some((line) => /frame's plane/.test(line)));
  });

  it("never clears an overlap by moving a flat part out of its own plane", () => {
    const a = board("a", "Panel A", "x", "flat", 12, 7.25);
    const b = board("b", "Panel B", "z", "flat", 12, 7.25);
    const out = solveCheck(plan({ parts: [a, b], relations: [{ kind: "offset", part: "b", host: "a", axis: "x", inches: 2 }, { kind: "offset", part: "b", host: "a", axis: "z", inches: -2 }] }));
    const gap = out.gaps.find((line) => /passes through/.test(line));
    assert.ok(gap, out.gaps.join(" | "));
    assert.doesNotMatch(gap!, /along y to/);
    const { fixes } = checkBoardFixes(out.solved.plan, out.solved.poses, out.compiled);
    assert.ok(!fixes.some((fix) => fix.kind === "offset" && fix.axis === "y"), JSON.stringify(fixes));
  });

  it("snaps a joined part flush to the face its relation names", () => {
    const post = { id: "post", name: "Post", role: "post", along: "y" as const, orient: "upright" as const, stock: { ...pineBoard, length: 18, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: est(3) } };
    const cap = { ...board("cap", "Cap", "x", "flat", 6), };
    const out = solveCheck(plan({ parts: [post, cap], relations: [{ kind: "on-top-of", part: "cap", host: "post" }], joints: [{ a: "cap", b: "post", kind: "screw" }] }));
    assert.ok(!out.gaps.some((line) => /Cap/.test(line) && /belongs|overlap|touch/.test(line)), out.gaps.join(" | "));
    const sunk = out.solved.poses.map((pose) => (pose.id === "cap" ? { ...pose, position: { ...pose.position, y: pose.position.y - 0.5 }, corners: pose.corners.map((corner) => ({ ...corner, y: corner.y - 0.5 })), bounds: { min: { ...pose.bounds.min, y: pose.bounds.min.y - 0.5 }, max: { ...pose.bounds.max, y: pose.bounds.max.y - 0.5 } } } : pose));
    const gaps = checkBoard(out.solved.plan, sunk, out.compiled);
    const gap = gaps.find((line) => /belongs (on top of Post|under Cap)/.test(line));
    assert.ok(gap, gaps.join(" | "));
    assert.match(gap!, /0\.50 in along y to sit flush/);
  });
});

describe("board plan round 12: sheets, flat hardware, frame plane, tilted snaps, neighbour placement, dressed thickness", () => {
  const est = (usd: number) => ({ source: "estimate" as const, usd });
  const solveCheck = (input: BoardPlan) => {
    const solved = solveBoard(input);
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) throw new Error("unsolved");
    const compiled = compileBoard(solved.plan, solved.poses);
    return { solved, compiled, gaps: checkBoard(solved.plan, solved.poses, compiled) };
  };
  const ply = (id: string, name: string, length: number, face: number) => ({ id, name, role: name.toLowerCase(), along: "x" as const, orient: "flat" as const, stock: { kind: "sheet" as const, species: "pine", nominal: "3/4 plywood", actual: { thick: 0.75, face }, length, price: est(50) } });
  const shed = (roofName: string) => plan({
    parts: [ply("floor", "Floor", 48, 48), ply("roof", roofName, 54, 54)],
    relations: [{ kind: "offset", part: "roof", host: "floor", axis: "y", inches: 40 }, { kind: "offset", part: "roof", host: "floor", axis: "x", inches: -3 }],
    joints: [{ a: "roof", b: "floor", kind: "screw" }],
  });

  it("sends back a sheet part larger than any sheet, and buys the sheets the pieces really nest on", () => {
    const out = solveCheck(shed("Roof"));
    assert.ok(out.gaps.some((line) => /^Roof is 54\.00 × 54\.00 in and the largest sheet is 96 × 48 in: make it at most 96 in long and 48 in wide, or split it into 2 parts joined at a seam/.test(line)), out.gaps.join(" | "));
    const row = out.compiled.buy.bom.find((line) => /plywood/i.test(line.name));
    assert.equal(row?.quantity, 3, JSON.stringify(out.compiled.buy.bom));
    const seamed = solveCheck(shed("Roof (two panels, seam at the ridge)"));
    assert.ok(!seamed.gaps.some((line) => /largest sheet/.test(line)), seamed.gaps.join(" | "));
    assert.equal(seamed.compiled.buy.bom.find((line) => /plywood/i.test(line.name))?.quantity, 3);
  });

  it("turns flat hardware mounted edge-on so it lies flat on its face", () => {
    const back = { id: "back", name: "Back", role: "back", along: "x" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 12 } };
    const plate = { id: "plate", name: "Mending plate", role: "plate", along: "x" as const, orient: "flat" as const, stock: { ...pineBoard, kind: "hardware" as const, nominal: "plate", length: 3, actual: { thick: 0.1, face: 1.5 }, price: est(2) } };
    const input = plan({ parts: [back, plate], relations: [{ kind: "attached-to-face", part: "plate", host: "back", face: "front" }, { kind: "offset", part: "plate", host: "back", axis: "x", inches: 4 }, { kind: "offset", part: "plate", host: "back", axis: "y", inches: 1 }], joints: [{ a: "plate", b: "back", kind: "screw" }] });
    const out = solveCheck(input);
    const gap = out.gaps.find((line) => /stands edge-on/.test(line));
    assert.ok(gap, out.gaps.join(" | "));
    assert.match(gap!, /^Mending plate stands edge-on to Back's face: .* Turn Mending plate so its thin side runs along z: set along x and orient on-edge$/);
    const fixed = autoFix(input);
    assert.ok(!fixed.failures.some((line) => /edge-on/.test(line)), fixed.failures.join(" | "));
    assert.equal(fixed.plan.parts.find((part) => part.id === "plate")!.orient, "on-edge");
  });

  it("turns every mitered frame piece into the frame's plane, whatever relations placed it", () => {
    const piece = (id: string, name: string, along: "x" | "y", length: number) => ({ id, name, role: "rail", along, orient: "on-edge" as const, stock: { ...pineBoard, length, nominal: "1x2", actual: { thick: 0.75, face: 1.5 }, price: est(3) } });
    const out = solveCheck(plan({
      parts: [piece("bottom", "Bottom rail", "x", 16), piece("top", "Top rail", "x", 16), piece("left", "Left rail", "y", 20), piece("right", "Right rail", "y", 20)],
      relations: [
        { kind: "flush-with", part: "left", host: "bottom", face: "left" }, { kind: "flush-with", part: "left", host: "bottom", face: "bottom" }, { kind: "flush-with", part: "left", host: "bottom", face: "front" },
        { kind: "flush-with", part: "right", host: "bottom", face: "right" }, { kind: "flush-with", part: "right", host: "bottom", face: "bottom" }, { kind: "flush-with", part: "right", host: "bottom", face: "front" },
        { kind: "flush-with", part: "top", host: "left", face: "left" }, { kind: "flush-with", part: "top", host: "left", face: "top" }, { kind: "flush-with", part: "top", host: "bottom", face: "front" },
        ...(["bottom", "top", "left", "right"] as const).flatMap((part) => [{ kind: "mitered" as const, part, end: "start" as const, degrees: 45 }, { kind: "mitered" as const, part, end: "end" as const, degrees: 45 }]),
      ],
      joints: [{ a: "bottom", b: "left", kind: "glue" }, { a: "bottom", b: "right", kind: "glue" }, { a: "top", b: "left", kind: "glue" }, { a: "top", b: "right", kind: "glue" }],
    }));
    for (const pose of out.solved.poses) assert.ok(Math.abs(pose.size.depth - 0.75) < 0.01, pose.id + " " + JSON.stringify(pose.size));
    assert.ok(out.solved.notes?.some((note) => /Left rail: turned to lie in the frame's plane/.test(note)));
    assert.ok(!out.gaps.some((line) => /faces a different way|frame's plane/.test(line)), out.gaps.join(" | "));
  });

  it("does not snap a tilted part flat onto a face", () => {
    const wall = { id: "wall", name: "Wall", role: "wall", along: "x" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 12, nominal: "1x8", actual: { thick: 0.75, face: 7.25 }, price: est(8) } };
    const roof = { id: "roof", name: "Roof", role: "roof", along: "x" as const, orient: "flat" as const, stock: { ...pineBoard, length: 12, nominal: "1x8", actual: { thick: 0.75, face: 7.25 }, price: est(8) } };
    const out = solveCheck(plan({ parts: [wall, roof], relations: [{ kind: "on-top-of", part: "roof", host: "wall" }, { kind: "offset", part: "roof", host: "wall", axis: "y", inches: 0 }].slice(0, 1).concat([]) as BoardPlan["relations"], joints: [{ a: "roof", b: "wall", kind: "screw" }] }));
    const tilted = out.solved.poses.map((pose) => (pose.id === "roof" ? { ...pose, rotations: [{ axis: "x" as const, degrees: 30 }], corners: pose.corners.map((corner) => ({ ...corner, y: corner.y - 0.5 })), bounds: { min: { ...pose.bounds.min, y: pose.bounds.min.y - 0.5 }, max: { ...pose.bounds.max, y: pose.bounds.max.y - 0.5 } } } : pose));
    const gaps = checkBoard(out.solved.plan, tilted, out.compiled);
    assert.ok(!gaps.some((line) => /belongs/.test(line)), gaps.join(" | "));
  });

  it("places a part no relation places beside the part it is joined to, and names a part joined to nothing", () => {
    const leg = (id: string, name: string) => ({ id, name, role: "leg", along: "y" as const, orient: "upright" as const, stock: { ...pineBoard, length: 18, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: est(3) } });
    const brace = { id: "brace", name: "Brace", role: "brace", along: "z" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 10 } };
    const out = solveCheck(plan({ parts: [leg("a", "Left leg"), leg("b", "Right leg"), brace], relations: [{ kind: "offset", part: "b", host: "a", axis: "x", inches: 20 }], joints: [{ a: "brace", b: "b", kind: "screw" }] }));
    const placed = out.solved.poses.find((pose) => pose.id === "brace")!;
    const right = out.solved.poses.find((pose) => pose.id === "b")!;
    assert.equal(placed.position.x, right.position.x);
    const lost = solveBoard(plan({ parts: [leg("a", "Left leg"), brace] }));
    assert.equal(lost.ok, false);
    if (lost.ok) return;
    assert.match(lost.errors[0], /^unsatisfiable: Brace is placed by no relation and joined to no part, so nothing says where it goes/);
  });

  it("breaks a loop of relations with a clash the code can fix, instead of leaving every part unplaced", () => {
    const leg = (id: string, name: string) => ({ id, name, role: "leg", along: "y" as const, orient: "upright" as const, stock: { ...pineBoard, length: 18, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: est(3) } });
    const top = { id: "top", name: "Top", role: "top", along: "x" as const, orient: "flat" as const, stock: { ...pineBoard, length: 24, nominal: "1x12", actual: { thick: 0.75, face: 11.25 }, price: est(12) } };
    const input = plan({
      parts: [top, leg("l", "Left leg"), leg("r", "Right leg")],
      relations: [{ kind: "offset", part: "r", host: "l", axis: "x", inches: 20 }, { kind: "on-top-of", part: "top", host: "l" }, { kind: "on-top-of", part: "top", host: "r" }, { kind: "offset", part: "l", host: "top", axis: "y", inches: -20 }, { kind: "offset", part: "r", host: "l", axis: "y", inches: 0 }],
      joints: [{ a: "top", b: "l", kind: "screw" }, { a: "top", b: "r", kind: "screw" }],
    });
    const raw = solveBoard(input);
    if (!raw.ok) assert.ok(!raw.errors.some((line) => /of its own/.test(line)), raw.errors.join(" | "));
    const fixed = autoFix(input);
    assert.ok(fixed.stage >= 3, fixed.failures.join(" | "));
  });

  it("draws a board at its nominal thickness and says so, but keeps a glued lamination", () => {
    const top = { id: "top", name: "Top", role: "top", along: "x" as const, orient: "flat" as const, stock: { ...pineBoard, length: 20, nominal: "1x16", actual: { thick: 1, face: 15.25 }, price: est(30) } };
    const out = solveCheck(plan({ parts: [top] }));
    assert.equal(out.solved.poses[0].size.height, 0.75);
    assert.ok(out.solved.notes?.some((note) => note === "Top: 1x16 is 0.75 in thick, not the stated 1 in; drawn at 0.75 in"), JSON.stringify(out.solved.notes));
    assert.ok(!out.gaps.some((line) => /in thick and 1x16/.test(line)), out.gaps.join(" | "));
    const two = (id: string, thick: number) => ({ id, name: id, role: "post", along: "y" as const, orient: "upright" as const, stock: { ...pineBoard, length: 30, nominal: "2x4", actual: { thick, face: 3.5 }, price: est(5) } });
    const lam = solveBoard(plan({ parts: [two("post", 3), two("cap", 1.75)], relations: [{ kind: "offset", part: "cap", host: "post", axis: "x", inches: 3 }], joints: [{ a: "post", b: "cap", kind: "glue" }] }));
    assert.equal(lam.ok, true);
    if (!lam.ok) return;
    assert.equal(lam.plan.parts.find((part) => part.id === "post")!.stock.actual.thick, 3);
    assert.equal(lam.plan.parts.find((part) => part.id === "cap")!.stock.actual.thick, 1.5);
  });
});

describe("board plan round 13: shaping cuts, mirrored pairs, judge brief cuts, sloped contact, small-build fast path", () => {
  const est = (usd: number) => ({ source: "estimate" as const, usd });
  const solveCheck = (input: BoardPlan) => {
    const solved = solveBoard(input);
    assert.equal(solved.ok, true, solved.ok ? "" : solved.errors.join(" | "));
    if (!solved.ok) throw new Error("unsolved");
    const compiled = compileBoard(solved.plan, solved.poses);
    return { solved, compiled, gaps: checkBoard(solved.plan, solved.poses, compiled) };
  };
  const rocker = (id: string, name: string, shaped: boolean) => ({ id, name, role: "rocker", along: "z" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 30, nominal: "1x6", actual: { thick: 0.75, face: 5.5 }, price: est(8) }, ...(shaped ? { ops: [{ kind: "shape" as const, profile: "curve" as const, rise: 2 }] } : {}) });
  const rockers = (shaped: boolean) => plan({
    parts: [rocker("l", "Left rocker", shaped), rocker("r", "Right rocker", shaped)],
    relations: [{ kind: "offset", part: "r", host: "l", axis: "x", inches: 14 }],
    joints: [],
    features: [{ phrase: "curved rockers", partIds: ["l", "r"], buyNames: [], stepTitles: [] }],
  });

  it("sends back a claimed curve with no shaping cut, and writes the cut when the part has one", () => {
    const bare = solveCheck(rockers(false));
    assert.ok(bare.gaps.some((line) => /^the plan claims curved rockers and Left rocker, Right rocker have no shaping cut: add an op \{kind: "shape", profile: "curve", rise: inches\}/.test(line)), bare.gaps.join(" | "));
    const shaped = solveCheck(rockers(true));
    assert.ok(!shaped.gaps.some((line) => /shaping cut/.test(line)), shaped.gaps.join(" | "));
    assert.match(shaped.compiled.buy.cutList.find((cut) => cut.name === "Left rocker")!.notes ?? "", /Cut the curve, 2 in deep at its deepest, along the length/);
    const read = normalizeBoardPlan({ ...rockers(false), parts: [{ ...rocker("l", "Left rocker", false), ops: [{ type: "curved" }] }] }) as BoardPlan;
    assert.deepEqual(read.parts[0].ops, [{ type: "curved", kind: "shape", profile: "curve" }]);
    const pegs = solveCheck(plan({ parts: [{ id: "p", name: "Peg", role: "peg", along: "z", stock: { kind: "dowel", species: "oak", nominal: "3/4 dowel", actual: { thick: 0.75, face: 0.75 }, length: 4, price: est(2) } }], features: [{ phrase: "round pegs", partIds: ["p"], buyNames: [], stepTitles: [] }] }));
    assert.ok(!pegs.gaps.some((line) => /shaping cut/.test(line)), pegs.gaps.join(" | "));
  });

  const leg = (id: string, name: string, length = 18) => ({ id, name, role: "leg", along: "y" as const, orient: "upright" as const, stock: { ...pineBoard, length, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: est(3) } });
  const table = (backRight: number, rightLength = 18) => plan({
    parts: [leg("fl", "Front left leg"), leg("fr", "Front right leg", rightLength), leg("bl", "Back left leg"), leg("br", "Back right leg", rightLength)],
    relations: [
      { kind: "offset", part: "fr", host: "fl", axis: "x", inches: 20 }, { kind: "offset", part: "bl", host: "fl", axis: "z", inches: 14 },
      { kind: "offset", part: "br", host: "fl", axis: "x", inches: 20 }, { kind: "offset", part: "br", host: "fl", axis: "z", inches: backRight },
    ],
  });

  it("checks mirrored legs match in spacing and size", () => {
    const mirror = (input: BoardPlan) => checkBoard(...((): [BoardPlan, ReturnType<typeof solveCheck>["solved"]["poses"], ReturnType<typeof compileBoard>] => { const out = solveCheck(input); return [out.solved.plan, out.solved.poses, out.compiled]; })()).filter((line) => /mirror/.test(line));
    assert.deepEqual(mirror(table(14)), []);
    const off = mirror(table(17.5));
    assert.equal(off.length, 1, off.join(" | "));
    assert.match(off[0], /has no mirrored twin across the build's middle: the nearest, .* sits 3\.50 in off the mirror spot/);
    const sized = mirror(table(14, 16));
    assert.equal(sized.length, 1, sized.join(" | "));
    assert.match(sized[0], /are a mirrored pair of legs but differ in size or angle/);
  });

  it("gives the judge the taper, miter and shaping cuts each part has", () => {
    const shaped = solveCheck(rockers(true));
    const brief = boardJudgeBrief(shaped.solved.plan, shaped.solved.poses, shaped.compiled);
    assert.match(brief, /Left rocker .* · cuts: Cut the curve, 2 in deep at its deepest, along the length\. ops: shape curve/);
    const tapered = solveCheck(plan({ parts: [leg("a", "Leg")], relations: [{ kind: "taper", part: "a", from: 1.5, to: 1 }] }));
    assert.match(boardJudgeBrief(tapered.solved.plan, tapered.solved.poses, tapered.compiled), /Leg .* · cuts: Taper from 1\.5 in to 1 in along the length\./);
  });

  it("brings a sloped roof down until its tilted face rests on the wall", () => {
    const wall = { id: "wall", name: "Wall", role: "wall", along: "x" as const, orient: "on-edge" as const, stock: { ...pineBoard, length: 24, nominal: "1x8", actual: { thick: 0.75, face: 7.25 }, price: est(8) } };
    const roof = { id: "roof", name: "Roof", role: "roof", along: "z" as const, orient: "flat" as const, stock: { ...pineBoard, length: 16, nominal: "1x12", actual: { thick: 0.75, face: 11.25 }, price: est(12) } };
    const out = solveCheck(plan({
      parts: [wall, roof],
      relations: [{ kind: "on-top-of", part: "roof", host: "wall" }, { kind: "angled", part: "roof", axis: "x", degrees: 30 }, { kind: "offset", part: "roof", host: "wall", axis: "z", inches: -4 }],
      joints: [{ a: "roof", b: "wall", kind: "screw" }],
    }));
    assert.ok(out.solved.notes?.some((note) => /^Roof: lowered \d+\.\d\d in so its sloped face rests on what holds it up/.test(note)), JSON.stringify(out.solved.notes));
    assert.ok(!out.gaps.some((line) => /do not touch/.test(line)), out.gaps.join(" | "));
  });

  it("gives a small build half the budget for its first plans, then one fresh low-effort plan", async () => {
    assert.equal(isSmallBuild("picture frame with mitered corners"), true);
    assert.equal(isSmallBuild("kids playhouse for a 5 year old"), false);
    const post = { id: "post", name: "Post", role: "post", along: "y" as const, orient: "upright" as const, stock: { ...pineBoard, length: 6, nominal: "2x2", actual: { thick: 1.5, face: 1.5 }, price: est(3) } };
    const good = plan({ parts: [post] });
    const seen: { kind?: string; content: string }[] = [];
    const previous = process.env.YARD_BOARD_PLAN;
    process.env.YARD_BOARD_PLAN = "1";
    try {
      const out = await planBoard("picture frame with mitered corners", {
        budgetMs: 2_000,
        complete: async (messages, call) => {
          seen.push({ kind: call?.kind, content: messages[1].content });
          if (call?.kind === "plan") return new Promise(() => {});
          return { ok: true, text: JSON.stringify(good) };
        },
        judge: async () => ({ real: true, reason: "ok" }),
      });
      assert.equal(out.served, "board", out.reason);
      assert.deepEqual(seen.map((item) => item.kind), ["plan", "repair"]);
      assert.equal(seen[1].content, "picture frame with mitered corners");
    } finally {
      if (previous === undefined) delete process.env.YARD_BOARD_PLAN;
      else process.env.YARD_BOARD_PLAN = previous;
    }
  });
});
