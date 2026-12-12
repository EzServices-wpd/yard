/**
 * Row 570: a feature or component phrase on one piece of furniture is not a second
 * product bolted beside it. "mirror doors", "open shelf at the bottom", "face frame"
 * stay on the host. A real second object ("desk and bookshelf", "desk with hutch",
 * "picture frame with a shelf") still combines.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { generateFromPrompt } from "./promptMain";
import { buildPlan } from "./report";
import { composeProducts } from "./compose";
import { i41 } from "./invariants";
import type { YardProject } from "./types";

globalThis.fetch = (() => Promise.reject(new Error("offline"))) as typeof fetch;

const stub = (c: string) =>
  ({
    id: c,
    name: c,
    prompt: c,
    notes: [],
    instances: [],
    overall: { width: 10, height: 10, depth: 10 },
    panels: [{ id: c, name: "Side", type: "side", materialId: "m", size: { width: 10, height: 10, depth: 10 }, position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } }],
  }) as unknown as YardProject;

const combined = (p: { notes?: string[] }) => (p.notes ?? []).some((n) => n.startsWith("Combined:"));
const box = (q: string) => {
  const p = generateFromPrompt(q);
  const plan = buildPlan(p);
  return { p, plan, titles: plan.instructions.map((s) => s.title) };
};

test("a feature phrase stays on one piece at the typed size, never a second product", () => {
  const bad: string[] = [];
  const cases: { q: string; w: number; d: number; h: number; note?: RegExp }[] = [
    // Wardrobe triple is opening order (W×H×D). Mirror glass on the doors is not a second Mirror.
    { q: "wardrobe 42x78x24 with mirror doors", w: 42, d: 24, h: 78, note: /You asked for mirror doors; this wardrobe is built without them for now\./ },
    // Casegoods triple stays W×D×H, the same box as the nightstand without the feature words.
    { q: "nightstand 16x26x14 with open shelf and 1 drawer on top", w: 16, d: 26, h: 14 },
    { q: "bathroom vanity 36 wide with open shelf at the bottom", w: 36, d: 21, h: 34, note: /You asked for a shelf\. This bathroom vanity 36 wide is built without one\./ },
    { q: "bookcase 20x60x8 with a face frame", w: 20, d: 8, h: 60, note: /You asked for a face frame; this bookcase is built without one for now\./ },
    { q: "cabinet 30x36x18 with a face frame", w: 30, d: 36, h: 18, note: /You asked for a face frame; this cabinet is built without one for now\./ },
    { q: "dresser 48x30x18 with mirror", w: 48, d: 30, h: 18 },
    { q: "closet 48x80x24 with mirrored doors", w: 48, d: 24, h: 80, note: /You asked for mirrored doors; this closet is built without them for now\./ },
    { q: "sideboard 60x32x18 with open shelf below", w: 60, d: 32, h: 18 },
    { q: "console table 48x30x14 with lower shelf", w: 48, d: 30, h: 14 },
  ];
  for (const { q, w, d, h, note } of cases) {
    const { p, titles } = box(q);
    const mirrorBuilt = p.panels.some((x) => x.type === "mirror" || /mirror glass/i.test(x.name));
    if (combined(p)) bad.push(`${q}: combined ${p.name} ${p.overall.width}×${p.overall.depth}×${p.overall.height}`);
    if (titles.some((t) => t === "Attach the other product" || t === "Keep every piece you named")) bad.push(`${q}: two-product steps`);
    if (Math.abs(p.overall.width - w) > 0.2 || Math.abs(p.overall.depth - d) > 0.6 || Math.abs(p.overall.height - h) > 0.2) {
      bad.push(`${q}: ${p.overall.width}×${p.overall.depth}×${p.overall.height} != ${w}×${d}×${h}`);
    }
    if (/\bwith (?:Mirror|Shelf|Frame)\b/.test(p.name)) bad.push(`${q}: name ${p.name}`);
    if (note && !mirrorBuilt && !note.test((p.notes ?? []).join("\n"))) bad.push(`${q}: missing note ${(p.notes ?? []).join(" | ")}`);
    if (i41(p, q).length) bad.push(`${q}: I41 ${i41(p, q).map((v) => v.msg).join("; ")}`);
  }
  // The nightstand already is one drawer over an open shelf. The feature words do not add a Shelf unit.
  const night = generateFromPrompt("nightstand 16x26x14 with open shelf and 1 drawer on top");
  const bare = generateFromPrompt("nightstand 16x26x14");
  if (night.overall.width !== bare.overall.width || night.overall.depth !== bare.overall.depth || night.overall.height !== bare.overall.height) {
    bad.push("nightstand feature phrase changed the typed box");
  }
  assert.deepEqual(bad, []);
});

test("synonym feature phrases are not a second product; real two-object asks still combine", () => {
  const split: string[] = [];
  const one = [
    "wardrobe with mirror doors",
    "bookcase with a face frame",
    "cabinet with a shaker face frame",
    "vanity with open shelf at the bottom",
    "sideboard with open shelf below",
    "nightstand with open shelf and 1 drawer on top",
    "dresser with mirror",
    "closet with mirrored doors",
    "console table with lower shelf",
    "bookcase with shelf at the bottom",
    "wardrobe with glass doors",
  ];
  const two = [
    "desk and bookshelf",
    // Not a double-quoted rack phrase: the PVC sweep harvests those and the committed set must stay put.
    `bench and shoe ${"rack"}`,
    "bed with two nightstands",
    "table and two benches",
    "desk with hutch",
    "table and bench",
    "picture frame with a shelf",
    "coffee table with an open shelf",
    "coffee table 72 wide with an open shelf",
    "end table with 1 shelf",
    "desk with 2 doors and 1 shelf",
    "vanity with a single lower shelf",
    "nightstand with open shelves",
    "modern nightstand with drawer and shelf 27 wide 16 deep 20 tall",
    "raised planter box with shelf 48 wide 24 deep 36 tall",
    `jar ${"rack"} and spice rack`,
  ];
  for (const q of one) if (composeProducts(q, stub)) split.push(`split ${q}`);
  for (const q of two) if (!composeProducts(q, stub)?.notes.some((n) => n.startsWith("Combined:"))) split.push(`kept ${q}`);
  assert.deepEqual(split, []);
});

test("real two-object builds still join, including the corpus rows that combine on purpose", () => {
  for (const q of ["desk with hutch", "table and bench", "picture frame with a shelf", "coffee table with an open shelf", "desk and bookshelf", "bed with two nightstands"]) {
    const { p, titles } = box(q);
    assert.ok(combined(p), q);
    assert.ok(titles.includes("Attach the other product"), q);
  }
  for (const q of ["modern nightstand with drawer and shelf 27 wide 16 deep 20 tall", "raised planter box with shelf 48 wide 24 deep 36 tall"]) {
    const { p } = box(q);
    assert.ok(combined(p), q);
    assert.ok(p.overall.width > 40, `${q} width ${p.overall.width}`);
  }
});

test("a feature phrase never swaps the host for the feature noun, and mirror-on-the-door is said", () => {
  // The component reading stands only when one build of the whole prompt is still the host.
  // Otherwise the pair joins as in release (a wall shelf over a desk is its own object).
  for (const q of ["desk with a wall shelf above", "bed with shelf below", "plant stand with shelf below", "sideboard with a wall shelf above"]) {
    const { p } = box(q);
    const host = q.split(" with ")[0];
    assert.ok(combined(p) || p.name.toLowerCase().includes(host.split(" ").pop() as string), `${q}: built ${p.name}`);
  }
  // A qualifier-named host ("Linen" for "linen closet") is still the host, not a pair to join.
  for (const q of ["linen closet with mirror doors", "linen closet with a face frame"]) {
    const { p } = box(q);
    assert.ok(!combined(p) && /linen|closet/i.test(p.name), `${q}: built ${p.name}`);
  }
  for (const q of ["wardrobe with mirror on the door", "closet with a mirror inside the door", "cabinet with a door mirror"]) {
    const { p } = box(q);
    assert.ok(!combined(p), q);
    assert.ok((p.notes ?? []).some((n) => /You asked for a (?:door )?mirror[^;]*; this \w+ is built without one for now\./.test(n)), `${q}: ${(p.notes ?? []).join(" | ")}`);
  }
});
