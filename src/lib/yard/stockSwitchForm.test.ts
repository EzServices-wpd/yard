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
import { getCatalogItem } from "./catalog.ts";
import { promptNamingStock, speakCatalogStock } from "./promptHelpers.ts";
import { hiddenOverlaps } from "./solids.ts";
import { structureIssues } from "./structureCheck.ts";
import CATALOG from "../ideas/catalog.json";

const names = (q: string, stock?: string) => generateFromPrompt(q, stock).panels.map((p) => p.name);

/** A switch must not add a floating part or a new pair of parts that run into each other. */
function switchHarm(before: ReturnType<typeof generateFromPrompt>, after: ReturnType<typeof generateFromPrompt>): string[] {
  const had = new Set(structureIssues(before).filter((i) => i.code === "floating").map((i) => i.part));
  const floats = structureIssues(after).filter((i) => i.code === "floating" && !had.has(i.part)).map((i) => `floating ${i.part}`);
  const overlaps = hiddenOverlaps(after).length - hiddenOverlaps(before).length;
  return overlaps > 0 ? [...floats, `overlaps +${overlaps}`] : floats;
}

function stockThick(id?: string): number {
  const item = id ? getCatalogItem(id) : undefined;
  return item?.dims.thickness ?? item?.dims.height ?? 0;
}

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

  it("kitchen island: 1x4 keeps the divider and both shelves; 2x4 is the release rebuild", () => {
    const bare = generateFromPrompt("kitchen island");
    const same = generateFromPrompt("kitchen island", "lumber-1x4-8");
    assert.deepEqual(same.panels.map((p) => p.name), bare.panels.map((p) => p.name));
    assert.equal(same.panels.filter((p) => p.name === "Center divider").length, 1);
    assert.equal(same.panels.filter((p) => p.name === "Shelf").length, 2);
    assert.equal(buildPlan(same).totals.pieces, 19);
    assert.equal(buildPlan(same).totals.estCostUsd, 193.83);
    const stud = generateFromPrompt("kitchen island", "lumber-2x4-8");
    assert.equal(stud.panels.length, 16);
    assert.equal(stud.panels.filter((p) => p.name === "Center divider").length, 0);
    assert.equal(stud.panels.filter((p) => p.name === "Shelf").length, 1);
    assert.equal(buildPlan(stud).totals.pieces, 16);
    assert.equal(buildPlan(stud).totals.estCostUsd, 195.86);
    assert.deepEqual(switchHarm(bare, same), []);
    assert.deepEqual(switchHarm(bare, stud), []);
  });

  it("synonym: a 60 inch console switched to 2x4 is the release rebuild, without Center support 1", () => {
    for (const q of ["console 60", "sideboard", "tv console 60 inch"]) {
      const bare = generateFromPrompt(q);
      const next = generateFromPrompt(q, "lumber-2x4-8");
      assert.equal(bare.panels.filter((p) => p.name === "Center support 1").length, 1, q);
      assert.equal(next.panels.filter((p) => p.name === "Center support 1").length, 0, q);
      assert.equal(next.panels.length, 11, q);
      assert.equal(buildPlan(next).totals.pieces, 11, q);
      assert.equal(buildPlan(next).totals.estCostUsd, 128.47, q);
      assert.deepEqual(switchHarm(bare, next), [], q);
    }
  });

  it("under-stairs shelf: 1x4 keeps 13 pieces; 2x4 is the release face-glued rebuild", () => {
    const bare = generateFromPrompt("under-stairs shelf");
    assert.equal(buildPlan(bare).totals.pieces, 13);
    const same = generateFromPrompt("under-stairs shelf", "lumber-1x4-8");
    assert.deepEqual(same.panels.map((p) => p.name), bare.panels.map((p) => p.name));
    assert.equal(buildPlan(same).totals.pieces, 13);
    assert.equal(buildPlan(same).totals.estCostUsd, 73.45);
    const stud = generateFromPrompt("under-stairs shelf", "lumber-2x4-8");
    assert.deepEqual(stud.panels.map((p) => p.name), bare.panels.map((p) => p.name));
    assert.equal(buildPlan(stud).totals.pieces, 26);
    assert.equal(buildPlan(stud).totals.estCostUsd, 125.05);
    assert.deepEqual(switchHarm(bare, same), []);
    assert.deepEqual(switchHarm(bare, stud), []);
  });

  it("cat tree with three platforms: 1x4 keeps the panels; 2x4 is the release stick frame", () => {
    const bare = generateFromPrompt("cat tree with three platforms");
    assert.equal(bare.panels.length, 20);
    const same = generateFromPrompt("cat tree with three platforms", "lumber-1x4-8");
    assert.deepEqual(same.panels.map((p) => p.name), bare.panels.map((p) => p.name));
    assert.equal(same.instances.length, 0);
    assert.equal(buildPlan(same).totals.pieces, 20);
    assert.equal(buildPlan(same).totals.estCostUsd, 102.37);
    const stud = generateFromPrompt("cat tree with three platforms", "lumber-2x4-8");
    assert.equal(stud.panels.length, 0);
    assert.equal(stud.instances.length, 35);
    assert.equal(buildPlan(stud).totals.pieces, 35);
    assert.equal(buildPlan(stud).totals.estCostUsd, 77.1);
    assert.deepEqual(switchHarm(bare, same), []);
    assert.deepEqual(switchHarm(bare, stud), []);
  });

  it("wardrobe switched to 1/2 plywood is the release rebuild, 18 parts", () => {
    const bare = generateFromPrompt("wardrobe");
    const next = generateFromPrompt("wardrobe", "plywood-1-2-4x8");
    assert.equal(bare.panels.length, 12);
    assert.equal(next.panels.length, 18);
    assert.equal(next.panels.filter((p) => p.name === "Front rail").length, 0);
    assert.equal(next.panels.filter((p) => /^Hanging rod\b/.test(p.name)).length, 2);
    assert.equal(next.panels.filter((p) => p.name === "Shelf").length, 4);
    assert.equal(buildPlan(next).totals.pieces, 18);
    assert.equal(buildPlan(next).totals.estCostUsd, 272.24);
    assert.deepEqual(switchHarm(bare, next), []);
  });

  it("the 60 inch desk only recounts layers of the same desktop", () => {
    const bare = generateFromPrompt("desk 60 wide");
    const names = bare.panels.map((p) => p.name);
    assert.equal(bare.panels.filter((p) => p.name === "Desktop").length, 1);
    assert.equal(buildPlan(bare).totals.pieces, 41);
    const half = generateFromPrompt("desk 60 wide", "plywood-1-2-4x8");
    const stud = generateFromPrompt("desk 60 wide", "lumber-2x4-8");
    assert.deepEqual(half.panels.map((p) => p.name), names);
    assert.deepEqual(stud.panels.map((p) => p.name), names);
    assert.equal(buildPlan(half).totals.pieces, 42);
    assert.equal(buildPlan(stud).totals.pieces, 40);
    assert.equal(buildPlan(half).totals.estCostUsd, 314.78);
    assert.equal(buildPlan(stud).totals.estCostUsd, 349.78);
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

const SPAN_PART = /^(?:Center support|Center divider|Front rail|Back rail)\b/;

function memberDelta(before: ReturnType<typeof generateFromPrompt>, after: ReturnType<typeof generateFromPrompt>): string | null {
  if (before.instances.length !== after.instances.length) return `instances ${before.instances.length}->${after.instances.length}`;
  const left = before.panels.map((p) => p.name);
  const extra: string[] = [];
  for (const name of after.panels.map((p) => p.name)) {
    const i = left.indexOf(name);
    if (i < 0) extra.push(name);
    else left.splice(i, 1);
  }
  if (left.length) return `dropped ${left.join(", ")}`;
  const had = new Set(before.panels.map((p) => p.name));
  const added = extra.filter((n) => !SPAN_PART.test(n) && !had.has(n));
  if (added.length) return `added ${added.join(", ")}`;
  return null;
}

describe("a stock switch keeps the default members", () => {
  it("Ideas cards crossed with the stock catalog (534) keep default member names", () => {
    const cards = (CATALOG as { cards: { title: string; prompt: string }[] }).cards;
    assert.equal(cards.length * STOCKS.length, 534);
    const missed: string[] = [];
    for (const card of cards) {
      const before = generateFromPrompt(card.prompt);
      // Same thickness: the pick keeps the default members. A thicker or thinner stock is the release rebuild.
      if (!/^plywood-(?:3-4|1-2)/.test(before.primaryMaterialId ?? "")) continue;
      for (const stock of STOCKS) {
        if (stock === "plywood-1-4-4x8" || stock === "cardboard-corrugated-sheet") continue;
        if (Math.abs(stockThick(stock) - stockThick(before.primaryMaterialId)) >= 0.05) continue;
        const after = generateFromPrompt(card.prompt, stock);
        const harm = switchHarm(before, after);
        if (harm.length) missed.push(`${card.title} → ${stock}: ${harm.join("; ")}`);
        const delta = memberDelta(before, after);
        if (delta) missed.push(`${card.title} → ${stock}: ${delta}`);
      }
    }
    assert.deepEqual(missed, []);
  });
});

describe("the material chip builds the original words in the picked stock", () => {
  const ply = getCatalogItem("plywood-3-4-4x8")!;
  const stud = getCatalogItem("lumber-2x4-8")!;

  function chip(prompt: string, id: string) {
    // CatalogPanel and Measure both pass the bench prompt and the stock id.
    return generateFromPrompt(prompt, id);
  }

  it("oak bookcase 30 wide switched to 3/4 plywood keeps the divider the engine builds", () => {
    const engine = generateFromPrompt("oak bookcase 30 wide", ply.id);
    const picked = chip("oak bookcase 30 wide", ply.id);
    assert.equal(engine.panels.length, 16);
    assert.equal(buildPlan(engine).totals.estCostUsd, 131.76);
    assert.equal(engine.panels.filter((p) => /^Center divider\b/.test(p.name)).length, 1);
    assert.deepEqual(picked.panels.map((p) => p.name), engine.panels.map((p) => p.name));
    assert.equal(buildPlan(picked).totals.estCostUsd, buildPlan(engine).totals.estCostUsd);
    const rewritten = promptNamingStock("oak bookcase 30 wide", speakCatalogStock(ply));
    const typed = generateFromPrompt(rewritten, ply.id);
    assert.equal(typed.panels.length, 10);
    assert.equal(typed.panels.some((p) => /^Center divider\b/.test(p.name)), false);
  });

  it("synonym: pine and maple bookcases 30 wide keep the engine's divider", () => {
    for (const q of ["pine bookcase 30 wide", "maple bookcase 30 wide"]) {
      const engine = generateFromPrompt(q, ply.id);
      const picked = chip(q, ply.id);
      assert.deepEqual(picked.panels.map((p) => p.name), engine.panels.map((p) => p.name), q);
      assert.ok(engine.panels.some((p) => /^Center divider\b/.test(p.name)), q);
      assert.equal(engine.panels.length, 16, q);
    }
  });

  it("near-miss: the rewritten sentence is a typed build, not the chip", () => {
    const rewritten = promptNamingStock("oak bookcase 30 wide", speakCatalogStock(ply));
    assert.match(rewritten, /from /);
    const typed = generateFromPrompt(rewritten);
    const chipBuild = chip("oak bookcase 30 wide", ply.id);
    assert.notEqual(typed.panels.length, chipBuild.panels.length);
    assert.equal(typed.panels.some((p) => /^Center divider\b/.test(p.name)), false);
  });

  it("unsized oak bookcase, walnut 24, cedar planter and walnut bench do not diverge", () => {
    for (const [q, item] of [
      ["oak bookcase", ply],
      ["walnut bookcase 24 wide", ply],
      ["cedar planter", ply],
      ["walnut bench", stud],
    ] as const) {
      const phrase = speakCatalogStock(item);
      const engine = generateFromPrompt(q, item.id);
      const rewritten = generateFromPrompt(promptNamingStock(q, phrase), item.id);
      assert.equal(engine.panels.length, rewritten.panels.length, q);
      assert.equal(engine.instances.length, rewritten.instances.length, q);
      assert.equal(buildPlan(engine).totals.estCostUsd, buildPlan(rewritten).totals.estCostUsd, q);
    }
  });

  it("bench, bunk, loft and workbench picked as 2x4 stay the default, not the typed sentence", () => {
    for (const [q, pieces, usd] of [
      ["bench 48 wide", 13, 70.25],
      ["bunk bed", 50, 449.88],
      ["loft bed", 34, 294.07],
      ["workbench", 10, 64.73],
    ] as const) {
      const picked = chip(q, stud.id);
      const plan = buildPlan(picked);
      assert.equal(plan.totals.pieces, pieces, q);
      assert.equal(plan.totals.estCostUsd, usd, q);
      assert.equal(picked.primaryMaterialId, stud.id, q);
    }
    const typed = buildPlan(generateFromPrompt("2x4 bench 48 wide"));
    assert.equal(typed.totals.pieces, 12);
    assert.equal(typed.totals.estCostUsd, 47.62);
  });

  it("oak table picked as 3/4 plywood is the engine build", () => {
    const engine = generateFromPrompt("oak table", ply.id);
    const picked = chip("oak table", ply.id);
    assert.equal(buildPlan(engine).totals.estCostUsd, 91.88);
    assert.equal(buildPlan(picked).totals.estCostUsd, 91.88);
    assert.equal(engine.panels.length, 9);
    const rewritten = generateFromPrompt(promptNamingStock("oak table", speakCatalogStock(ply)), ply.id);
    assert.equal(buildPlan(rewritten).totals.estCostUsd, 60.88);
  });
});
