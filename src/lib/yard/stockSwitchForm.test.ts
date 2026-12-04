/**
 * A material switch keeps the form's parts and recuts them in the new stock.
 * Span supports are chosen for the stock the form was built in. A sheet under 1/2"
 * still takes the existing thin-sheet path (it cannot carry a pin shelf).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { panelJoints } from "./modelJoints.ts";
import { spanFindings } from "./spanCheck.ts";
import CATALOG from "../ideas/catalog.json";

const names = (q: string, stock?: string) => generateFromPrompt(q, stock).panels.map((p) => p.name);

describe("a stock switch keeps the form's parts", () => {
  it("oak bookcase switched to plywood keeps the divider and the part count", () => {
    const oak = generateFromPrompt("oak bookcase 30 wide");
    const ply = generateFromPrompt("oak bookcase 30 wide", "plywood-3-4-4x8");
    assert.equal(oak.panels.length, 16);
    assert.deepEqual(names("oak bookcase 30 wide", "plywood-3-4-4x8"), oak.panels.map((p) => p.name));
    assert.equal(ply.panels.filter((p) => /^Center divider\b/.test(p.name)).length, 1);
    assert.ok(ply.panels.filter((p) => p.type !== "back").every((p) => p.materialId === "plywood-3-4-4x8"));
    assert.equal(ply.overall.width, oak.overall.width);
    assert.equal(buildPlan(ply).totals.pieces, 16);
  });

  it("synonym: oak bookshelf switched to plywood keeps the same parts", () => {
    const oak = generateFromPrompt("oak bookshelf 30 wide");
    const ply = generateFromPrompt("oak bookshelf 30 wide", "plywood-3-4-4x8");
    assert.deepEqual(ply.panels.map((p) => p.name), oak.panels.map((p) => p.name));
    assert.ok(ply.panels.some((p) => /^Center divider\b/.test(p.name)));
    assert.equal(ply.panels.length, oak.panels.length);
  });

  it("kitchen base switched from 3/4 to 1/2 plywood keeps its parts and adds the supports 1/2 needs", () => {
    const full = generateFromPrompt("kitchen base cabinet");
    const half = generateFromPrompt("kitchen base cabinet", "plywood-1-2-4x8");
    assert.equal(full.panels.length, 10);
    const names = half.panels.map((p) => p.name);
    for (const n of full.panels.map((p) => p.name)) assert.ok(names.includes(n), n);
    assert.equal(half.panels.filter((p) => p.name.startsWith("Center support")).length, 3);
    assert.match(half.notes.join("\n"), /long reach for ½" stock/);
    const wall = half.panels.find((p) => p.name === "Left upright")!;
    assert.ok(Math.abs(Math.min(wall.size.width, wall.size.height, wall.size.depth) - 0.5) < 0.02);
  });

  it("a typed 1/2 inch kitchen base is its own build, not a switch", () => {
    const typed = generateFromPrompt("kitchen base cabinet from 1/2 plywood");
    assert.equal(typed.panels.filter((p) => p.name.startsWith("Center support")).length, 3);
    assert.equal(typed.panels.length, 13);
  });

  it("outdoor: plywood cannot build a picnic table, so the lumber form stays", () => {
    const lumber = generateFromPrompt("picnic table");
    const ply = generateFromPrompt("picnic table", "plywood-3-4-4x8");
    assert.deepEqual(ply.panels.map((p) => p.name), lumber.panels.map((p) => p.name));
    assert.ok(ply.notes.some((n) => /can't build this picnic table/.test(n)));
  });

  it("stick: a cat tree switched to 1/2 plywood keeps its parts", () => {
    const base = generateFromPrompt("cat tree");
    const half = generateFromPrompt("cat tree", "plywood-1-2-4x8");
    assert.equal(half.panels.length, base.panels.length);
    assert.equal(half.instances.length, base.instances.length);
  });

  it("learner recipe: a compost bin switched to plywood keeps its part count", () => {
    const cedar = generateFromPrompt("cedar compost bin 3 bays");
    const ply = generateFromPrompt("cedar compost bin 3 bays", "plywood-3-4-4x8");
    assert.equal(ply.panels.length, cedar.panels.length);
    assert.ok(ply.panels.some((p) => /post/i.test(p.name) && p.materialId === "lumber-4x4-8"));
  });

  it("near-miss: 1/4 inch plywood cannot carry the storage unit's pin shelves", () => {
    const full = generateFromPrompt("storage unit");
    const thin = generateFromPrompt("storage unit", "plywood-1-4-4x8");
    assert.ok(full.panels.some((p) => p.type === "shelf"));
    assert.equal(thin.panels.some((p) => p.type === "shelf"), false);
    assert.ok(thin.panels.length < full.panels.length);
    assert.match(thin.notes.join("\n"), /Solid main box/);
  });
});

const STOCKS = ["plywood-3-4-4x8", "plywood-1-2-4x8", "plywood-1-4-4x8", "lumber-1x4-8", "lumber-2x4-8", "cardboard-corrugated-sheet"];
const SPAN_NOTE = /long span|long reach|no middle support|wants that thickness held/i;

function jointBetween(project: ReturnType<typeof generateFromPrompt>, a: string, b: string) {
  const names = new Map(project.panels.map((p) => [p.id, p.name]));
  return panelJoints(project.panels).find((j) => {
    const pair = [names.get(j.a), names.get(j.b)];
    return pair.includes(a) && pair.includes(b);
  });
}

describe("a stock switch keeps joints and span warnings", () => {
  it("a bookcase switched to 1/2 plywood keeps the back joint on the left upright", () => {
    const before = generateFromPrompt("bookcase");
    const after = generateFromPrompt("bookcase", "plywood-1-2-4x8");
    const was = jointBetween(before, "Left upright", "Back");
    const now = jointBetween(after, "Left upright", "Back");
    assert.equal(was?.kind, "back");
    assert.equal(now?.kind, "back");
    assert.equal(now?.screws, was?.screws);
  });

  it("synonym: a bookshelf switched to 1/2 plywood keeps that same back joint", () => {
    const before = generateFromPrompt("bookshelf");
    const after = generateFromPrompt("bookshelf", "plywood-1-2-4x8");
    const was = jointBetween(before, "Left upright", "Back");
    const now = jointBetween(after, "Left upright", "Back");
    assert.ok(was);
    assert.equal(now?.kind, was?.kind);
    assert.equal(now?.screws, was?.screws);
  });

  it("an oak bookcase whose span still exceeds plywood keeps the span sentence", () => {
    const before = generateFromPrompt("oak bookcase 48 wide");
    const after = generateFromPrompt("oak bookcase 48 wide", "plywood-3-4-4x8");
    assert.match(before.notes.join("\n"), /long span for 3\/4" solid wood/);
    assert.match(after.notes.join("\n"), /long span for 3\/4" plywood/);
    assert.match(after.notes.join("\n"), /books want about 30"/);
  });

  it("near-miss: a 28 inch oak span does not exceed 3/4 plywood, so that warning is not carried", () => {
    const after = generateFromPrompt("oak bookcase 30 wide", "plywood-3-4-4x8");
    assert.equal(spanFindings(after).length, 0);
    assert.doesNotMatch(after.notes.join("\n"), /long span/);
  });

  it("Ideas cards crossed with the stock catalog (534) keep a back joint and an open span warning", () => {
    const cards = (CATALOG as { cards: { title: string; prompt: string }[] }).cards;
    assert.equal(cards.length * STOCKS.length, 534);
    const missed: string[] = [];
    for (const card of cards) {
      const before = generateFromPrompt(card.prompt);
      for (const stock of STOCKS) {
        const after = generateFromPrompt(card.prompt, stock);
        if (spanFindings(after).length && !SPAN_NOTE.test(after.notes.join("\n"))) missed.push(`${card.title} → ${stock}: span warning dropped`);
        if (!before.fitted || stock !== "plywood-1-2-4x8") continue;
        if (!jointBetween(before, "Left upright", "Back")) continue;
        if (!after.panels.some((p) => p.name === "Left upright") || !after.panels.some((p) => p.name === "Back")) continue;
        if (!jointBetween(after, "Left upright", "Back")) missed.push(`${card.title} → ${stock}: back joint dropped`);
      }
    }
    assert.deepEqual(missed, []);
  });
});

function withoutRunId<T extends { id: string }>(project: T): Omit<T, "id"> {
  const { id: _id, ...rest } = project;
  return rest;
}

/** Part-count changes with no span note that already existed before same-stock became a no-op. A new one fails. */
const ALREADY_SILENT = new Set(
  `
Abacus → plywood-3-4-4x8
Abacus → plywood-1-2-4x8
Abacus → plywood-1-4-4x8
Abacus → lumber-1x4-8
Adirondack chair → plywood-3-4-4x8
Adirondack chair → cardboard-corrugated-sheet
Art easel → cardboard-corrugated-sheet
Bathroom pocket vanity → lumber-2x4-8
Bathroom pocket vanity → cardboard-corrugated-sheet
Big Ben → plywood-3-4-4x8
Big Ben → plywood-1-2-4x8
Big Ben → plywood-1-4-4x8
Big Ben → lumber-1x4-8
Big Ben → lumber-2x4-8
Big Ben → cardboard-corrugated-sheet
Bookcase → cardboard-corrugated-sheet
Bridge → plywood-3-4-4x8
Bridge → plywood-1-2-4x8
Bridge → plywood-1-4-4x8
Bridge → lumber-1x4-8
Bridge → lumber-2x4-8
Bridge → cardboard-corrugated-sheet
Cabinet → cardboard-corrugated-sheet
Castle → lumber-1x4-8
Castle → lumber-2x4-8
Cat tree → lumber-1x4-8
Cat tree → lumber-2x4-8
Chest → cardboard-corrugated-sheet
Closet → cardboard-corrugated-sheet
Craft cabinet → cardboard-corrugated-sheet
Desk → plywood-1-2-4x8
Desk → lumber-2x4-8
Desk → cardboard-corrugated-sheet
Dresser → cardboard-corrugated-sheet
Drying rack → plywood-3-4-4x8
Drying rack → plywood-1-2-4x8
Drying rack → plywood-1-4-4x8
Drying rack → lumber-1x4-8
Drying rack → lumber-2x4-8
Drying rack → cardboard-corrugated-sheet
Dutch windmill → plywood-3-4-4x8
Dutch windmill → plywood-1-2-4x8
Dutch windmill → plywood-1-4-4x8
Dutch windmill → lumber-1x4-8
Dutch windmill → lumber-2x4-8
Dutch windmill → cardboard-corrugated-sheet
Empire State Building → plywood-3-4-4x8
Empire State Building → plywood-1-2-4x8
Empire State Building → plywood-1-4-4x8
Empire State Building → lumber-1x4-8
Empire State Building → lumber-2x4-8
Empire State Building → cardboard-corrugated-sheet
Farm stand → cardboard-corrugated-sheet
File cabinet → cardboard-corrugated-sheet
Firewood rack → cardboard-corrugated-sheet
Fort → plywood-3-4-4x8
Fort → plywood-1-2-4x8
Fort → plywood-1-4-4x8
Fort → lumber-1x4-8
Fort → lumber-2x4-8
Fort → cardboard-corrugated-sheet
Kitchen cart → cardboard-corrugated-sheet
Kitchen island → lumber-1x4-8
Kitchen island → lumber-2x4-8
Kitchen island → cardboard-corrugated-sheet
Leaning Tower of Pisa → plywood-3-4-4x8
Leaning Tower of Pisa → plywood-1-2-4x8
Leaning Tower of Pisa → plywood-1-4-4x8
Leaning Tower of Pisa → lumber-1x4-8
Leaning Tower of Pisa → lumber-2x4-8
Leaning Tower of Pisa → cardboard-corrugated-sheet
Lemonade stand → cardboard-corrugated-sheet
Lighthouse → plywood-3-4-4x8
Lighthouse → plywood-1-2-4x8
Lighthouse → plywood-1-4-4x8
Lighthouse → lumber-1x4-8
Lighthouse → lumber-2x4-8
Lighthouse → cardboard-corrugated-sheet
Linen closet → cardboard-corrugated-sheet
Media console → lumber-1x4-8
Media console → lumber-2x4-8
Media console → cardboard-corrugated-sheet
Ottoman → plywood-1-2-4x8
Ottoman → lumber-2x4-8
Ottoman → cardboard-corrugated-sheet
Potting bench → plywood-3-4-4x8
Potting bench → plywood-1-2-4x8
Potting bench → plywood-1-4-4x8
Potting bench → lumber-1x4-8
Potting bench → lumber-2x4-8
Potting bench → cardboard-corrugated-sheet
Garden bed → cardboard-corrugated-sheet
Sawhorse → cardboard-corrugated-sheet
Sideboard → lumber-1x4-8
Sideboard → lumber-2x4-8
Sideboard → cardboard-corrugated-sheet
Sloped-ceiling bookcase → plywood-1-2-4x8
Snack stand → cardboard-corrugated-sheet
Space Needle → plywood-3-4-4x8
Space Needle → plywood-1-2-4x8
Space Needle → plywood-1-4-4x8
Space Needle → lumber-1x4-8
Space Needle → lumber-2x4-8
Space Needle → cardboard-corrugated-sheet
Stool seat → cardboard-corrugated-sheet
Submarine → plywood-3-4-4x8
Submarine → plywood-1-2-4x8
Submarine → plywood-1-4-4x8
Submarine → lumber-1x4-8
Submarine → lumber-2x4-8
Submarine → cardboard-corrugated-sheet
Tool cabinet → cardboard-corrugated-sheet
Towel ladder → cardboard-corrugated-sheet
Train engine → plywood-3-4-4x8
Train engine → plywood-1-2-4x8
Train engine → plywood-1-4-4x8
Train engine → lumber-1x4-8
Train engine → lumber-2x4-8
Train engine → cardboard-corrugated-sheet
TV console → lumber-1x4-8
TV console → lumber-2x4-8
TV console → cardboard-corrugated-sheet
TV stand → lumber-1x4-8
TV stand → lumber-2x4-8
TV stand → cardboard-corrugated-sheet
Under-stairs shelves → lumber-1x4-8
Under-stairs shelves → lumber-2x4-8
Vanity → plywood-1-2-4x8
Vanity → lumber-2x4-8
Vanity → cardboard-corrugated-sheet
Wall-mounted mail organizer → plywood-3-4-4x8
Wall-mounted mail organizer → plywood-1-2-4x8
Wall-mounted mail organizer → plywood-1-4-4x8
Water wheel → plywood-3-4-4x8
Water wheel → plywood-1-2-4x8
Water wheel → plywood-1-4-4x8
Windmill → plywood-3-4-4x8
Windmill → plywood-1-2-4x8
Windmill → plywood-1-4-4x8
Windmill → lumber-1x4-8
Windmill → lumber-2x4-8
Windmill → cardboard-corrugated-sheet
Wine cabinet → cardboard-corrugated-sheet
Wine rack → plywood-1-2-4x8
Workbench → plywood-3-4-4x8
Workbench → plywood-1-2-4x8
Workbench → plywood-1-4-4x8
Workbench → lumber-1x4-8
Workbench → lumber-2x4-8
Workbench → cardboard-corrugated-sheet
`.trim().split("\n"),
);

describe("the stock a build already has is not a switch", () => {
  it("a 2×4 bench, bunk, loft, workbench and potting bench stay themselves when that stock is picked", () => {
    for (const [q, n] of [
      ["bench 48 wide", 13],
      ["bunk bed", 50],
      ["loft bed", 34],
      ["workbench", 10],
      ["potting bench", 10],
    ] as const) {
      const before = generateFromPrompt(q);
      const after = generateFromPrompt(q, "lumber-2x4-8");
      assert.equal(before.primaryMaterialId, "lumber-2x4-8", q);
      assert.equal(buildPlan(before).totals.pieces, n, q);
      assert.deepEqual(withoutRunId(after), withoutRunId(before), q);
    }
  });

  it("Ideas cards crossed with the stock catalog (534): default stock matches the default build, and no new silent part-count drift", () => {
    const cards = (CATALOG as { cards: { title: string; prompt: string }[] }).cards;
    assert.equal(cards.length * STOCKS.length, 534);
    const fresh: string[] = [];
    for (const card of cards) {
      const before = generateFromPrompt(card.prompt);
      const beforePieces = buildPlan(before).totals.pieces;
      for (const stock of STOCKS) {
        const after = generateFromPrompt(card.prompt, stock);
        if (stock === before.primaryMaterialId) {
          assert.deepEqual(withoutRunId(after), withoutRunId(before), `${card.title} @ ${stock}`);
          continue;
        }
        const pieces = buildPlan(after).totals.pieces;
        if (pieces !== beforePieces && !SPAN_NOTE.test((after.notes ?? []).join("\n"))) {
          const key = `${card.title} → ${stock}`;
          if (!ALREADY_SILENT.has(key)) fresh.push(`${key}: ${beforePieces}->${pieces}`);
        }
      }
    }
    assert.deepEqual(fresh, []);
  });
});
