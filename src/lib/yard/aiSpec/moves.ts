/**
 * Extra building moves for the experimental planner. Each one is a Recipe
 * the existing recipe compiler already checks, nests, prices, and draws.
 * Angles are the part layout (a high back, a sloped lid, a gable), not a new geometry engine.
 */
import type { Recipe, RecipePart } from "../recipes";
import type { PartsSpec } from "./schema";

export type Move =
  | "gable"
  | "cold-frame"
  | "stairs"
  | "stool"
  | "pergola"
  | "bed"
  | "bunk"
  | "cornhole"
  | "a-frame"
  | "bar-rail"
  | "firewood";

const SHAPED = /\b(?:rockets?|launchers?|marshmallow|ferris|eiffel|taj mahal|roller coasters?|candles?|napkins?|catapults?|beehives?|bee hives?)\b/i;

export function shapedNoun(prompt: string): boolean {
  return SHAPED.test(prompt) && !moveOf(prompt);
}

export function moveOf(prompt: string): Move | null {
  const p = prompt.toLowerCase();
  if (/cold frame/.test(p)) return "cold-frame";
  if (/birdhouse|dog ?house|chicken coop|\bcoop\b|chicken tractor|playhouse/.test(p)) return "gable";
  if (/deck stair|step ladder|two-step|step stool|towel ladder|\bstairs?\b/.test(p)) return "stairs";
  if (/bar stool|barstool|\bstool\b/.test(p) && !/step stool|two-step/.test(p)) return "stool";
  if (/pergola|\barbor\b/.test(p)) return "pergola";
  if (/\bbunk\b/.test(p)) return "bunk";
  if (/\bbed\b/.test(p) && !/dog bed|flower bed|seed bed|bedside/.test(p)) return "bed";
  if (/cornhole/.test(p)) return "cornhole";
  if (/guitar stand|\beasel\b/.test(p)) return "a-frame";
  if (/firewood/.test(p)) return "firewood";
  if (/towel|quilt|blanket/.test(p) && /rack|rail|ladder/.test(p) && !/wall/.test(p)) return "bar-rail";
  return null;
}

export function judgeHints(prompt: string): string {
  const lines = ["A simple honest version of the object counts. It does not need hardware the person did not name."];
  if (/bench/i.test(prompt)) lines.push("A bench needs a seat.");
  if (/pergola|arbor/i.test(prompt)) lines.push("A pergola or arbor is posts and rafters or slats, not a solid roof.");
  if (/firewood/i.test(prompt)) lines.push("A firewood rack is an open frame, not a closed box.");
  if (/birdhouse|dog house|coop|playhouse|chicken tractor/i.test(prompt)) lines.push("This needs walls, a floor, a roof, and an entrance opening.");
  if (/cold frame/i.test(prompt)) lines.push("A cold frame is a low box with a sloped lid, a floor, and four walls.");
  if (/stair|ladder|step stool/i.test(prompt)) lines.push("This needs stringers and treads or rungs.");
  if (/\bstool\b/i.test(prompt)) lines.push("A stool needs a seat, legs, and stretchers.");
  if (/\bbed\b|\bbunk\b/i.test(prompt)) lines.push("A bed needs rails, slats, and a headboard. A bunk stacks two frames and adds a ladder and a guard.");
  if (/cornhole/i.test(prompt)) lines.push("Cornhole is a deck on legs, higher at the back.");
  if (/towel|quilt/i.test(prompt)) lines.push("A towel or quilt rack is posts and bars, unless the person said it hangs on a wall.");
  return lines.join(" ");
}

function share(size: PartsSpec["size"], x: number, y: number, z: number, w: number, h: number, d: number): RecipePart["box"] {
  const clamp = (n: number, hi: number) => Math.min(Math.max(n / hi, 0), 1);
  const box: RecipePart["box"] = [clamp(x, size.width), clamp(y, size.height), clamp(z, size.depth), clamp(w, size.width), clamp(h, size.height), clamp(d, size.depth)];
  for (let i = 0; i < 3; i++) if (box[i] + box[i + 3] > 1) box[i + 3] = Math.max(0.005, 1 - box[i]);
  return box;
}

function shell(spec: PartsSpec, parts: RecipePart[], defining: string[], extra: Partial<Recipe> = {}): Recipe {
  const stock = spec.stock.startsWith("lumber-") ? spec.stock : "lumber-2x4-8";
  return {
    key: spec.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "move",
    synonyms: [],
    version: 1,
    trust: "candidate",
    title: spec.title,
    size: { ...spec.size },
    stock,
    sheet: spec.stock.startsWith("plywood-") ? spec.stock : "plywood-3-4-4x8",
    defining,
    parts,
    notes: ["Built from a fixed move. Lengths come from the overall size."],
    ...extra,
  };
}

function gable(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = 0.75;
  const eave = Math.max(H * 0.55, T * 4);
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const opening = Math.min(W * 0.45, W - 4 * T);
  const jamb = (W - opening) / 2;
  const doorH = Math.max(T * 2, eave * 0.62);
  const parts: RecipePart[] = [
    { role: "floor", name: "Floor", kind: "panel", stock: spec.stock, box: s(0, 0, 0, W, T, D) },
    { role: "wall", name: "Left wall", kind: "panel", stock: spec.stock, box: s(0, 0, 0, T, eave, D), on: ["Floor"] },
    { role: "wall", name: "Right wall", kind: "panel", stock: spec.stock, box: s(W - T, 0, 0, T, eave, D), on: ["Floor"] },
    { role: "wall", name: "Back wall", kind: "panel", stock: spec.stock, box: s(T, 0, 0, W - 2 * T, eave, T), on: ["Floor"] },
    { role: "jamb", name: "Left jamb", kind: "panel", stock: spec.stock, box: s(0, 0, D - T, jamb, doorH, T), on: ["Floor"] },
    { role: "jamb", name: "Right jamb", kind: "panel", stock: spec.stock, box: s(W - jamb, 0, D - T, jamb, doorH, T), on: ["Floor"] },
    { role: "header", name: "Door header", kind: "panel", stock: spec.stock, box: s(0, doorH, D - T, W, Math.max(T, eave - doorH), T), on: ["Left jamb", "Right jamb"] },
    { role: "roof", name: "Left roof", kind: "panel", stock: spec.stock, box: s(0, eave - T, 0, W / 2 + T / 2, H - eave + T, D), on: ["Left wall"] },
    { role: "roof", name: "Right roof", kind: "panel", stock: spec.stock, box: s(W / 2 - T / 2, eave - T, 0, W / 2 + T / 2, H - eave + T, D), on: ["Right wall"] },
  ];
  return shell(spec, parts, ["floor", "wall", "roof"]);
}

function coldFrame(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = 0.75;
  const frontH = Math.max(H * 0.45, T * 3);
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "floor", name: "Floor", kind: "panel", stock: spec.stock, box: s(0, 0, 0, W, T, D) },
    { role: "wall", name: "Left wall", kind: "panel", stock: spec.stock, box: s(0, 0, 0, T, H, D), on: ["Floor"] },
    { role: "wall", name: "Right wall", kind: "panel", stock: spec.stock, box: s(W - T, 0, 0, T, H, D), on: ["Floor"] },
    { role: "wall", name: "Back wall", kind: "panel", stock: spec.stock, box: s(T, 0, 0, W - 2 * T, H, T), on: ["Floor"] },
    { role: "wall", name: "Front wall", kind: "panel", stock: spec.stock, box: s(T, 0, D - T, W - 2 * T, frontH, T), on: ["Floor"] },
    { role: "lid", name: "Lid", kind: "panel", stock: spec.stock, box: s(0, frontH, 0, W, T, D), on: ["Front wall", "Back wall"] },
  ];
  return shell(spec, parts, ["floor", "wall", "lid"], { moving: [{ part: "Lid", motion: "hinge" }] });
}

function stairs(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = 1.5;
  const n = Math.max(2, Math.min(8, spec.shelves || 3));
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "stringer", name: "Left stringer", kind: "panel", stock: "lumber-2x6-8", box: s(0, 0, 0, T, H, D) },
    { role: "stringer", name: "Right stringer", kind: "panel", stock: "lumber-2x6-8", box: s(W - T, 0, 0, T, H, D) },
  ];
  const rise = (H - T) / n;
  const run = (D - T) / n;
  for (let i = 0; i < n; i++) {
    parts.push({
      role: "tread",
      name: `Tread ${i + 1}`,
      kind: "panel",
      stock: "lumber-2x6-8",
      box: s(T, rise * (i + 1), run * i, W - 2 * T, T, Math.max(run, T)),
      on: ["Left stringer", "Right stringer"],
    });
  }
  return shell(spec, parts, ["stringer", "tread"]);
}

function stool(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const leg = { thick: 1.5, face: 1.5 };
  const T = 0.75;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "leg", name: "Leg 1", kind: "panel", stock: "lumber-2x2-8", box: s(0, 0, 0, leg.thick, H - T, leg.face) },
    { role: "leg", name: "Leg 2", kind: "panel", stock: "lumber-2x2-8", box: s(W - leg.thick, 0, 0, leg.thick, H - T, leg.face) },
    { role: "leg", name: "Leg 3", kind: "panel", stock: "lumber-2x2-8", box: s(0, 0, D - leg.face, leg.thick, H - T, leg.face) },
    { role: "leg", name: "Leg 4", kind: "panel", stock: "lumber-2x2-8", box: s(W - leg.thick, 0, D - leg.face, leg.thick, H - T, leg.face) },
    { role: "seat", name: "Seat", kind: "panel", stock: spec.stock, box: s(0, H - T, 0, W, T, D), on: ["Leg 1", "Leg 2", "Leg 3", "Leg 4"] },
    { role: "stretcher", name: "Front stretcher", kind: "panel", stock: "lumber-2x2-8", box: s(leg.thick, H * 0.35, 0, W - 2 * leg.thick, leg.thick, leg.thick), on: ["Leg 1", "Leg 2"] },
    { role: "stretcher", name: "Back stretcher", kind: "panel", stock: "lumber-2x2-8", box: s(leg.thick, H * 0.35, D - leg.thick, W - 2 * leg.thick, leg.thick, leg.thick), on: ["Leg 3", "Leg 4"] },
  ];
  return shell(spec, parts, ["seat", "leg", "stretcher"]);
}

function pergola(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const post = { thick: 3.5, face: 3.5 };
  const T = 1.5;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "post", name: "Post 1", kind: "panel", stock: "lumber-4x4-8", box: s(0, 0, 0, post.thick, H - T, post.face) },
    { role: "post", name: "Post 2", kind: "panel", stock: "lumber-4x4-8", box: s(W - post.thick, 0, 0, post.thick, H - T, post.face) },
    { role: "post", name: "Post 3", kind: "panel", stock: "lumber-4x4-8", box: s(0, 0, D - post.face, post.thick, H - T, post.face) },
    { role: "post", name: "Post 4", kind: "panel", stock: "lumber-4x4-8", box: s(W - post.thick, 0, D - post.face, post.thick, H - T, post.face) },
    { role: "beam", name: "Front beam", kind: "panel", stock: "lumber-2x6-8", box: s(0, H - T * 2, 0, W, T, T), on: ["Post 1", "Post 2"] },
    { role: "beam", name: "Back beam", kind: "panel", stock: "lumber-2x6-8", box: s(0, H - T * 2, D - T, W, T, T), on: ["Post 3", "Post 4"] },
  ];
  const n = 5;
  const gap = (W - n * T) / (n + 1);
  for (let i = 0; i < n; i++) {
    const x = gap * (i + 1) + T * i;
    parts.push({ role: "rafter", name: `Rafter ${i + 1}`, kind: "panel", stock: "lumber-2x4-8", box: s(x, H - T * 2, 0, T, T, D), on: ["Front beam", "Back beam"] });
  }
  return shell(spec, parts, ["post", "beam", "rafter"]);
}

function bed(spec: PartsSpec, bunk: boolean): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = 1.5;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const railY = bunk ? H * 0.28 : H * 0.35;
  const parts: RecipePart[] = [
    { role: "post", name: "Post 1", kind: "panel", stock: "lumber-4x4-8", box: s(0, 0, 0, T, H, T) },
    { role: "post", name: "Post 2", kind: "panel", stock: "lumber-4x4-8", box: s(W - T, 0, 0, T, H, T) },
    { role: "post", name: "Post 3", kind: "panel", stock: "lumber-4x4-8", box: s(0, 0, D - T, T, H, T) },
    { role: "post", name: "Post 4", kind: "panel", stock: "lumber-4x4-8", box: s(W - T, 0, D - T, T, H, T) },
    { role: "rail", name: "Left rail", kind: "panel", stock: "lumber-2x4-8", box: s(0, railY, T, T, T, D - 2 * T), on: ["Post 1", "Post 3"] },
    { role: "rail", name: "Right rail", kind: "panel", stock: "lumber-2x4-8", box: s(W - T, railY, T, T, T, D - 2 * T), on: ["Post 2", "Post 4"] },
    { role: "headboard", name: "Headboard", kind: "panel", stock: spec.stock, box: s(0, railY, 0, W, H - railY, T), on: ["Post 1", "Post 2"] },
    { role: "footboard", name: "Footboard", kind: "panel", stock: spec.stock, box: s(0, railY, D - T, W, Math.max(T * 2, (H - railY) * 0.45), T), on: ["Post 3", "Post 4"] },
  ];
  const slats = 5;
  const slatW = T;
  const gap = (D - 2 * T - slats * slatW) / (slats + 1);
  for (let i = 0; i < slats; i++) {
    const z = T + gap * (i + 1) + slatW * i;
    parts.push({ role: "slat", name: `Slat ${i + 1}`, kind: "panel", stock: "lumber-1x4-8", box: s(0, railY, z, W, T, slatW), on: ["Left rail", "Right rail"] });
  }
  if (bunk) {
    const y = H * 0.62;
    parts.push(
      { role: "rail", name: "Upper left rail", kind: "panel", stock: "lumber-2x4-8", box: s(0, y, T, T, T, D - 2 * T), on: ["Post 1", "Post 3"] },
      { role: "rail", name: "Upper right rail", kind: "panel", stock: "lumber-2x4-8", box: s(W - T, y, T, T, T, D - 2 * T), on: ["Post 2", "Post 4"] },
      { role: "guard", name: "Guard rail", kind: "panel", stock: "lumber-2x4-8", box: s(0, y + T * 2, 0, T, T, Math.max(T * 2, D * 0.6)), on: ["Post 1"] },
      { role: "stringer", name: "Ladder stringer", kind: "panel", stock: "lumber-2x4-8", box: s(W - T * 2, 0, D - T * 2, T * 2, y, T * 2), on: ["Post 4"] },
      { role: "tread", name: "Ladder tread 1", kind: "panel", stock: "lumber-2x4-8", box: s(W - T * 2, y * 0.33, D - T * 2, T * 2, T, T * 2), on: ["Ladder stringer", "Post 4"] },
      { role: "tread", name: "Ladder tread 2", kind: "panel", stock: "lumber-2x4-8", box: s(W - T * 2, y * 0.66, D - T * 2, T * 2, T, T * 2), on: ["Ladder stringer", "Post 4"] },
    );
  }
  return shell(spec, parts, ["rail", "slat", "headboard"]);
}

function cornhole(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = 0.75;
  const leg = 1.5;
  const front = Math.max(H * 0.35, T * 3);
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "leg", name: "Front leg 1", kind: "panel", stock: "lumber-2x2-8", box: s(0, 0, 0, leg, front, leg) },
    { role: "leg", name: "Front leg 2", kind: "panel", stock: "lumber-2x2-8", box: s(W - leg, 0, 0, leg, front, leg) },
    { role: "leg", name: "Back leg 1", kind: "panel", stock: "lumber-2x2-8", box: s(0, 0, D - leg, leg, H - T, leg) },
    { role: "leg", name: "Back leg 2", kind: "panel", stock: "lumber-2x2-8", box: s(W - leg, 0, D - leg, leg, H - T, leg) },
    { role: "deck", name: "Deck", kind: "panel", stock: "plywood-3-4-4x8", box: s(0, front, 0, W, T, D), on: ["Front leg 1", "Front leg 2", "Back leg 1", "Back leg 2"] },
  ];
  return shell(spec, parts, ["deck", "leg"], { notes: ["The deck sits on short front legs and tall back legs, so it slopes up toward the back."] });
}

function aFrame(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = 0.75;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "leg", name: "Front leg 1", kind: "panel", stock: "lumber-1x4-8", box: s(0, 0, 0, T, H, T) },
    { role: "leg", name: "Front leg 2", kind: "panel", stock: "lumber-1x4-8", box: s(W - T, 0, 0, T, H, T) },
    { role: "leg", name: "Back leg 1", kind: "panel", stock: "lumber-1x4-8", box: s(0, 0, D - T, T, H * 0.72, T) },
    { role: "leg", name: "Back leg 2", kind: "panel", stock: "lumber-1x4-8", box: s(W - T, 0, D - T, T, H * 0.72, T) },
    { role: "ledge", name: "Ledge", kind: "panel", stock: spec.stock, box: s(0, H * 0.28, 0, W, T, D), on: ["Front leg 1", "Front leg 2", "Back leg 1", "Back leg 2"] },
    { role: "rail", name: "Top rail", kind: "panel", stock: "lumber-1x4-8", box: s(0, H - T, 0, W, T, T), on: ["Front leg 1", "Front leg 2"] },
  ];
  return shell(spec, parts, ["leg", "ledge"]);
}

function barRail(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = 1.5;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const bars = 3;
  const parts: RecipePart[] = [
    { role: "post", name: "Left post", kind: "panel", stock: "lumber-2x2-8", box: s(0, 0, 0, T, H, T) },
    { role: "post", name: "Right post", kind: "panel", stock: "lumber-2x2-8", box: s(W - T, 0, 0, T, H, T) },
  ];
  for (let i = 0; i < bars; i++) {
    const y = H * (0.35 + i * 0.2);
    parts.push({ role: "bar", name: `Bar ${i + 1}`, kind: "panel", stock: "dowel-1-36", box: s(0, y, 0, W, T, T), on: ["Left post", "Right post"] });
  }
  return shell(spec, parts, ["post", "bar"]);
}

function firewood(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = 1.5;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "post", name: "Post 1", kind: "panel", stock: "lumber-2x4-8", box: s(0, 0, 0, T, H, T) },
    { role: "post", name: "Post 2", kind: "panel", stock: "lumber-2x4-8", box: s(W - T, 0, 0, T, H, T) },
    { role: "post", name: "Post 3", kind: "panel", stock: "lumber-2x4-8", box: s(0, 0, D - T, T, H, T) },
    { role: "post", name: "Post 4", kind: "panel", stock: "lumber-2x4-8", box: s(W - T, 0, D - T, T, H, T) },
    { role: "rail", name: "Left rail", kind: "panel", stock: "lumber-2x4-8", box: s(0, H * 0.25, T, T, T, D - 2 * T), on: ["Post 1", "Post 3"] },
    { role: "rail", name: "Right rail", kind: "panel", stock: "lumber-2x4-8", box: s(W - T, H * 0.25, T, T, T, D - 2 * T), on: ["Post 2", "Post 4"] },
    { role: "rail", name: "Top rail", kind: "panel", stock: "lumber-2x4-8", box: s(0, H - T, T, W, T, T), on: ["Post 1", "Post 2"] },
  ];
  return shell(spec, parts, ["post", "rail"]);
}

export function moveRecipe(spec: PartsSpec, prompt: string): Recipe | null {
  switch (moveOf(prompt)) {
    case "gable": return gable(spec);
    case "cold-frame": return coldFrame(spec);
    case "stairs": return stairs(spec);
    case "stool": return stool(spec);
    case "pergola": return pergola(spec);
    case "bed": return bed(spec, false);
    case "bunk": return bed(spec, true);
    case "cornhole": return cornhole(spec);
    case "a-frame": return aFrame(spec);
    case "bar-rail": return barRail(spec);
    case "firewood": return firewood(spec);
    default: return null;
  }
}
