/**
 * Compiler and repair loop for the experimental parts spec. No network.
 * A recorded JSON spec is not a model result.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkCompiled } from "../src/lib/yard/aiSpec/check.ts";
import { compilePartsSpec } from "../src/lib/yard/aiSpec/compile.ts";
import { planWithAi, type Completion } from "../src/lib/yard/aiSpec/plan.ts";
import { normalizeSpec, type PartsSpec } from "../src/lib/yard/aiSpec/schema.ts";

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
});
