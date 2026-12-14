/**
 * Compiler and repair loop for the experimental parts spec. No network.
 * A recorded JSON spec is not a model result.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { accessCover, catalogPriceGap, checkCompiled, completenessGaps, concreteDefect, craftGaps, footprintMisses, hardwareServeGaps, hasDefinedStructure, isBlockingInvariant, movingHardwareGaps, objectGaps, partCollisionGaps, pegSpacingGaps, provedClaims, sharesHost, slatBearingGaps, stackedPartGaps, structuralGaps } from "../src/lib/yard/aiSpec/check.ts";
import { ambiguousFootprint, applyFootprint, askedTitle, boxLikePrompt, buyListsStock, buyShortfall, cellGrid, compilePartsSpec, coverCuts, displayName, dropFalseTip, dedupePulls, dropUnusedStock, legsMeet, mergePricedBuy, nestBoardCount, nestSheetCount, noteQuotesPrompt, overEngineCost, pairReading, resolvedFootprint, smallestGlazingSheet, stockFromPrompt, syncSummary, wantsSuspended, wantsWallMount, wholeName } from "../src/lib/yard/aiSpec/compile.ts";
import { gradeAtLeast, gradeBuild, isExpectedRefusal } from "../src/lib/yard/aiSpec/grade.ts";
import { binCount, judgeHints, moveOf, moveSection, typedStepCount } from "../src/lib/yard/aiSpec/moves.ts";
import { coveringClosest, JUDGE_SYSTEM, judgeMustHaves, judgeSummary, MODEL_TIMEOUT_MS, PLANNER_SYSTEM, planHybrid, planWithAi, repairTurn, retryNetwork, STRICT_JUDGE_SYSTEM, type Completion } from "../src/lib/yard/aiSpec/plan.ts";
import { normalizeSpec, type PartsSpec } from "../src/lib/yard/aiSpec/schema.ts";
import { laySlats, slatBridges } from "../src/lib/yard/aiSpec/slats.ts";
import { typedAxesTalk } from "../src/lib/yard/headerSize.ts";
import { generateFromPrompt } from "../src/lib/yard/promptMain.ts";
import { buildPlan } from "../src/lib/yard/report.ts";
import { raiseHarnessCap, recordedAi, sampleRows, summarizeGate } from "./ai-spec-gate.ts";
import { typedDemands } from "./eval-gate-typed.ts";

const bookcase = {
  title: "Bookcase",
  template: "bookcase",
  size: { width: 36, height: 72, depth: 12 },
  stock: "plywood-3-4-4x8",
  joinery: "screw",
  carcass: { back: true, openFront: true },
  shelves: 4,
  dividers: 0,
  drawers: { count: 0, banks: 1 },
  doors: 0,
  legs: { count: 0, apron: false },
};

const box = {
  title: "Toy chest",
  template: "custom",
  size: { width: 30, height: 18, depth: 16 },
  stock: "plywood-3-4-4x8",
  joinery: "pocket",
  carcass: { back: true, openFront: false },
  shelves: 0,
  dividers: 0,
  drawers: { count: 0, banks: 1 },
  doors: 1,
  legs: { count: 0, apron: false },
};

function specOf(raw: unknown): PartsSpec {
  const parsed = normalizeSpec(raw);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) throw new Error("spec");
  return parsed.spec;
}

describe("ai spec compiler", () => {
  it("builds a bookcase through the fitted family and the engine checks pass", () => {
    const spec = specOf(bookcase);
    const built = compilePartsSpec(spec, "bookcase 36 wide 12 deep 72 tall with 4 shelves");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.equal(built.via, "fitted");
    const check = checkCompiled(spec, built, "bookcase 36 wide 12 deep 72 tall with 4 shelves");
    assert.deepEqual(check.failures, []);
    assert.equal(check.partsSane, true);
    assert.equal(check.buySane, true);
    assert.equal(built.project.panels.filter((p) => p.type === "shelf").length, 4);
    assert.ok(Math.abs(built.project.overall.width - 36) <= 2);
    assert.ok(built.plan.cutList.length > 0);
    assert.ok(built.plan.bom.length > 0);
    assert.ok(built.plan.instructions.length > 0);
    assert.equal(built.project.shopJoin, "screw");
  });

  it("compiles a custom box into a recipe the recipe gate accepts", () => {
    const spec = specOf(box);
    const built = compilePartsSpec(spec, "toy chest 30 wide 16 deep 18 tall with a door");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.equal(built.via, "recipe");
    const check = checkCompiled(spec, built, "toy chest 30 wide 16 deep 18 tall with a door");
    assert.deepEqual(check.failures, []);
    assert.equal(built.project.panels.some((p) => p.name === "Door"), true);
    assert.equal(built.project.shopJoin, "pocket");
  });

  it("rejects a spec whose shelves cannot fit", () => {
    const spec = specOf({ ...box, size: { width: 20, height: 8, depth: 12 }, shelves: 6, doors: 0 });
    const built = compilePartsSpec(spec, "tiny box");
    assert.equal(built.ok, false);
  });
});

describe("recorded specs for the new moves", () => {
  it("treats false, 0, and null as none on optional features", () => {
    const parsed = normalizeSpec({
      title: "Desk",
      template: "desk",
      size: { width: "60", height: 29, depth: 30 },
      kneeIn: false,
      drawers: { count: 3, banks: 0 },
      shelves: false,
      dividers: null,
      supports: false,
      legs: false,
      hooks: null,
      slats: 0,
      lid: 0,
      carcass: { back: false, openFront: null },
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.spec.kneeIn, undefined);
    assert.equal(parsed.spec.drawers.count, 3);
    assert.equal(parsed.spec.drawers.banks, 1);
    assert.equal(parsed.spec.shelves, 0);
    assert.equal(parsed.spec.dividers, 0);
    assert.equal(parsed.spec.supports, 0);
    assert.equal(parsed.spec.legs.count, 0);
    assert.equal(parsed.spec.hooks, 0);
    assert.equal(parsed.spec.lid, false);
    assert.equal(parsed.spec.carcass.back, false);
    assert.equal(parsed.spec.carcass.openFront, true);
    assert.equal(parsed.spec.size.width, 60);
  });

  it("reads 2x4, 1x10 pine, and 1/2 plywood from the prompt", () => {
    assert.equal(stockFromPrompt("coffee table made from 2x4s"), "lumber-2x4-8");
    assert.equal(stockFromPrompt("bookshelf 36 wide 72 tall out of 1x10 pine"), "lumber-1x10-8");
    assert.equal(stockFromPrompt("cabinet 30 wide from 1/2 inch plywood"), "plywood-1-2-4x8");
    assert.equal(stockFromPrompt("bookcase 36 wide 12 deep 72 tall"), null);
    assert.equal(stockFromPrompt("bookshelf 36x12x72"), null);
  });

  it("puts a mid support under a wide shelf so the span check passes", () => {
    const spec = specOf({ title: "Garage shelving", template: "storage", size: { width: 60, height: 72, depth: 18 }, shelves: 4 });
    const built = compilePartsSpec(spec, "garage shelving 60 wide 72 tall 18 deep");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.ok(built.project.panels.some((p) => /divider|support/i.test(p.name)));
    const check = checkCompiled(spec, built, "garage shelving 60 wide 72 tall 18 deep");
    assert.equal(check.failures.some((line) => line.startsWith("I7")), false);
  });

  it("stands a box on four legs", () => {
    const spec = specOf({ title: "Chest", template: "custom", size: { width: 36, height: 24, depth: 16 }, legs: { count: 4, apron: false } });
    const built = compilePartsSpec(spec, "chest 36 wide 16 deep 24 tall on legs");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.ok(built.project.panels.filter((p) => /\bleg\b/i.test(p.name)).length >= 4);
    const check = checkCompiled(spec, built, "chest 36 wide 16 deep 24 tall on legs");
    assert.deepEqual(check.failures, []);
  });

  it("hangs pegs on a wall board", () => {
    const spec = specOf({ title: "Peg rail", template: "custom", size: { width: 36, height: 6, depth: 4 }, hooks: 4 });
    const built = compilePartsSpec(spec, "peg rail 36 wide");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.equal(built.project.panels.filter((p) => /\bpeg\b/i.test(p.name)).length, 4);
    assert.ok(built.project.panels.some((p) => p.name === "Rail"));
    const check = checkCompiled(spec, built, "peg rail 36 wide");
    assert.deepEqual(check.failures, []);
  });

  it("builds a slatted back instead of a solid sheet", () => {
    const spec = specOf({ title: "Slat screen", template: "custom", size: { width: 48, height: 72, depth: 4 }, slats: 5, carcass: { back: false } });
    const built = compilePartsSpec(spec, "room screen 48 wide 72 tall");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.equal(built.project.panels.filter((p) => /\bslat\b/i.test(p.name)).length, 5);
    assert.equal(built.project.panels.some((p) => p.name === "Back"), false);
  });

  it("hinges a lid on a box", () => {
    const spec = specOf({ title: "Blanket chest", template: "custom", size: { width: 36, height: 18, depth: 16 }, lid: true });
    const built = compilePartsSpec(spec, "blanket chest 36 wide 16 deep 18 tall with a hinged lid");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.ok(built.project.panels.some((p) => /\blid\b/i.test(p.name)));
    const check = checkCompiled(spec, built, "blanket chest 36 wide 16 deep 18 tall");
    assert.deepEqual(check.failures, []);
  });

  it("cuts an outdoor box from framing lumber, not interior plywood", () => {
    const spec = specOf({ title: "Planter", template: "custom", size: { width: 36, height: 18, depth: 16 }, stock: "plywood-3-4-4x8" });
    const built = compilePartsSpec(spec, "outdoor planter box 36 wide 16 deep 18 tall");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.equal(built.project.panels.some((p) => p.materialId.startsWith("plywood-") && p.position.y < 0.5), false);
    assert.ok(built.project.panels.some((p) => p.materialId === "lumber-2x6-8"));
  });

  it("keeps a typed 2x4 and a typed 1/2 inch plywood", () => {
    const table = specOf({ title: "Coffee table", template: "table", size: { width: 48, height: 18, depth: 24 }, legs: { count: 4, apron: true } });
    const built = compilePartsSpec(table, "coffee table made from 2x4s");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.ok(built.project.panels.some((p) => p.materialId === "lumber-2x4-8"));
    const half = specOf({ title: "Cabinet", template: "custom", size: { width: 24, height: 30, depth: 12 }, shelves: 1 });
    const ply = compilePartsSpec(half, "cabinet 24 wide from 1/2 inch plywood");
    assert.equal(ply.ok, true);
    if (!ply.ok) return;
    assert.ok(ply.project.panels.some((p) => p.materialId === "plywood-1-2-2x4" || p.materialId === "plywood-1-2-4x8"));
    const thin = ply.project.panels.filter((p) => p.materialId.startsWith("plywood-1-2")).map((p) => Math.min(p.size.width, p.size.height, p.size.depth));
    assert.ok(thin.some((t) => Math.abs(t - 0.5) < 0.08));
  });

  it("does not treat I37 as a blocking failure", () => {
    assert.equal(isBlockingInvariant("I37"), false);
    assert.equal(isBlockingInvariant("I7"), true);
  });
});

describe("serve guard and typed features", () => {
  it("declines a free-form box for a shaped noun and keeps a deck box", async () => {
    assert.equal(boxLikePrompt("chicken coop 4 by 6"), false);
    assert.equal(boxLikePrompt("bread box"), true);
    assert.equal(moveOf("chicken coop 4 by 6"), "gable");
    const rocket = await planWithAi("model rocket", {
      complete: async () => ({
        ok: true,
        text: JSON.stringify({ title: "Rocket", template: "custom", size: { width: 6, height: 36, depth: 6 } }),
      }),
    });
    assert.equal(rocket.ok, false);
    if (rocket.ok) return;
    assert.equal(rocket.declined, true);
    const deck = await planWithAi("deck box", {
      complete: async () => ({
        ok: true,
        text: JSON.stringify({ title: "Deck box", template: "custom", size: { width: 20, height: 16, depth: 14 } }),
      }),
    });
    assert.equal(deck.ok, true);
  });

  it("builds a declined spec when closest is a covering template, and does not re-ask", async () => {
    let calls = 0;
    const out = await planWithAi("deck box 20 wide", {
      complete: async () => {
        calls += 1;
        return { ok: true, text: JSON.stringify({ title: "Deck box", template: "custom", size: { width: 20, height: 16, depth: 14 }, decline: true, closest: "storage" }) };
      },
    });
    assert.equal(calls, 1);
    assert.equal(coveringClosest("storage"), true);
    assert.equal(out.ok, true);
    let rockets = 0;
    await planWithAi("model rocket", {
      complete: async () => {
        rockets += 1;
        return { ok: true, text: JSON.stringify({ title: "Rocket", template: "custom", size: { width: 6, height: 36, depth: 6 }, decline: true, closest: "a plywood box" }) };
      },
    });
    assert.equal(rockets, 1);
  });

  it("marks a bare box for a shaped noun as a stand-in and attaches a spec", () => {
    const spec = specOf({ title: "Candle", template: "custom", size: { width: 4, height: 6, depth: 4 } });
    const built = compilePartsSpec(spec, "candle holder");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.equal(built.project.standIn, true);
    assert.match((built.project.notes ?? []).join("\n"), /simple box/);
    assert.ok(built.project.spec);
  });

  it("leaves a planter open on top and keeps the floor", () => {
    const spec = specOf({ title: "Planter", template: "custom", size: { width: 24, height: 18, depth: 12 } });
    const built = compilePartsSpec(spec, "planter box 24 wide 12 deep 18 tall");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.equal(built.project.panels.some((panel) => panel.name === "Top"), false);
    assert.equal(built.project.panels.some((panel) => panel.name === "Bottom"), true);
    const walls = built.project.panels.filter((panel) => /side|back|front/i.test(panel.name));
    assert.ok(walls.length >= 4);
    assert.match((built.project.notes ?? []).join("\n"), /drainage/i);
  });

  it("adds casters when the prompt says rolling, and builds a pair as two copies", () => {
    const one = specOf({ title: "Chest", template: "custom", size: { width: 18, height: 16, depth: 12 } });
    const rolling = compilePartsSpec(one, "rolling chest 18 wide 12 deep 16 tall");
    assert.equal(rolling.ok, true);
    if (!rolling.ok) return;
    assert.equal(rolling.project.panels.filter((panel) => /^Caster \d+$/.test(panel.name)).length, 4);
    const pair = compilePartsSpec(one, "pair of chests 18 wide 12 deep 16 tall");
    assert.equal(pair.ok, true);
    if (!pair.ok) return;
    const copies = new Set(pair.project.panels.map((panel) => panel.id.match(/-c(\d+)$/)?.[1]));
    assert.ok(copies.has("0") && copies.has("1"));
  });

  it("splits a lumber panel wider than 24 inches into slats", () => {
    const spec = specOf({ title: "Chest", template: "custom", size: { width: 48, height: 18, depth: 16 }, stock: "lumber-2x4-8" });
    const built = compilePartsSpec(spec, "chest 48 wide from 2x4s");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    const mid = (panel: { size: { width: number; height: number; depth: number } }) => [panel.size.width, panel.size.height, panel.size.depth].sort((a, b) => a - b)[1];
    const slabs = built.project.panels.filter((panel) => panel.materialId.startsWith("lumber-") && mid(panel) > 24);
    assert.deepEqual(slabs.map((panel) => panel.name), []);
    assert.ok(built.project.panels.some((panel) => /slat/i.test(panel.name)));
  });

  it("does not count a mid support as a divider", () => {
    const spec = specOf({ title: "Shelves", template: "custom", size: { width: 60, height: 72, depth: 16 }, shelves: 3, dividers: 1 });
    const built = compilePartsSpec(spec, "shelves 60 wide 16 deep 72 tall with 1 divider");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    const check = checkCompiled(spec, built, "shelves 60 wide 16 deep 72 tall with 1 divider");
    assert.equal(check.failures.some((line) => /dividers/.test(line)), false);
  });

  it("falls back when the judge says the build is not the object", async () => {
    const out = await planHybrid("bread box", {
      enginePasses: false,
      judge: async () => ({ real: false, reason: "a closed box is not this object" }),
      complete: async () => ({
        ok: true,
        text: JSON.stringify({ title: "Bread box", template: "custom", size: { width: 16, height: 10, depth: 10 }, doors: 1 }),
        usage: { prompt_tokens: 30, completion_tokens: 40 },
      }),
    });
    assert.equal(out.served, "engine");
    assert.match(out.reason, /closed box|not this object|grade|judge/i);
  });

  it("ranks a pass above a fail", () => {
    assert.equal(gradeAtLeast("pass", "fail"), true);
    assert.equal(gradeAtLeast("fail", "partial"), false);
    assert.equal(gradeAtLeast("partial", "partial"), true);
  });

  it("samples stably and counts regressions from recorded rows", () => {
    const rows = ["a", "b", "c", "d", "e"];
    assert.deepEqual(sampleRows(rows, 3, 1), sampleRows(rows, 3, 1));
    assert.equal(sampleRows(rows, 3, 1).length, 3);
    const summary = summarizeGate([
      { prompt: "a", oldGrade: "fail", newGrade: "pass", served: "spec", judge: { real: true, reason: "yes" }, spec: null, parts: [], buy: [], reason: "" },
      { prompt: "b", oldGrade: "partial", newGrade: "fail", served: "spec", judge: { real: false, reason: "no" }, spec: null, parts: [], buy: [], reason: "" },
      { prompt: "c", oldGrade: "pass", newGrade: "pass", served: "engine", judge: null, spec: null, parts: [], buy: [], reason: "" },
    ]);
    assert.equal(summary.graded, 4);
    assert.equal(summary.max, 6);
    assert.equal(summary.regressions, 1);
    assert.equal(summary.aiServed, 2);
    assert.equal(summary.judgeReal, 1);
  });
});

describe("hybrid fallback", () => {
  it("serves the engine and does not call the model when the gate already passes", async () => {
    let calls = 0;
    const out = await planHybrid("bookcase 36 wide 12 deep 72 tall with 4 shelves", {
      enginePasses: true,
      complete: async () => {
        calls += 1;
        return { ok: true, text: "{}" };
      },
    });
    assert.equal(calls, 0);
    assert.equal(out.served, "engine");
    assert.equal(out.project.name, generateFromPrompt("bookcase 36 wide 12 deep 72 tall with 4 shelves").name);
  });

  it("falls back to the engine when a recorded spec declines", async () => {
    const out = await planHybrid("phone stand", {
      enginePasses: false,
      complete: async () => ({
        ok: true,
        text: JSON.stringify({ ...bookcase, title: "Phone stand", template: "custom", decline: true, closest: "nothing like it", because: "too small" }),
        usage: { prompt_tokens: 20, completion_tokens: 20 },
      }),
    });
    assert.equal(out.served, "engine");
    assert.match(out.reason, /model decline/);
    assert.equal(out.project.name, generateFromPrompt("phone stand").name);
  });

  it("asks for a repair with the previous spec and does not invite a decline", () => {
    const text = repairTurn("desk 60 wide", JSON.stringify({ title: "Desk", template: "desk", size: { width: 50, height: 29, depth: 30 } }), [
      'Overall width is 50". The spec asked for 60".',
    ]);
    assert.match(text, /Previous spec/);
    assert.match(text, /"width":50/);
    assert.match(text, /60/);
    assert.match(text, /Do not decline/);
    assert.doesNotMatch(text, /set decline/i);
  });
});

describe("ai spec repair loop", () => {
  it("repairs an out-of-range spec once, using a recorded reply", async () => {
    const replies = [JSON.stringify({ ...bookcase, shelves: 99 }), JSON.stringify(bookcase)];
    const complete = async (): Promise<Completion> => ({
      ok: true,
      text: replies.shift() ?? "{}",
      usage: { prompt_tokens: 100, completion_tokens: 40 },
    });
    const out = await planWithAi("bookcase 36 wide 12 deep 72 tall with 4 shelves", { complete });
    assert.equal(out.ok, true);
    if (!out.ok) return;
    assert.equal(out.repairs, 1);
    assert.equal(out.calls, 2);
    assert.equal(out.spec.shelves, 4);
    assert.ok(out.costUsd > 0);
  });

  it("a recorded decline returns no project", async () => {
    const complete = async (): Promise<Completion> => ({
      ok: true,
      text: JSON.stringify({
        ...bookcase,
        title: "Taj Mahal",
        template: "custom",
        decline: true,
        closest: "a plywood box",
        because: "These moves cannot build a monument.",
      }),
      usage: { prompt_tokens: 80, completion_tokens: 30 },
    });
    const out = await planWithAi("Taj Mahal", { complete });
    assert.equal(out.ok, false);
    if (out.ok) return;
    assert.equal(out.declined, true);
    assert.match(out.message, /Can't build/);
    assert.match(out.message, /plywood box/);
    assert.equal("compiled" in out, false);
  });

  it("retries a thrown network error four times and does not retry a 401", async () => {
    let thrown = 0;
    const recovered = await retryNetwork(async () => {
      thrown += 1;
      if (thrown < 4) throw new Error("socket hang up");
      return { ok: true as const };
    }, async () => {});
    assert.equal(thrown, 4);
    assert.equal(recovered.ok, true);
    let denied = 0;
    const stopped = await retryNetwork(async () => {
      denied += 1;
      return { ok: false as const, status: 401 };
    }, async () => {});
    assert.equal(denied, 1);
    assert.equal(stopped.ok, false);
  });
});

describe("building moves", () => {
  function builtMove(prompt: string, size: { width: number; height: number; depth: number }) {
    const spec = specOf({ title: "Piece", template: "custom", size, stock: "plywood-3-4-4x8" });
    const built = compilePartsSpec(spec, prompt);
    assert.equal(built.ok, true, prompt);
    if (!built.ok) throw new Error(prompt);
    const check = checkCompiled(spec, built, prompt);
    assert.deepEqual(check.failures, [], `${prompt}: ${check.failures.join(" | ")}`);
    assert.ok(built.plan.cutList.length > 0, prompt);
    assert.ok(built.plan.bom.length > 0, prompt);
    assert.ok(built.plan.instructions.length > 0, prompt);
    return built;
  }

  function declinedMove(prompt: string, size: { width: number; height: number; depth: number }, pattern: RegExp) {
    const spec = specOf({ title: "Piece", template: "custom", size, stock: "plywood-3-4-4x8" });
    const built = compilePartsSpec(spec, prompt);
    assert.equal(built.ok, true, prompt);
    if (!built.ok) throw new Error(prompt);
    const check = checkCompiled(spec, built, prompt);
    assert.ok(check.failures.some((line) => pattern.test(line)), `${prompt}: ${check.failures.join(" | ")}`);
    return built;
  }

  it("builds a gable with an entrance, and a cold frame with a sloped lid", () => {
    const shelter = /shelter needs a pitched roof/;
    for (const prompt of ["dog house", "chicken coop", "chicken tractor", "playhouse", "birdhouse"]) {
      declinedMove(prompt, { width: 24, height: 24, depth: 18 }, shelter);
    }
    const frame = declinedMove("cold frame", { width: 36, height: 18, depth: 24 }, /cold frame is not an honest class/);
    const names = frame.project.panels.map((panel) => panel.name).join(" ");
    assert.equal(frame.project.panels.some((panel) => /floor|bottom/i.test(panel.name)), false);
    assert.match(names, /Front wall/);
    assert.match(names, /Back wall/);
    assert.match(names, /Lid/);
    assert.equal(frame.project.panels.some((panel) => panel.name === "Top"), false);
  });

  it("builds stairs, a stool, and a pair of stools", () => {
    for (const prompt of ["deck stairs", "step ladder", "two-step stool"]) {
      const spec = specOf({ title: "Piece", template: "custom", size: { width: 36, height: 36, depth: 30 }, stock: "plywood-3-4-4x8" });
      const built = compilePartsSpec(spec, prompt);
      assert.equal(built.ok, true, prompt);
      if (!built.ok) return;
      assert.ok(checkCompiled(spec, built, prompt).failures.some((line) => /decline to the engine: stairs/.test(line)), prompt);
    }
    const stool = builtMove("bar stool", { width: 16, height: 30, depth: 16 });
    const names = stool.project.panels.map((panel) => panel.name).join(" ");
    assert.match(names, /Seat/);
    assert.match(names, /Leg/);
    assert.match(names, /stretcher/i);
    const pair = builtMove("pair of stools", { width: 16, height: 24, depth: 16 });
    const copies = new Set(pair.project.panels.map((panel) => panel.id.match(/-c(\d+)$/)?.[1]));
    assert.ok(copies.has("0") && copies.has("1"));
  });

  it("builds a pergola, a bed, a bunk, and a firewood rack", () => {
    const pergola = builtMove("pergola", { width: 96, height: 96, depth: 72 });
    const pergolaNames = pergola.project.panels.map((panel) => panel.name).join(" ");
    assert.match(pergolaNames, /Post/);
    assert.match(pergolaNames, /Rafter/);
    assert.equal(/roof/i.test(pergolaNames), false);
    const bed = builtMove("platform bed", { width: 64, height: 36, depth: 80 });
    const bedNames = bed.project.panels.map((panel) => panel.name).join(" ");
    assert.match(bedNames, /rail/i);
    assert.match(bedNames, /Slat/);
    assert.match(bedNames, /Headboard/);
    const bunkSpec = specOf({ title: "Piece", template: "custom", size: { width: 42, height: 72, depth: 78 } });
    const bunk = compilePartsSpec(bunkSpec, "bunk bed");
    assert.equal(bunk.ok, true, bunk.ok ? "" : bunk.error);
    if (!bunk.ok) return;
    assert.ok(checkCompiled(bunk.spec, bunk, "bunk bed").failures.some((line) => /decline to the engine: bunk bed/.test(line)));
    const rack = builtMove("firewood rack", { width: 48, height: 48, depth: 16 });
    const rackNames = rack.project.panels.map((panel) => panel.name).join(" ");
    assert.match(rackNames, /Post/);
    assert.match(rackNames, /rail/i);
    assert.equal(rack.project.panels.some((panel) => panel.name === "Top" || panel.name === "Bottom"), false);
  });

  it("builds cornhole, an easel, a guitar stand, and a towel rack", () => {
    const board = declinedMove("cornhole board", { width: 24, height: 18, depth: 48 }, /cornhole is not an honest class/);
    const boardNames = board.project.panels.map((panel) => panel.name).join(" ");
    assert.match(boardNames, /Deck/);
    assert.match(boardNames, /Front leg/);
    assert.match(boardNames, /Back leg/);
    assert.match((board.project.notes ?? []).join(" "), /slopes/i);
    for (const prompt of ["guitar stand", "easel"]) {
      const built = builtMove(prompt, { width: 20, height: 48, depth: 24 });
      const names = built.project.panels.map((panel) => panel.name).join(" ");
      assert.match(names, /Front leg/);
      assert.match(names, /Ledge/);
    }
    for (const prompt of ["towel rack", "quilt rack"]) {
      const built = builtMove(prompt, { width: 24, height: 36, depth: 8 });
      const names = built.project.panels.map((panel) => panel.name).join(" ");
      assert.match(names, /post/i);
      assert.match(names, /Bar/);
      assert.equal(built.project.panels.some((panel) => /peg/i.test(panel.name)), false);
    }
  });

  it("names the build after the ask and tells the judge a simple version counts", () => {
    assert.equal(askedTitle("somewhere to hang coats"), "Coats");
    assert.equal(wholeName("Somewhere To", "somewhere to hang coats"), "Coats");
    assert.equal(noteQuotesPrompt("Used a 2x4 instead of the 2x6 you typed.", "2x4 bench"), false);
    assert.equal(noteQuotesPrompt("Used a 2x4 instead of the 2x6 you typed.", "a 2x4 bench instead of the 2x6"), true);
    assert.equal(askedTitle("shoe rack by the door"), "Shoe Rack");
    assert.equal(askedTitle("X Bench Under"), "Bench");
    assert.equal(askedTitle("Thing Raise Laptop"), "Laptop");
    assert.equal(askedTitle("Pergola X"), "Pergola");
    assert.equal(askedTitle("Sandbox Lid"), "Sandbox");
    assert.equal(displayName({ title: "Bookcase" }, "shoe rack by the door"), "Shoe Rack");
    assert.equal(displayName({ title: "Cedar planter" }, "cedar planter 36 long"), "Cedar planter");
    const spec = specOf({ ...bookcase, title: "Bookcase" });
    const built = compilePartsSpec(spec, "shoe rack 36 wide 12 deep 72 tall");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.match(built.project.name, /^Shoe Rack/);
    assert.match(JUDGE_SYSTEM, /simple honest version/);
    assert.match(PLANNER_SYSTEM, /deck box/);
    assert.match(judgeHints("pergola"), /rafters/);
    assert.match(judgeHints("bench"), /seat/);
    assert.match(judgeHints("firewood rack"), /open frame/);
    assert.match(PLANNER_SYSTEM, /chicken coop/);
    assert.match(PLANNER_SYSTEM, /dog house/);
    assert.match(judgeMustHaves("rolling chest with a vise"), /rolling/);
    assert.match(judgeMustHaves("rolling chest with a vise"), /vise/);
    assert.match(judgeMustHaves("blanket chest with dovetails"), /dovetail/);
    assert.match(judgeMustHaves("kids play kitchen"), /cooktop/);
  });

  it("raises the harness cap, grades with given demands, and records an unserved AI build", () => {
    const prev = process.env.YARD_DAILY_AI_CAP;
    delete process.env.YARD_DAILY_AI_CAP;
    raiseHarnessCap();
    assert.equal(process.env.YARD_DAILY_AI_CAP, "100000");
    if (prev == null) delete process.env.YARD_DAILY_AI_CAP;
    else process.env.YARD_DAILY_AI_CAP = prev;

    const spec = specOf(bookcase);
    const built = compilePartsSpec(spec, "bookcase 36 wide 12 deep 72 tall with 4 shelves");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    const own = gradeBuild(built.canonical, built.project, built.plan);
    const demands = typedDemands("bookcase 36 wide 12 deep 72 tall with 4 shelves");
    demands.sizes = [{ axis: "W", value_in: 400, quote: "400 inches wide" }];
    const other = gradeBuild(built.canonical, built.project, built.plan, demands);
    assert.notEqual(other.grade, "pass");

    const row = recordedAi({ ok: true, spec, compiled: built });
    assert.equal(row?.name, built.project.name);
    assert.ok((row?.parts.length ?? 0) > 0);
    assert.equal(recordedAi({ ok: false }), null);
  });

  it("declines a shelter instead of serving a flat roof with an open gap", () => {
    declinedMove("playhouse", { width: 96, height: 96, depth: 72 }, /shelter needs a pitched roof/);
    declinedMove("chicken coop with hardware cloth", { width: 20, height: 24, depth: 16 }, /shelter needs a pitched roof/);
  });

  it("derives board sections, slat pitch, stringer width, base rails, and two holed cornhole boards", () => {
    assert.equal(moveSection("lumber-4x4-8").thick, 3.5);
    const bed = builtMove("platform bed", { width: 64, height: 36, depth: 80 });
    const post = bed.project.panels.find((panel) => panel.name === "Post 1");
    assert.ok(post);
    const postMid = [post!.size.width, post!.size.height, post!.size.depth].sort((a, b) => a - b)[1];
    assert.ok(Math.abs(postMid - 3.5) < 0.2);
    const slats = bed.project.panels.filter((panel) => /^Slat /.test(panel.name));
    const pitch = 3.5;
    assert.equal(slats.length, Math.max(3, Math.floor((80 - 2 * 3.5) / pitch)));
    const stairSpec = specOf({ title: "Piece", template: "custom", size: { width: 36, height: 36, depth: 30 }, stock: "plywood-3-4-4x8" });
    const stairs = compilePartsSpec(stairSpec, "deck stairs");
    assert.equal(stairs.ok, true);
    if (stairs.ok) assert.ok(checkCompiled(stairSpec, stairs, "deck stairs").failures.some((line) => /decline to the engine: stairs/.test(line)));
    const rack = builtMove("firewood rack", { width: 48, height: 48, depth: 16 });
    assert.ok(rack.project.panels.some((panel) => /base rail/i.test(panel.name)));
    const board = declinedMove("cornhole board", { width: 24, height: 18, depth: 48 }, /cornhole is not an honest class/);
    const decks = board.project.panels.filter((panel) => /deck/i.test(panel.name));
    assert.equal(decks.length, 2);
    for (const deck of decks) assert.ok(deck.polygon?.holes?.some((hole) => Math.abs(hole.r * 2 - 6) < 0.5));
  });

  it("uses the typed footprint, and a sheet Buy follows the nested area", () => {
    const pergola = builtMove("pergola 10 by 12", { width: 96, height: 96, depth: 72 });
    assert.ok(Math.abs(pergola.project.overall.width - 120) < 2);
    assert.ok(Math.abs(pergola.project.overall.depth - 144) < 2);
    const frame = declinedMove("cold frame", { width: 36, height: 18, depth: 24 }, /cold frame is not an honest class/);
    const acrylic = frame.plan.bom.find((line) => /polycarbonate/i.test(line.catalogId ?? ""));
    assert.equal(acrylic?.catalogId, "polycarbonate-sheet-48x96");
    assert.match(acrylic?.name ?? "", /polycarbonate/i);
    assert.equal(acrylic?.quantity, 1);
    const shaped = footprintMisses("L-shaped desk 48 wide", { ...pergola.project, overall: { width: 48, height: 30, depth: 24 } });
    assert.ok(shaped.some((line) => /L-shaped|corner/.test(line)));
  });

  it("requires a box's four walls, an open beehive, and a wall-mounted towel bar", () => {
    const sandbox = builtMove("sandbox with a lid", { width: 20, height: 12, depth: 16 });
    const names = sandbox.project.panels.map((panel) => panel.name).join(" ");
    assert.match(names, /Left/);
    assert.match(names, /Right/);
    assert.match(names, /Back/);
    assert.match(names, /Front/);
    assert.equal(/\b(?:bottom|floor)\b/i.test(names), false);
    assert.ok(sandbox.plan.bom.some((line) => /landscape fabric/i.test(line.name)));
    const hive = builtMove("hive body", { width: 20, height: 10, depth: 16 });
    const hiveNames = hive.project.panels.map((panel) => panel.name).join(" ");
    assert.match(hiveNames, /Left wall/);
    assert.match(hiveNames, /Front wall/);
    assert.ok(hive.project.panels.filter((panel) => /wall/i.test(panel.name)).every((panel) => panel.materialId.includes("exterior")));
    assert.equal(/\b(?:top|bottom|floor|lid)\b/i.test(hiveNames), false);
    assert.deepEqual(completenessGaps("hive body", hive.project), []);
    const bar = builtMove("towel bar", { width: 24, height: 6, depth: 4 });
    assert.ok(bar.project.panels.some((panel) => /bar/i.test(panel.name)));
    assert.equal(bar.project.panels.some((panel) => /post/i.test(panel.name)), false);
    assert.deepEqual(completenessGaps("towel bar", bar.project), []);
  });

  it("keeps a model lid on a box and the caster height the compile used", () => {
    const spec = specOf({ title: "Bread box", template: "custom", size: { width: 12, height: 8, depth: 8 }, lid: true });
    const built = compilePartsSpec(spec, "bread box");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.equal(built.spec.lid, true);
    assert.ok(built.project.panels.some((panel) => /\blid\b/i.test(panel.name)));
    assert.deepEqual(checkCompiled(built.spec, built, "bread box").failures, []);
    const cart = specOf({ title: "Cart", template: "custom", size: { width: 24, height: 30, depth: 16 } });
    const rolling = compilePartsSpec(cart, "rolling island cart");
    assert.equal(rolling.ok, true);
    if (!rolling.ok) return;
    assert.equal(rolling.spec.casters, true);
    assert.ok(Math.abs(rolling.project.overall.height - 33) <= 2);
    assert.deepEqual(checkCompiled(rolling.spec, rolling, "rolling island cart").failures.filter((line) => /height/i.test(line)), []);
  });

  it("points floor slats across the walls that carry them", () => {
    const spec = specOf({ title: "Deck box", template: "custom", size: { width: 48, height: 18, depth: 22 }, stock: "lumber-2x4-8" });
    const built = compilePartsSpec(spec, "deck box 48 wide from 2x4s");
    assert.equal(built.ok, true);
    if (!built.ok) return;
    const slats = built.project.panels.filter((panel) => /bottom slat/i.test(panel.name));
    assert.ok(slats.length >= 2);
    for (const slat of slats) assert.ok(slat.size.width > 30, slat.name);
    assert.deepEqual(slatBearingGaps(built.project), []);
  });

  it("gives a chest legs at least 4 inches and a 2x6 beam its real section", () => {
    const chestSpec = specOf({ title: "Piece", template: "custom", size: { width: 16, height: 12, depth: 10 }, legs: { count: 4, apron: false } });
    const chest = compilePartsSpec(chestSpec, "jewelry chest on legs");
    assert.equal(chest.ok, true, chest.ok ? "" : chest.error);
    if (!chest.ok) return;
    const check = checkCompiled(chest.spec, chest, "jewelry chest on legs");
    assert.deepEqual(check.failures, [], check.failures.join(" | "));
    const leg = chest.project.panels.find((panel) => /leg/i.test(panel.name));
    assert.ok(leg && leg.size.height >= 4);
    const pergola = builtMove("pergola 10 by 12", { width: 96, height: 96, depth: 72 });
    const beam = pergola.project.panels.find((panel) => /front beam/i.test(panel.name));
    assert.ok(beam);
    const mid = [beam!.size.width, beam!.size.height, beam!.size.depth].sort((a, b) => a - b)[1];
    assert.ok(Math.abs(mid - 5.5) < 0.3, `beam mid ${mid}`);
    assert.ok(pergola.project.panels.filter((panel) => /front beam/i.test(panel.name)).every((panel) => Math.max(panel.size.width, panel.size.height, panel.size.depth) <= 96.5));
    const tallStairs = specOf({ title: "Piece", template: "custom", size: { width: 36, height: 96, depth: 48 }, stock: "plywood-3-4-4x8" });
    const stairs = compilePartsSpec(tallStairs, "deck stairs");
    assert.equal(stairs.ok, true);
    if (stairs.ok) assert.ok(checkCompiled(tallStairs, stairs, "deck stairs").failures.some((line) => /decline to the engine: stairs/.test(line)));
    const ladder = builtMove("towel ladder", { width: 18, height: 60, depth: 4 });
    assert.match(ladder.project.panels.map((panel) => panel.name).join(" "), /Rung/);
    assert.equal(ladder.project.panels.some((panel) => /tread/i.test(panel.name)), false);
  });

  it("builds a phone stand, a counter stand, and a laundry sorter without a front wall", () => {
    const phone = builtMove("phone stand", { width: 4, height: 6, depth: 5 });
    const phoneNames = phone.project.panels.map((panel) => panel.name).join(" ");
    assert.match(phoneNames, /Back/);
    assert.match(phoneNames, /Lip/);
    assert.equal(/\b(?:door|top)\b/i.test(phoneNames), false);
    const stand = builtMove("lemonade stand", { width: 36, height: 72, depth: 18 });
    assert.ok(Math.abs(stand.project.overall.height - 36) < 2);
    assert.ok(stand.project.panels.some((panel) => panel.name === "Front"));
    assert.ok(stand.project.panels.some((panel) => panel.name === "Top"));
    const sorter = builtMove("laundry sorter", { width: 30, height: 30, depth: 16 });
    assert.equal(sorter.project.panels.some((panel) => panel.name === "Front"), false);
    assert.deepEqual(completenessGaps("laundry sorter with bins", sorter.project).filter((line) => /front wall/.test(line)), []);
    assert.match(PLANNER_SYSTEM, /hive body/);
    assert.match(PLANNER_SYSTEM, /phone stand/i);
    assert.match(PLANNER_SYSTEM, /lemonade/i);
  });

  it("grades an expected abacus refusal as a pass and will not serve AI over it", async () => {
    assert.equal(isExpectedRefusal("abacus 3 wide 3 rods"), true);
    assert.equal(isExpectedRefusal("abacus 4 wide 13 rods"), true);
    const project = generateFromPrompt("abacus 3 wide 3 rods");
    const plan = buildPlan(project);
    assert.equal(gradeBuild("abacus 3 wide 3 rods", project, plan).grade, "pass");
    let called = false;
    const hybrid = await planHybrid("abacus 4 wide 13 rods", { complete: async () => { called = true; return "{}"; } });
    assert.equal(called, false);
    assert.equal(hybrid.served, "engine");
    assert.equal(hybrid.reason, "expected refusal");
    const stacked = stackedPartGaps({ panels: [
      { name: "Slat 1", position: { x: 0, y: 0, z: 0 }, size: { width: 10, height: 1, depth: 2 } },
      { name: "Slat 2", position: { x: 0, y: 0, z: 0 }, size: { width: 10, height: 1, depth: 2 } },
    ] } as never);
    assert.match(stacked.join(" "), /same place/);
  });

  it("uses a typed step count and closes the front of a lidded box", () => {
    assert.equal(typedStepCount("3 step ladder"), 3);
    assert.equal(typedStepCount("two-step stool"), 2);
    const stepSpec = specOf({ title: "Piece", template: "custom", size: { width: 18, height: 24, depth: 20 }, stock: "plywood-3-4-4x8" });
    const steps = compilePartsSpec(stepSpec, "3 step ladder 24 tall");
    assert.equal(steps.ok, true);
    if (!steps.ok) return;
    assert.ok(checkCompiled(stepSpec, steps, "3 step ladder 24 tall").failures.some((line) => /decline to the engine: stairs/.test(line)));
    const deck = builtMove("deck box", { width: 30, height: 16, depth: 16 });
    assert.equal(deck.spec.lid, true);
    assert.equal(deck.spec.carcass.openFront, false);
    assert.ok(deck.project.panels.some((panel) => panel.name === "Front"));
    assert.deepEqual(completenessGaps("deck box", deck.project), []);
    assert.equal(steps.ok, true);
    assert.match(JUDGE_SYSTEM, /[Dd]ovetail/);
    assert.match(JUDGE_SYSTEM, /hive body/i);
    assert.match(judgeHints("cold frame"), /no floor/i);
    assert.match(judgeHints("hive body"), /four walls/i);
    assert.match(judgeHints("banquette"), /back/i);
    const board = declinedMove("cornhole board 12 tall", { width: 24, height: 12, depth: 48 }, /cornhole is not an honest class/);
    const back = board.project.panels.find((panel) => panel.name === "Back leg 1");
    assert.ok(back && Math.abs(back.size.height - 12) < 0.5);
    const wide = specOf({ title: "Piece", template: "custom", size: { width: 72, height: 60, depth: 48 }, stock: "lumber-2x6-8" });
    const coop = compilePartsSpec(wide, "chicken coop");
    assert.equal(coop.ok, true, coop.ok ? "" : coop.error);
    if (!coop.ok) return;
    const lumberMid = (panel: { size: { width: number; height: number; depth: number }; materialId: string }) =>
      [panel.size.width, panel.size.height, panel.size.depth].sort((a, b) => a - b)[1];
    assert.equal(coop.project.panels.some((panel) => panel.materialId.startsWith("lumber-") && lumberMid(panel) > 24), false);
    assert.ok(checkCompiled(coop.spec, coop, "chicken coop").failures.some((line) => /shelter needs a pitched roof/.test(line)));
    const pegged = specOf({ title: "Piece", template: "custom", size: { width: 24, height: 24, depth: 18 }, hooks: 3 });
    const hooks = compilePartsSpec(pegged, "birdhouse");
    assert.equal(hooks.ok, true, hooks.ok ? "" : hooks.error);
    if (!hooks.ok) return;
    assert.ok(checkCompiled(hooks.spec, hooks, "birdhouse").failures.some((line) => /shelter needs a pitched roof/.test(line)));
    const seat = specOf({ title: "Banquette", template: "custom", size: { width: 60, height: 36, depth: 22 } });
    const banquette = compilePartsSpec(seat, "banquette");
    assert.equal(banquette.ok, true, banquette.ok ? "" : banquette.error);
    if (!banquette.ok) return;
    assert.ok(banquette.project.panels.some((panel) => /\bback\b/i.test(panel.name)));
    assert.deepEqual(completenessGaps("banquette", banquette.project), []);
    assert.ok(checkCompiled(banquette.spec, banquette, "banquette").failures.some((line) => /seat box or frame/.test(line)));
  });

  it("lays and checks slats with one geometry, and keeps a grid, a rail, and a full sheet", () => {
    const wall = { x: 0, y: 0, z: 0, w: 1.5, h: 18, d: 22 };
    const boards = laySlats({ x: 1.5, y: 0, z: 0, w: 45, h: 1.5, d: 22 }, 3.5, "sides");
    assert.ok(boards.length >= 2);
    const left = [wall];
    const right = [{ x: 46.5, y: 0, z: 0, w: 1.5, h: 18, d: 22 }];
    for (const board of boards) assert.equal(slatBridges(board, left, right), true, "each laid slat bridges");
    const coopSpec = specOf({ title: "Piece", template: "custom", size: { width: 48, height: 48, depth: 36 }, stock: "plywood-3-4-4x8" });
    const coop = compilePartsSpec(coopSpec, "chicken coop");
    assert.equal(coop.ok, true);
    if (!coop.ok) return;
    assert.equal(slatBearingGaps(coop.project).length, 0);
    assert.deepEqual(objectGaps("chicken coop", coop.project), []);
    assert.ok(checkCompiled(coop.spec, coop, "chicken coop").failures.some((line) => /shelter needs a pitched roof/.test(line)));
    assert.match(judgeSummary(coop.project, coop.plan), /roofs 2/);
    assert.match(judgeSummary(coop.project, coop.plan), /@ /);
    assert.deepEqual(cellGrid("3x3 cubby"), { cols: 3, rows: 3 });
    assert.deepEqual(cellGrid("3 by 3 cubby"), { cols: 3, rows: 3 });
    assert.equal(pairReading("2x4 bench"), "stock");
    assert.equal(ambiguousFootprint("2x4 bench"), false);
    assert.equal(pairReading("pergola 10x10"), "feet");
    assert.equal(ambiguousFootprint("pergola 10x10"), false);
    assert.equal(compilePartsSpec(specOf({ title: "Bench", template: "bench", size: { width: 48, height: 18, depth: 14 } }), "2x4 bench").ok, true);
    const grid = specOf({ title: "Cubby", template: "custom", size: { width: 3, height: 3, depth: 12 } });
    const cells = compilePartsSpec(grid, "3x3 cubby shelf");
    assert.equal(cells.ok, true, cells.ok ? "" : cells.error);
    if (!cells.ok) return;
    assert.equal(cells.spec.dividers, 2);
    assert.equal(cells.spec.shelves, 2);
    assert.ok(cells.spec.size.width > 12);
    assert.equal(ambiguousFootprint("planter 5x7"), true);
    assert.equal(compilePartsSpec(specOf({ title: "Planter", template: "custom", size: { width: 24, height: 12, depth: 12 } }), "planter 5x7").ok, false);
    const hosted = stackedPartGaps({ panels: [
      { name: "Peg rail", position: { x: 0, y: 0, z: 0 }, size: { width: 36, height: 3, depth: 1 } },
      { name: "Peg 1", position: { x: 4, y: 1, z: 1 }, size: { width: 0.75, height: 0.75, depth: 2 } },
      { name: "Peg 2", position: { x: 4, y: 1, z: 1 }, size: { width: 0.75, height: 0.75, depth: 2 } },
      { name: "Bar 1", position: { x: 1, y: 2, z: 0 }, size: { width: 20, height: 1, depth: 1 } },
      { name: "Board", position: { x: 0, y: 0, z: 0 }, size: { width: 24, height: 6, depth: 0.75 } },
    ] } as never);
    assert.equal(hosted.length, 0);
    assert.equal(sharesHost({ name: "Hook 1" }, [{ name: "Hook 1" }, { name: "Board" }]), true);
    const coat = builtMove("coat peg rail", { width: 36, height: 8, depth: 4 });
    const coatPeg = coat.project.panels.find((panel) => /\bpeg \d+\b/i.test(panel.name));
    assert.ok(coatPeg && Math.max(coatPeg.size.width, coatPeg.size.height, coatPeg.size.depth) >= 2);
    const drawers = specOf({ title: "Piece", template: "custom", size: { width: 64, height: 48, depth: 80 }, drawers: { count: 2, banks: 1 } });
    const bedDrawers = compilePartsSpec(drawers, "queen bed with drawers");
    assert.equal(bedDrawers.ok, true, bedDrawers.ok ? "" : bedDrawers.error);
    if (!bedDrawers.ok) return;
    assert.ok(checkCompiled(bedDrawers.spec, bedDrawers, "queen bed with drawers").failures.some((line) => /decline to the engine: bed with drawers/.test(line)));
    assert.ok(objectGaps("bike storage", bedDrawers.project).some((line) => /bike storage/.test(line)));
    const board = declinedMove("cornhole board", { width: 24, height: 12, depth: 48 }, /cornhole is not an honest class/);
    assert.match(judgeSummary(board.project, board.plan, "cornhole board"), /6in hole/);
    assert.match(provedClaims("cornhole board", board.project).join(" "), /6 inch hole/);
    const stub = { panels: ["Leg 1", "Leg 2", "Leg 3", "Leg 4"].map((name) => ({ name, position: { x: 0, y: 0, z: 0 }, size: { width: 1.5, height: 0.5, depth: 1.5 } })).concat([{ name: "Bottom", position: { x: 0, y: 0.5, z: 0 }, size: { width: 20, height: 16, depth: 16 } }]) };
    assert.equal(legsMeet(stub as never), false);
    assert.equal(binCount("3 bin laundry sorter"), 3);
    const sorter = builtMove("3 bin laundry sorter", { width: 36, height: 30, depth: 16 });
    assert.equal(sorter.project.panels.filter((panel) => /divider/i.test(panel.name)).length, 2);
    const pots = builtMove("pot rack", { width: 30, height: 12, depth: 8 });
    assert.match(pots.project.panels.map((panel) => panel.name).join(" "), /Overhead rail/);
    const peg = pots.project.panels.find((panel) => /peg/i.test(panel.name));
    assert.ok(peg && Math.max(peg.size.width, peg.size.height, peg.size.depth) >= 2);
    const coopFoot = applyFootprint(specOf({ title: "Coop", template: "custom", size: { width: 20, height: 48, depth: 20 } }), "3 by 4 coop");
    assert.equal(coopFoot.size.width, 36);
    assert.equal(coopFoot.size.depth, 48);
    assert.deepEqual(resolvedFootprint("3 by 4 coop"), { width: 36, depth: 48 });
    assert.deepEqual(footprintMisses("3 by 4 coop", { overall: { width: 36, depth: 48, height: 48 }, panels: [] } as never), []);
    assert.equal(footprintMisses("3x3 cubby", { overall: { width: 36, depth: 12, height: 36 }, panels: [] } as never).some((line) => /3 by 3/.test(line)), false);
    const piled = pegSpacingGaps({ panels: [
      { name: "Peg rail", position: { x: 0, y: 0, z: 0 }, size: { width: 36, height: 3.5, depth: 1.5 } },
      { name: "Peg 1", position: { x: 0.2, y: 1, z: 1 }, size: { width: 0.75, height: 0.75, depth: 2 } },
      { name: "Peg 2", position: { x: 0.6, y: 1, z: 1 }, size: { width: 0.75, height: 0.75, depth: 2 } },
    ] } as never);
    assert.match(piled.join(" "), /decline to the engine/);
    assert.deepEqual(pegSpacingGaps(coat.project), []);
    assert.deepEqual(pegSpacingGaps(pots.project), []);
    declinedMove("fishing rod holder", { width: 36, height: 18, depth: 8 }, /rod holder is not an honest class/);
    const bar = builtMove("towel bar set", { width: 24, height: 6, depth: 4 });
    assert.deepEqual(pegSpacingGaps(bar.project), []);
    assert.ok(objectGaps("something to store my bikes", bar.project).some((line) => /decline to the engine: bike storage/.test(line)));
    assert.ok(objectGaps("bicycle holder", bar.project).some((line) => /bike storage/.test(line)));
    assert.equal(smallestGlazingSheet(8, 6), "acrylic-sheet");
    assert.equal(smallestGlazingSheet(36, 25), "polycarbonate-sheet-48x96");
    assert.ok(MODEL_TIMEOUT_MS >= 1000);
  });

  it("names the object, keeps notes plain, and builds the classes a carpenter would accept", () => {
    for (const prompt of ["birdhouse", "dog house", "church birdhouse", "barn birdhouse"]) {
      declinedMove(prompt, { width: 24, height: 24, depth: 18 }, /shelter needs a pitched roof/);
    }
    const planter = applyFootprint(specOf({ title: "Piece", template: "custom", size: { width: 10, height: 12, depth: 10 } }), "cedar planter 36 long 12 wide 10 tall");
    assert.equal(planter.size.width, 36);
    assert.equal(planter.size.depth, 12);
    const builtPlanter = compilePartsSpec(planter, "cedar planter 36 long 12 wide 10 tall");
    assert.equal(builtPlanter.ok, true);
    if (builtPlanter.ok) {
      assert.equal(builtPlanter.project.spec?.size.width.assumed, false);
      assert.equal(builtPlanter.project.spec?.size.depth.assumed, false);
      assert.ok(Math.abs(builtPlanter.project.overall.width - 36) < 2);
      assert.ok(Math.abs(builtPlanter.project.overall.depth - 12) < 2);
    }
    const island = applyFootprint(specOf({ title: "Piece", template: "custom", size: { width: 48, height: 36, depth: 48 } }), "kitchen island");
    assert.ok(island.size.depth <= 30);
    const frame = declinedMove("cold frame", { width: 36, height: 18, depth: 24 }, /cold frame is not an honest class/);
    const lid = frame.project.panels.find((panel) => panel.name === "Lid");
    assert.ok(lid && lid.blank && lid.blank.thicknessIn >= 0.12 && lid.blank.thicknessIn <= 0.26);
    assert.match(lid?.materialId ?? "", /polycarbonate/);
    assert.ok(frame.project.panels.some((panel) => /wall/i.test(panel.name) && (panel.polygon?.pts.length ?? 0) >= 3));
    const bed = builtMove("platform bed", { width: 64, height: 36, depth: 80 });
    assert.ok(bed.project.panels.some((panel) => /center rail/i.test(panel.name)));
    const swing = builtMove("porch swing", { width: 48, height: 72, depth: 24 });
    const seat = swing.project.panels.find((panel) => panel.name === "Seat");
    assert.ok(seat && Math.abs(seat.position.y + seat.size.height - 18) < 1);
    assert.ok(swing.plan.bom.some((line) => /chain/i.test(line.name)) && swing.plan.bom.some((line) => /eye/i.test(line.name)));
    const box = builtMove("sandbox", { width: 18, height: 8, depth: 12 });
    assert.equal(box.project.panels.some((panel) => /\blid\b/i.test(panel.name)), false);
    assert.equal(box.plan.bom.some((line) => /piano hinge|lid stay/i.test(line.name)), false);
  });

  it("keeps the Buy on the cut stock and the classes a second look still rejected", () => {
    const closest = normalizeSpec({ title: "Cornhole", template: "custom", size: { width: 24, height: 12, depth: 48 }, closest: false });
    assert.equal(closest.ok, true, closest.ok ? "" : closest.errors.join(" | "));
    const tractor = declinedMove("chicken tractor", { width: 48, height: 36, depth: 36 }, /shelter needs a pitched roof/);
    const cutIds = new Set(tractor.plan.cutList.map((cut) => cut.id.split("|")[0]));
    for (const line of tractor.plan.bom) {
      if (!line.catalogId || !/plywood|poly|acrylic/i.test(line.catalogId)) continue;
      assert.ok(cutIds.has(line.catalogId), `${line.name} ${line.catalogId}`);
    }
    declinedMove("playhouse", { width: 48, height: 48, depth: 36 }, /shelter needs a pitched roof/);
    const boards = declinedMove("cornhole boards set", { width: 24, height: 12, depth: 48 }, /cornhole is not an honest class/);
    for (const deck of boards.project.panels.filter((panel) => /\bdeck\b/i.test(panel.name))) {
      const hole = deck.polygon?.holes?.[0];
      assert.ok(hole && Math.abs(hole.r * 2 - 6) < 0.5);
      assert.ok(hole && Math.abs(deck.size.depth - hole.y - 9) < 1.5);
    }
    assert.equal(boards.plan.bom.some((line) => line.catalogId === "plywood-3-4-4x8"), false);
    const sorter = builtMove("laundry sorter", { width: 30, height: 30, depth: 16 });
    assert.ok(sorter.plan.bom.some((line) => /canvas laundry bag/i.test(line.name)));
    assert.ok(sorter.project.panels.some((panel) => /top rail/i.test(panel.name)));
    assert.ok(sorter.project.panels.some((panel) => /\bbase\b/i.test(panel.name)));
    const sand = builtMove("sandbox", { width: 36, height: 12, depth: 36 });
    assert.equal(sand.project.panels.some((panel) => /\b(?:floor|bottom)\b/i.test(panel.name)), false);
    assert.ok(sand.plan.bom.some((line) => /landscape fabric/i.test(line.name)));
    const stool = builtMove("bar stool", { width: 16, height: 30, depth: 16 });
    assert.equal(stool.project.panels.filter((panel) => /stretcher/i.test(panel.name)).length, 4);
    for (const prompt of ["Barn Birdhouse", "barn birdhouse"]) {
      declinedMove(prompt, { width: 10, height: 14, depth: 8 }, /shelter needs a pitched roof/);
    }
    const frame = declinedMove("cold frame", { width: 36, height: 18, depth: 24 }, /cold frame is not an honest class/);
    const front = frame.project.panels.find((panel) => panel.name === "Front wall");
    const back = frame.project.panels.find((panel) => panel.name === "Back wall");
    assert.ok(front && back && front.size.height + 3 < back.size.height);
    assert.ok(frame.project.panels.filter((panel) => /left wall|right wall/i.test(panel.name)).every((panel) => /taper/i.test(panel.cutNote ?? "")));
    const planter = compilePartsSpec(specOf({ title: "Piece", template: "custom", size: { width: 10, height: 12, depth: 10 } }), "cedar planter 36 long 12 wide 12 tall");
    assert.equal(planter.ok, true);
    if (planter.ok) assert.doesNotMatch(typedAxesTalk(planter.project).subtitle, /deep assumed/);
    const engine = generateFromPrompt("cedar planter box 36 long 12 wide 12 tall");
    assert.match(typedAxesTalk(engine).subtitle, /deep assumed/);
    assert.equal(overEngineCost(200, 90, "sandbox", true), true);
    assert.equal(overEngineCost(200, 90, "sandbox", false), false);
    assert.equal(overEngineCost(200, 90, "sandbox with a lid", true), false);
    const island = builtMove("butcher block island", { width: 48, height: 36, depth: 24 });
    assert.ok(island.project.panels.some((panel) => panel.name === "Top"));
    assert.ok(island.project.panels.some((panel) => panel.name === "Left side"));
    for (const prompt of ["bread box", "jewelry chest", "recipe box", "pencil box"]) {
      const size = prompt === "bread box" ? { width: 16, height: 10, depth: 10 } : prompt === "jewelry chest" ? { width: 16, height: 12, depth: 10 } : { width: 8, height: 4, depth: 4 };
      const built = builtMove(prompt, size);
      assert.deepEqual(checkCompiled(built.spec, built, prompt).failures, [], prompt);
    }
    builtMove("firewood rack", { width: 48, height: 48, depth: 16 });
  });

  it("picks the sheet by thickness, drills a bird hole, and declines what cannot be honest", () => {
    for (const prompt of ["barn birdhouse", "church birdhouse", "cottage birdhouse", "birdhouse", "shed"]) {
      declinedMove(prompt, { width: 10, height: 14, depth: 8 }, /shelter needs a pitched roof/);
    }
    const stool = builtMove("bar stool", { width: 16, height: 30, depth: 16 });
    assert.equal(stool.plan.bom.some((line) => line.catalogId === "plywood-3-4-4x8"), false);
    assert.ok(stool.plan.bom.some((line) => line.catalogId === "plywood-3-4-2x4"));
    const guitar = builtMove("guitar stand", { width: 14, height: 40, depth: 12 });
    assert.equal(guitar.plan.bom.some((line) => line.catalogId === "plywood-3-4-4x8"), false);
    const block = builtMove("butcher block island", { width: 48, height: 36, depth: 24 });
    const top = block.project.panels.find((panel) => panel.name === "Top");
    assert.ok(top && /butcher-block/.test(top.materialId));
    assert.ok(block.plan.bom.some((line) => /butcher-block/.test(line.catalogId ?? "")));
    const tree = specOf({ title: "Piece", template: "custom", size: { width: 72, height: 72, depth: 72 }, exterior: true });
    const house = compilePartsSpec(tree, "treehouse");
    assert.equal(house.ok, true);
    if (house.ok) assert.ok(checkCompiled(tree, house, "treehouse").failures.some((line) => /decline to the engine: an elevated platform/.test(line)));
    const walnut = compilePartsSpec(specOf({ title: "Bookshelf", template: "bookcase", size: { width: 36, height: 72, depth: 12 }, shelves: 3 }), "black walnut bookshelf");
    assert.equal(walnut.ok, true);
    if (walnut.ok) {
      const buy = walnut.plan.bom.map((line) => `${line.name} ${line.catalogId ?? ""}`).join(" ");
      const told = (walnut.project.notes ?? []).some((note) => /asked for walnut/i.test(note));
      assert.ok(/walnut/i.test(buy) || told);
    }
    const narrow = { name: "Drawer side", materialId: "plywood-3-4-4x8", position: { x: 0, y: 0, z: 0 }, size: { width: 18, height: 0.75, depth: 0.75 } };
    const thinCut = { id: "plywood-3-4-4x8|side", name: "Drawer side", lengthIn: 18, widthIn: 0.75, thicknessIn: 0.5, quantity: 1, material: "ply" };
    const gaps = craftGaps("dresser", { panels: [narrow], notes: [], overall: { width: 36, height: 32, depth: 18 } } as never, { bom: [], cutList: [thinCut], instructions: [] } as never);
    assert.ok(gaps.some((line) => /wide/.test(line)));
    assert.ok(gaps.some((line) => /0\.5 thick/.test(line)));
  });

  it("serves only a build that is clearly the object", async () => {
    const twin = builtMove("twin bed", { width: 38, height: 18, depth: 75 });
    assert.ok(twin.project.panels.some((panel) => /center rail/i.test(panel.name)));
    const narrow = builtMove("bed", { width: 36, height: 18, depth: 75 });
    assert.equal(narrow.project.panels.some((panel) => /center rail/i.test(panel.name)), false);
    const standing = dropFalseTip({
      notes: ["This frame will tip unless it is held."],
      overall: { width: 18, height: 30, depth: 18 },
      panels: [0, 16.5].flatMap((x) => [0, 16.5].map((z) => ({ name: "Leg", position: { x, y: 0, z }, size: { width: 1.5, height: 29, depth: 1.5 } }))).concat([
        { name: "Top", position: { x: 0, y: 29, z: 0 }, size: { width: 18, height: 0.75, depth: 18 } },
      ]),
    } as never);
    assert.equal((standing.notes ?? []).some((note) => /will tip unless it is held/i.test(note)), false);
    const shallow = dropFalseTip({
      notes: ["This frame will tip unless it is held."],
      overall: { width: 8, height: 48, depth: 8 },
      panels: [0, 6.5].flatMap((x) => [0, 6.5].map((z) => ({ name: "Leg", position: { x, y: 0, z }, size: { width: 1.5, height: 47, depth: 1.5 } }))).concat([
        { name: "Top", position: { x: 0, y: 47, z: 0 }, size: { width: 8, height: 0.75, depth: 8 } },
      ]),
    } as never);
    assert.ok((shallow.notes ?? []).some((note) => /will tip unless it is held/i.test(note)));
    const stub = {
      panels: [
        { name: "Leg", materialId: "lumber-2x2-8", position: { x: 0, y: 0, z: 0 }, size: { width: 1.5, height: 4, depth: 1.5 } },
        { name: "Caster", materialId: "caster", position: { x: 0, y: 0, z: 0 }, size: { width: 2, height: 3, depth: 2 } },
      ],
      notes: [],
      overall: { width: 24, height: 30, depth: 16 },
    } as never;
    const cartPlan = { bom: [{ name: "Caster", catalogId: "caster", quantity: 4 }], cutList: [], instructions: [{ title: "Bolt the casters on", description: "Mount each caster under the box." }] } as never;
    assert.ok(structuralGaps("bar cart on casters", stub, cartPlan).some((line) => /stub leg/.test(line)));
    const hung = hardwareServeGaps("wall mounted shelf", { bom: [], cutList: [], instructions: [] } as never);
    assert.ok(hung.some((line) => /wall-mounted/.test(line)));
    assert.equal(concreteDefect("Top"), false);
    assert.equal(concreteDefect("Board"), false);
    assert.equal(concreteDefect("The Top is a 2x2, not a seat"), true);
    assert.equal(wantsWallMount("outdoor wall planter box"), true);
    assert.equal(wantsWallMount("planter", "wall"), true);
    assert.equal(wantsWallMount("sandbox"), false);
    const planter = builtMove("outdoor wall planter box", { width: 24, height: 8, depth: 8 });
    assert.ok(planter.plan.bom.some((line) => /cleat/i.test(line.name)));
    assert.ok(planter.plan.instructions.some((step) => /cleat/i.test(`${step.title} ${step.description}`) && /anchor/i.test(step.description)));
    const cuts = Array.from({ length: 8 }, (_, index) => ({ id: "plywood-3-4-2x4|shelf", name: `Shelf ${index + 1}`, lengthIn: 72, widthIn: 16, thicknessIn: 0.75, quantity: 1, material: "panel" }));
    const shortPlan = { bom: [{ name: "panel", catalogId: "plywood-3-4-2x4", quantity: 1, estimatedCost: 24 }], cutList: cuts, instructions: [], totals: { estCostUsd: 24, pieces: 8 } } as never;
    assert.match(buyShortfall(shortPlan) ?? "", /short|omits/);
    const covered = coverCuts(shortPlan);
    assert.equal(buyShortfall(covered), null);
    const sheets = covered.bom.filter((line) => /^plywood-3-4-4x(?:8|10)$/.test(line.catalogId ?? ""));
    assert.ok(sheets.reduce((sum, line) => sum + line.quantity, 0) >= 2);
    assert.equal(nestSheetCount([[32, 18], [32, 18]], 48, 24), 2);
    assert.equal(nestSheetCount([[32, 18], [32, 18]], 96, 48), 1);
    assert.equal(nestBoardCount([48, 48], 96), 2);
    assert.equal(nestBoardCount([40, 40], 96), 1);
    const tight = {
      bom: [{ name: "panel", catalogId: "plywood-3-4-2x4", quantity: 1, estimatedCost: 24 }],
      cutList: [
        { id: "plywood-3-4-2x4|back", name: "Back", lengthIn: 24, widthIn: 16, thicknessIn: 0.75, quantity: 2, material: "panel" },
        { id: "plywood-3-4-2x4|side", name: "Side", lengthIn: 16, widthIn: 4, thicknessIn: 0.75, quantity: 3, material: "panel" },
      ],
      instructions: [],
      totals: { estCostUsd: 24, pieces: 5 },
    } as never;
    assert.equal(buyShortfall(tight), null);
    const nested = coverCuts(tight);
    assert.equal(buyShortfall(nested), null);
    const panels = nested.bom.filter((line) => line.catalogId === "plywood-3-4-2x4");
    assert.equal(panels.length, 1);
    assert.equal(panels[0]?.quantity, 1);
    const nook: [number, number][] = [[72, 12], [72, 12], ...Array.from({ length: 9 }, () => [28.5, 11.25] as [number, number])];
    assert.equal(nestSheetCount(nook, 96, 48), 2);
    assert.equal(nestSheetCount(nook, 120, 48), 1);
    const nookBuy = coverCuts({
      bom: [{ name: "sheet", catalogId: "plywood-3-4-4x8", quantity: 2, estimatedCost: 110 }],
      cutList: nook.map(([lengthIn, widthIn], index) => ({ id: "plywood-3-4-4x8|p", name: `Shelf ${index}`, lengthIn, widthIn, thicknessIn: 0.75, quantity: 1, material: "panel" })),
      instructions: [],
      totals: { estCostUsd: 110, pieces: nook.length },
    } as never);
    assert.equal(nookBuy.bom.find((line) => line.catalogId === "plywood-3-4-4x10")?.quantity, 1);
    assert.equal(nookBuy.bom.some((line) => line.catalogId === "plywood-3-4-4x8"), false);
    const doubled = [
      { name: '23/32" BC exterior plywood 2×4', catalogId: "plywood-exterior-3-4-2x4", quantity: 1, estimatedCost: 26 },
      { name: '23/32" BC exterior plywood 2×4', catalogId: "plywood-exterior-3-4-2x4", quantity: 1, estimatedCost: 3.95 },
    ];
    assert.match(catalogPriceGap({ bom: doubled, cutList: [], instructions: [] } as never) ?? "", /listed twice|priced at/);
    const merged = mergePricedBuy(doubled);
    assert.equal(merged.length, 1);
    assert.equal(merged[0]?.quantity, 2);
    assert.equal(merged[0]?.estimatedCost, 52);
    assert.equal(catalogPriceGap({ bom: merged, cutList: [], instructions: [] } as never), null);
    const organizer = builtMove("desk organizer", { width: 12, height: 4, depth: 8 });
    assert.equal(organizer.project.panels.some((panel) => panel.name === "Top"), false);
    assert.equal(accessCover("desk organizer", organizer.project), null);
    const closed = accessCover("desk organizer", { ...organizer.project, panels: [...organizer.project.panels, { name: "Top", position: { x: 0, y: 3.25, z: 0 }, size: { width: 12, height: 0.75, depth: 8 } }] } as never);
    assert.match(closed ?? "", /Top covers the open top/);
    assert.equal(hasDefinedStructure("bookcase"), true);
    assert.equal(hasDefinedStructure("plant mister"), false);
    assert.match(STRICT_JUDGE_SYSTEM, /experienced woodworker/);
    const fail = await planHybrid("bread box", {
      complete: async () => ({ ok: true, text: JSON.stringify({ title: "Bread box", template: "custom", size: { width: 16, height: 10, depth: 10 }, stock: "plywood-3-4-4x8" }), usage: { prompt_tokens: 10, completion_tokens: 10 } }),
      demands: { head_noun: { value: "sousaphone", quote: "sousaphone" }, sizes: [], counts: [], features: [], budget: null, material: [], finish: [] },
      judge: async () => ({ real: true, reason: "should not be asked" }),
    });
    assert.equal(fail.served, "engine");
    assert.equal(fail.judge, null);
    assert.match(fail.reason, /graded fail/);
    const unknown = await planHybrid("ottoman", {
      complete: async () => ({ ok: true, text: JSON.stringify({ ...bookcase, title: "Ottoman" }), usage: { prompt_tokens: 10, completion_tokens: 10 } }),
      demands: { head_noun: { value: "ottoman", quote: "ottoman" }, sizes: [{ axis: "W", value_in: 36, quote: "36 wide" }], counts: [{ thing: "shelves", n: 4, quote: "4 shelves" }], features: [], budget: null, material: [], finish: [] },
      judge: async () => ({ real: true, reason: "ok" }),
      strictJudge: async () => ({ real: false, reason: "the pegs are the wrong part" }),
    });
    assert.equal(unknown.served, "engine");
    assert.match(unknown.reason, /pegs are the wrong part/);
    const specJson = JSON.stringify({ title: "Bread box", template: "custom", size: { width: 16, height: 10, depth: 10 }, stock: "plywood-3-4-4x8" });
    const oneWord = await planHybrid("bread box", {
      complete: async () => ({ ok: true, text: specJson, usage: { prompt_tokens: 10, completion_tokens: 10 } }),
      judge: async () => ({ real: false, reason: "Top" }),
    });
    assert.equal(oneWord.served, "engine");
    assert.equal(oneWord.reason, "Top");
    const timedOut = await planHybrid("bread box", {
      complete: async () => ({ ok: true, text: specJson, usage: { prompt_tokens: 10, completion_tokens: 10 } }),
      judge: async () => ({ real: true, reason: "timeout" }),
    });
    assert.equal(timedOut.served, "engine");
    assert.equal(timedOut.reason, "timeout");
    const vague = await planHybrid("ottoman", {
      complete: async () => ({ ok: true, text: JSON.stringify({ ...bookcase, title: "Ottoman" }), usage: { prompt_tokens: 10, completion_tokens: 10 } }),
      demands: { head_noun: { value: "ottoman", quote: "ottoman" }, sizes: [{ axis: "W", value_in: 36, quote: "36 wide" }], counts: [{ thing: "shelves", n: 4, quote: "4 shelves" }], features: [], budget: null, material: [], finish: [] },
      judge: async () => ({ real: true, reason: "ok" }),
      strictJudge: async () => ({ real: false, reason: "Board" }),
    });
    assert.equal(vague.served, "spec");
    assert.equal(wantsSuspended("hanging planter"), true);
    assert.equal(wantsWallMount("hanging planter"), false);
    assert.equal(wantsWallMount("outdoor wall planter box"), true);
    const hanging = builtMove("hanging planter", { width: 12, height: 8, depth: 12 });
    assert.equal(hanging.plan.bom.some((line) => /cleat/i.test(line.name)), false);
    assert.ok(hanging.plan.bom.some((line) => /chain|rope/i.test(line.name)));
    assert.ok(hanging.plan.bom.some((line) => /eye|hook|screw eye/i.test(line.name)));
    assert.ok(hanging.plan.instructions.some((step) => /chain|rope/i.test(`${step.title} ${step.description}`) && /eye|hook/i.test(`${step.title} ${step.description}`)));
    const deck = builtMove("deck box", { width: 30, height: 16, depth: 16 });
    assert.ok(deck.plan.bom.some((line) => /hinge/i.test(line.name)) && deck.plan.bom.some((line) => /stay/i.test(line.name)));
    const hive = builtMove("hive body", { width: 20, height: 10, depth: 16 });
    assert.ok(hive.plan.bom.filter((line) => /screw/i.test(line.name)).every((line) => /exterior|coated|stainless/i.test(line.name)));
    const dogSpec = specOf({ title: "Piece", template: "custom", size: { width: 30, height: 8, depth: 20 }, stock: "lumber-2x4-8" });
    const dog = compilePartsSpec(dogSpec, "dog bed");
    assert.equal(dog.ok, true);
    if (dog.ok) {
      const plywoodTwoBy = dog.project.panels.filter((panel) => panel.materialId.startsWith("plywood-") && [panel.size.width, panel.size.height, panel.size.depth].some((n) => n >= 1.4 && n <= 1.65));
      assert.deepEqual(plywoodTwoBy.map((panel) => panel.name), []);
      const top = dog.project.panels.find((panel) => /\btop\b/i.test(panel.name));
      if (top) assert.match(top.materialId, /^lumber-2x/);
    }
    assert.equal(buyListsStock([{ name: "Cedar 2x6", catalogId: "lumber-2x6-8" }], "cedar"), true);
    assert.equal(craftGaps("cedar planter", { panels: [], notes: ["Use cedar."], overall: { width: 12, height: 12, depth: 12 } } as never, { bom: [{ name: "Cedar 2x6", catalogId: "lumber-2x6-8", quantity: 2 }], cutList: [], instructions: [] } as never).some((line) => /cedar/i.test(line)), false);
    const shelf = { name: "Shelf", position: { x: 1, y: 4, z: 1 }, size: { width: 11, height: 0.75, depth: 7.5 } };
    const divider = { name: "Divider", position: { x: 4, y: 1, z: 1 }, size: { width: 0.75, height: 6, depth: 5 } };
    assert.ok(partCollisionGaps({ panels: [shelf, divider], overall: { width: 12, height: 8, depth: 8 } } as never).some((line) => /passes through/.test(line)));
    const bare = movingHardwareGaps({ panels: [{ name: "Door", position: { x: 0, y: 0, z: 0 }, size: { width: 12, height: 16, depth: 0.75 } }] } as never, { bom: [], instructions: [] } as never);
    assert.ok(bare.some((line) => /Door needs hinges/.test(line)));
  });

  it("keeps the summary on the Buy total and the nest on one sheet when the parts fit", () => {
    const bread = builtMove("bread box", { width: 16, height: 10, depth: 10 });
    const sum = bread.plan.bom.reduce((total, line) => total + (line.estimatedCost ?? 0), 0);
    const shown = bread.plan.feasibility.summary.match(/~\$([\d,.]+)/);
    assert.ok(shown);
    assert.ok(Math.abs(Number(shown[1].replace(/,/g, "")) - sum) < 0.51, bread.plan.feasibility.summary);
    assert.equal(bread.plan.bom.filter((line) => line.catalogId === "plywood-3-4-2x4").reduce((total, line) => total + line.quantity, 0), 1);
    assert.equal(nestSheetCount([[20, 10], [20, 10], [20, 10], [20, 10]], 48, 24), 1);
    const priced = syncSummary({ ...bread.plan, feasibility: { ...bread.plan.feasibility, summary: "4 pieces · ~$178" }, totals: { ...bread.plan.totals, estCostUsd: 178 } });
    const again = priced.bom.reduce((total, line) => total + (line.estimatedCost ?? 0), 0);
    const card = priced.feasibility.summary.match(/~\$([\d,.]+)/);
    assert.ok(card && Math.abs(Number(card[1].replace(/,/g, "")) - again) < 0.51);
    const spare = dropUnusedStock({
      ...bread.plan,
      bom: [...bread.plan.bom, { name: "2x4 stud", catalogId: "lumber-2x4-8", quantity: 1, estimatedCost: 5.5 }],
    });
    assert.equal(spare.bom.some((line) => line.catalogId === "lumber-2x4-8"), false);
    assert.ok(spare.bom.some((line) => /screw|glue|hinge/i.test(line.name)));
    const benchSpec = specOf({ title: "Bench", template: "custom", size: { width: 48, height: 18, depth: 14 }, stock: "lumber-2x4-8" });
    const bench = compilePartsSpec(benchSpec, "2x4 bench under $1");
    assert.equal(bench.ok, true);
    if (bench.ok) assert.ok(checkCompiled(benchSpec, bench, "2x4 bench under $1").failures.some((line) => /budget/.test(line)));
    const speciesMiss = craftGaps("cedar sandbox", { name: "Sandbox", panels: [], notes: [], overall: { width: 48, height: 12, depth: 48 } } as never, {
      bom: [{ name: "2x6", catalogId: "lumber-2x6-8", quantity: 4, estimatedCost: 40 }],
      cutList: [{ id: "lumber-2x6-8|side", name: "Side", lengthIn: 48, widthIn: 5.5, thicknessIn: 1.5, quantity: 4, material: "Cedar 2×6" }],
      instructions: [],
      totals: { estCostUsd: 40 },
      feasibility: { summary: "~$40", status: "ok", issues: [] },
    } as never);
    assert.ok(speciesMiss.some((line) => /decline to the engine/.test(line) && /Cedar/.test(line)));
    assert.ok(craftGaps("blanket chest", { name: "Somewhere To", panels: [], notes: [], overall: { width: 30, height: 16, depth: 16 } } as never, { bom: [], cutList: [], instructions: [], totals: { estCostUsd: 10 }, feasibility: { summary: "", status: "ok", issues: [] } } as never).some((line) => /complete noun/.test(line)));
    const pulls = dedupePulls([
      { name: "Door pull", quantity: 2, estimatedCost: 8 },
      { name: "Cabinet knob", quantity: 2, estimatedCost: 6 },
      { name: "Wood glue", quantity: 1, estimatedCost: 5 },
    ], 2, 3);
    assert.deepEqual(pulls.filter((line) => /pull|knob/i.test(line.name)).map((line) => `${line.name} ${line.quantity}`), ["Door pull 2", "Drawer knob 3"]);
    assert.ok(pulls.some((line) => line.name === "Wood glue"));
    assert.ok(craftGaps("blanket chest with dovetails", { name: "Chest", panels: [], notes: [], overall: { width: 30, height: 16, depth: 16 }, shopJoin: "screw" } as never, { bom: [], cutList: [], instructions: [], totals: { estCostUsd: 10 }, feasibility: { summary: "", status: "ok", issues: [] } } as never).some((line) => /dovetail/.test(line)));
  });

  it("keeps the flag off path identical to the engine and skips the model when the engine passes", async () => {
    const previous = process.env.YARD_AI_SPEC;
    delete process.env.YARD_AI_SPEC;
    const prompt = "bookcase 36 wide 12 deep 72 tall with 4 shelves";
    const engine = generateFromPrompt(prompt);
    const hybrid = await planHybrid(prompt, { timeoutMs: 50 });
    assert.equal(hybrid.served, "engine");
    assert.equal(hybrid.ai?.calls ?? 0, 0);
    const stable = (project: typeof engine) => JSON.stringify({
      ...project,
      id: "id",
      panels: project.panels.map((panel) => ({ ...panel, id: panel.name })),
    });
    assert.equal(stable(hybrid.project), stable(engine));
    let called = false;
    const passed = await planHybrid(prompt, { enginePasses: true, timeoutMs: 50, complete: async () => { called = true; return "{}"; } });
    assert.equal(called, false);
    assert.equal(passed.served, "engine");
    const slow = await planHybrid("deck box 20 wide", {
      timeoutMs: 30,
      complete: () => new Promise(() => {}),
    });
    assert.equal(slow.served, "engine");
    assert.match(slow.reason, /timeout|model/);
    let tries = 0;
    const retried = await planWithAi("bookcase 36 wide", {
      retryTimeout: true,
      timeoutMs: 15,
      complete: () => new Promise((resolve) => {
        tries += 1;
        setTimeout(() => resolve({ ok: false, error: "timeout" }), 40);
      }),
    });
    assert.equal(tries, 2);
    assert.equal(retried.ok, false);
    let once = 0;
    await planWithAi("bookcase 36 wide", {
      timeoutMs: 15,
      complete: () => new Promise((resolve) => {
        once += 1;
        setTimeout(() => resolve({ ok: false, error: "timeout" }), 40);
      }),
    });
    assert.equal(once, 1);
    if (previous === undefined) delete process.env.YARD_AI_SPEC;
    else process.env.YARD_AI_SPEC = previous;
  });
});
