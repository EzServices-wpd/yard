/**
 * Extra building moves for the experimental planner. Each one is a Recipe
 * the existing recipe compiler already checks, nests, prices, and draws.
 * Angles are the part layout (a high back, a sloped lid, a gable), not a new geometry engine.
 */
import { getCatalogItem } from "../catalog";
import { isOutdoorPrompt } from "../outdoor";
import type { Recipe, RecipePart } from "../recipes";
import type { PartsSpec } from "./schema";
import { laySlats } from "./slats";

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
  | "ladder"
  | "bar-rail"
  | "wall-bar"
  | "firewood"
  | "hive"
  | "phone"
  | "counter"
  | "sorter"
  | "swing"
  | "bike"
  | "peg-rail";

const SHAPED = /\b(?:rockets?|launchers?|marshmallow|ferris|eiffel|taj mahal|roller coasters?|candles?|napkins?|catapults?|beehives?|bee hives?)\b/i;

export function shapedNoun(prompt: string): boolean {
  return SHAPED.test(prompt) && !moveOf(prompt);
}

export function moveOf(prompt: string): Move | null {
  const p = prompt.toLowerCase();
  if (/cold frame/.test(p)) return "cold-frame";
  if (/phone stand/.test(p)) return "phone";
  if (/lemonade stand|counter stand/.test(p)) return "counter";
  if (/laundry/.test(p)) return "sorter";
  if (/\bswings?\b/.test(p)) return "swing";
  if (/bike storage|bicycle storage/.test(p)) return "bike";
  if (/pot rack|fishing rod|rod holder|coat peg/.test(p)) return "peg-rail";
  if (/beehive|bee hive|hive body/.test(p)) return "hive";
  if (/birdhouse|dog ?house|chicken coop|\bcoop\b|chicken tractor|playhouse/.test(p)) return "gable";
  if (/(?:towel|blanket|quilt) ladder/.test(p)) return "ladder";
  if (/deck stair|step ladder|two-step|step stool|\bstairs?\b/.test(p)) return "stairs";
  if (/bar stool|barstool|\bstool\b/.test(p) && !/step stool|two-step/.test(p)) return "stool";
  if (/pergola|\barbor\b/.test(p)) return "pergola";
  if (/\bbunk\b/.test(p)) return "bunk";
  if (/\bbed\b/.test(p) && !/dog bed|flower bed|seed bed|bedside/.test(p)) return "bed";
  if (/cornhole/.test(p)) return "cornhole";
  if (/guitar stand|\beasel\b/.test(p)) return "a-frame";
  if (/firewood/.test(p)) return "firewood";
  if (/towel bar|quilt bar|blanket bar/.test(p) || (/wall/.test(p) && /towel|quilt|blanket/.test(p))) return "wall-bar";
  if (/towel|quilt|blanket/.test(p) && /rack|rail|ladder/.test(p)) return "bar-rail";
  return null;
}

/** Real board or sheet section. A 4x4 is 3.5 by 3.5. A sheet's face is its thickness. */
export function moveSection(id: string): { thick: number; face: number; length: number } {
  const item = getCatalogItem(id);
  if (!item) return { thick: 0.75, face: 0.75, length: 96 };
  if (item.formFactor === "sheet") {
    const t = item.dims.thickness ?? 0.75;
    return { thick: t, face: t, length: item.dims.length ?? 96 };
  }
  const a = item.dims.height ?? item.dims.thickness ?? 0.75;
  const b = item.dims.width ?? a;
  return { thick: Math.min(a, b), face: Math.max(a, b), length: item.dims.length ?? 96 };
}

export function judgeHints(prompt: string): string {
  const lines = ["A simple honest version of the object counts. It does not need hardware the person did not name."];
  if (/bench/i.test(prompt)) lines.push("A bench needs a seat.");
  if (/pergola|arbor/i.test(prompt)) lines.push("A pergola or arbor is posts and rafters or slats, not a solid roof.");
  if (/firewood/i.test(prompt)) lines.push("A firewood rack is an open frame, not a closed box.");
  if (/birdhouse|dog house|coop|playhouse|chicken tractor/i.test(prompt)) lines.push("This needs walls, a floor, a roof, and an entrance opening.");
  if (/cold frame/i.test(prompt)) lines.push("A cold frame has no floor and a sloped lid.");
  if (/stair|ladder|step stool/i.test(prompt)) lines.push("This needs stringers and treads or rungs.");
  if (/\bstool\b/i.test(prompt)) lines.push("A stool needs a seat, legs, and stretchers.");
  if (/\bbed\b|\bbunk\b/i.test(prompt)) lines.push("A bed needs rails, slats, and a headboard. A bunk stacks two frames and adds a ladder and a guard.");
  if (/towel bar|quilt bar/i.test(prompt)) lines.push("A towel bar is bars on a wall, not a rack standing on the floor.");
  else if (/towel|quilt/i.test(prompt)) lines.push("A towel or quilt rack is posts and bars, unless the person said it hangs on a wall.");
  if (/cornhole/i.test(prompt)) lines.push("Cornhole is two boards, each with a 6 inch hole.");
  if (/beehive|bee hive|hive body/i.test(prompt)) lines.push("A hive body is four walls, open on the top and the bottom, not a stack of frames.");
  if (/banquette/i.test(prompt)) lines.push("A banquette has a back.");
  return lines.join(" ");
}

function share(size: PartsSpec["size"], x: number, y: number, z: number, w: number, h: number, d: number): RecipePart["box"] {
  const clamp = (n: number, hi: number) => Math.min(Math.max(n / hi, 0), 1);
  const box: RecipePart["box"] = [clamp(x, size.width), clamp(y, size.height), clamp(z, size.depth), clamp(w, size.width), clamp(h, size.height), clamp(d, size.depth)];
  const axis = [size.width, size.height, size.depth];
  for (let i = 0; i < 3; i++) {
    const minShare = Math.min(0.5, (1 / 8) / Math.max(axis[i], 1 / 8));
    if (box[i] + box[i + 3] > 1) box[i + 3] = Math.max(minShare, 1 - box[i]);
    if (box[i + 3] * axis[i] < 1 / 16) box[i + 3] = Math.min(1 - box[i], minShare);
  }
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

const SKIN = "plywood-3-4-4x8";

type Share = (x: number, y: number, z: number, w: number, h: number, d: number) => RecipePart["box"];

/** A lumber panel whose face is wider than 24 inches becomes slats. A wall is sliced on the horizontal so each board stands on the floor. */
function boardOrSlats(s: Share, role: string, name: string, x: number, y: number, z: number, w: number, h: number, d: number, stock: string, on: string[]): RecipePart[] {
  const one = (): RecipePart => ({ role, name, kind: "panel", stock, box: s(x, y, z, w, h, d), ...(on.length ? { on } : {}) });
  if (!stock.startsWith("lumber-")) return [one()];
  const flat = h <= w && h <= d;
  const boards = laySlats({ x, y, z, w, h, d }, moveSection(stock).face, flat ? "sides" : "floor");
  if (boards.length === 1) return [one()];
  return boards.map((board, i) => ({
    role,
    name: `${name} slat ${i + 1}`,
    kind: "panel" as const,
    stock,
    box: s(board.x, board.y, board.z, board.w, board.h, board.d),
    ...(on.length ? { on } : {}),
  }));
}

const BIN_WORD: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6 };

/** "3 bin" is three openings, so the frame needs two dividers. Bare bins are two. */
export function binCount(prompt: string): number | null {
  const match = prompt.match(/\b(\d+|two|three|four|five|six)\s*-?\s*bins?\b/i);
  if (match) {
    const n = /^\d+$/.test(match[1]) ? Number(match[1]) : BIN_WORD[match[1].toLowerCase()];
    return n >= 2 && n <= 8 ? n : null;
  }
  if (/sorter/i.test(prompt) || (/laundry/i.test(prompt) && /bin/i.test(prompt))) return 2;
  return null;
}

function gable(spec: PartsSpec, prompt: string): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const skin = isOutdoorPrompt(prompt) ? "lumber-2x6-8" : SKIN;
  const T = moveSection(skin).thick;
  const eave = Math.max(H * 0.55, T * 4);
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const opening = Math.min(W * 0.45, Math.max(T * 4, W - 4 * T));
  const jamb = (W - opening) / 2;
  const doorH = Math.max(T * 2, eave * 0.62);
  const parts: RecipePart[] = [
    ...boardOrSlats(s, "floor", "Floor", 0, 0, 0, W, T, D, skin, []),
    ...boardOrSlats(s, "wall", "Left wall", 0, 0, 0, T, eave, D, skin, []),
    ...boardOrSlats(s, "wall", "Right wall", W - T, 0, 0, T, eave, D, skin, []),
    ...boardOrSlats(s, "wall", "Back wall", T, 0, 0, W - 2 * T, eave, T, skin, []),
    { role: "jamb", name: "Left jamb", kind: "panel", stock: skin, box: s(0, 0, D - T, jamb, doorH, T) },
    { role: "jamb", name: "Right jamb", kind: "panel", stock: skin, box: s(W - jamb, 0, D - T, jamb, doorH, T) },
    { role: "header", name: "Door header", kind: "panel", stock: skin, box: s(0, doorH, D - T, W, Math.max(T, eave - doorH), T), on: ["Left jamb", "Right jamb"] },
  ];
  parts.push(
    ...boardOrSlats(s, "roof", "Left roof", 0, eave - T, 0, W / 2 + T / 2, T, D, SKIN, parts.filter((part) => part.name.startsWith("Left wall")).map((part) => part.name)),
    ...boardOrSlats(s, "roof", "Right roof", W / 2 - T / 2, eave - T, 0, W / 2 + T / 2, T, D, SKIN, parts.filter((part) => part.name.startsWith("Right wall")).map((part) => part.name)),
  );
  if (/\b(?:mesh|hardware cloth|chicken wire|wire cloth)\b/i.test(prompt)) {
    parts.push({ role: "mesh", name: "Mesh", kind: "panel", stock: skin, box: s(jamb, T, D - T, opening, Math.max(T, doorH - T), T), on: ["Left jamb", "Right jamb"] });
  }
  return shell({ ...spec, stock: skin, title: spec.title || "Gable" }, parts, ["floor", "wall", "roof"], { outdoor: isOutdoorPrompt(prompt) });
}

function coldFrame(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = moveSection(SKIN).thick;
  const frontH = Math.max(H * 0.45, T * 3);
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "wall", name: "Left wall", kind: "panel", stock: SKIN, box: s(0, 0, 0, T, H, D) },
    { role: "wall", name: "Right wall", kind: "panel", stock: SKIN, box: s(W - T, 0, 0, T, H, D) },
    { role: "wall", name: "Back wall", kind: "panel", stock: SKIN, box: s(T, 0, 0, W - 2 * T, H, T) },
    { role: "wall", name: "Front wall", kind: "panel", stock: SKIN, box: s(T, 0, D - T, W - 2 * T, frontH, T) },
    { role: "lid", name: "Lid", kind: "panel", stock: SKIN, box: s(0, frontH, 0, W, T, D), on: ["Front wall", "Back wall"] },
  ];
  return shell({ ...spec, stock: SKIN, title: "Cold frame" }, parts, ["wall", "lid"], { moving: [{ part: "Lid", motion: "hinge" }] });
}

const STEP_WORD: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };

/** "3 step" or "two-step" is the tread count. The rise then comes from the typed height. */
export function typedStepCount(prompt: string): number | null {
  if (/\btwo[-\s]?step\b/i.test(prompt)) return 2;
  const match = prompt.match(/\b(\d+|two|three|four|five|six|seven|eight)\s*-?\s*steps?\b/i);
  if (!match) return null;
  const n = /^\d+$/.test(match[1]) ? Number(match[1]) : STEP_WORD[match[1].toLowerCase()];
  return n >= 2 && n <= 16 ? n : null;
}

function stairs(spec: PartsSpec, prompt = ""): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const board = moveSection("lumber-2x12-8");
  const hanger = moveSection("lumber-2x4-8");
  const treadT = moveSection(SKIN).thick;
  const typedSteps = typedStepCount(prompt);
  const n = typedSteps ?? Math.max(2, Math.ceil(Math.max(H - treadT, 1) / 7.75));
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const runLen = Math.min(D, board.length);
  const parts: RecipePart[] = [
    { role: "stringer", name: "Left stringer", kind: "member", stock: "lumber-2x12-8", box: s(0, 0, 0, board.thick, board.face, runLen) },
    { role: "stringer", name: "Right stringer", kind: "member", stock: "lumber-2x12-8", box: s(W - board.thick, 0, 0, board.thick, board.face, runLen) },
  ];
  const rise = (H - treadT) / n;
  const run = (D - board.thick) / n;
  for (let i = 0; i < n; i++) {
    const y = rise * (i + 1);
    const z = run * i;
    parts.push(
      { role: "hanger", name: `Left hanger ${i + 1}`, kind: "member", stock: "lumber-2x4-8", box: s(0, 0, z, hanger.thick, y, hanger.face), on: ["Left stringer"] },
      { role: "hanger", name: `Right hanger ${i + 1}`, kind: "member", stock: "lumber-2x4-8", box: s(W - hanger.thick, 0, z, hanger.thick, y, hanger.face), on: ["Right stringer"] },
      { role: "tread", name: `Tread ${i + 1}`, kind: "panel", stock: SKIN, box: s(board.thick, y, z, W - 2 * board.thick, treadT, Math.max(run, treadT)), on: [`Left hanger ${i + 1}`, `Right hanger ${i + 1}`] },
    );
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

function runsOf(total: number, limit: number): [number, number][] {
  if (total <= limit + 0.01) return [[0, total]];
  const count = Math.ceil(total / limit);
  const step = (total - 6) / count;
  const out: [number, number][] = [];
  for (let i = 0; i < count; i++) out.push([i * step, Math.min(total, i * step + step + 6)]);
  return out;
}

function pergola(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const post = moveSection("lumber-4x4-8");
  const beam = moveSection("lumber-2x6-8");
  const rafter = moveSection("lumber-2x4-8");
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const beamY = Math.max(0, H - beam.face);
  const parts: RecipePart[] = [
    { role: "post", name: "Post 1", kind: "member", stock: "lumber-4x4-8", box: s(0, 0, 0, post.thick, beamY, post.face) },
    { role: "post", name: "Post 2", kind: "member", stock: "lumber-4x4-8", box: s(W - post.thick, 0, 0, post.thick, beamY, post.face) },
    { role: "post", name: "Post 3", kind: "member", stock: "lumber-4x4-8", box: s(0, 0, D - post.face, post.thick, beamY, post.face) },
    { role: "post", name: "Post 4", kind: "member", stock: "lumber-4x4-8", box: s(W - post.thick, 0, D - post.face, post.thick, beamY, post.face) },
  ];
  const beamRuns = runsOf(W, beam.length);
  beamRuns.forEach(([x0, x1], i) => {
    const onFront = [x0 < post.thick ? "Post 1" : "", x1 > W - post.thick ? "Post 2" : ""].filter(Boolean);
    const onBack = [x0 < post.thick ? "Post 3" : "", x1 > W - post.thick ? "Post 4" : ""].filter(Boolean);
    if (!onFront.length && i > 0) onFront.push(beamRuns.length === 1 ? "Post 1" : `Front beam run 1`);
    if (!onBack.length && i > 0) onBack.push(`Back beam run 1`);
    const suffix = beamRuns.length === 1 ? "" : ` run ${i + 1}`;
    parts.push(
      { role: "beam", name: `Front beam${suffix}`, kind: "member", stock: "lumber-2x6-8", box: s(x0, beamY, 0, x1 - x0, beam.face, beam.thick), on: onFront },
      { role: "beam", name: `Back beam${suffix}`, kind: "member", stock: "lumber-2x6-8", box: s(x0, beamY, D - beam.thick, x1 - x0, beam.face, beam.thick), on: onBack },
    );
  });
  const n = 5;
  const gap = (W - n * rafter.thick) / (n + 1);
  const runs = runsOf(D, rafter.length);
  const fronts = parts.filter((part) => part.name.startsWith("Front beam")).map((part) => part.name);
  const backs = parts.filter((part) => part.name.startsWith("Back beam")).map((part) => part.name);
  for (let i = 0; i < n; i++) {
    const x = gap * (i + 1) + rafter.thick * i;
    runs.forEach(([z0, z1], j) => {
      const name = runs.length === 1 ? `Rafter ${i + 1}` : `Rafter ${i + 1} run ${j + 1}`;
      parts.push({ role: "rafter", name, kind: "member", stock: "lumber-2x4-8", box: s(x, H - rafter.face, z0, rafter.thick, rafter.face, z1 - z0), on: [...fronts, ...backs] });
    });
  }
  return shell(spec, parts, ["post", "beam", "rafter"]);
}

function bed(spec: PartsSpec, bunk: boolean, prompt = ""): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const post = moveSection("lumber-4x4-8");
  const rail = moveSection("lumber-2x4-8");
  const slat = moveSection("lumber-1x4-8");
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const railY = bunk ? H * 0.28 : H * 0.35;
  const parts: RecipePart[] = [
    { role: "post", name: "Post 1", kind: "member", stock: "lumber-4x4-8", box: s(0, 0, 0, post.thick, H, post.face) },
    { role: "post", name: "Post 2", kind: "member", stock: "lumber-4x4-8", box: s(W - post.thick, 0, 0, post.thick, H, post.face) },
    { role: "post", name: "Post 3", kind: "member", stock: "lumber-4x4-8", box: s(0, 0, D - post.face, post.thick, H, post.face) },
    { role: "post", name: "Post 4", kind: "member", stock: "lumber-4x4-8", box: s(W - post.thick, 0, D - post.face, post.thick, H, post.face) },
    { role: "rail", name: "Left rail", kind: "member", stock: "lumber-2x4-8", box: s(0, railY, post.face, rail.thick, rail.face, Math.max(rail.face, D - 2 * post.face)), on: ["Post 1", "Post 3"] },
    { role: "rail", name: "Right rail", kind: "member", stock: "lumber-2x4-8", box: s(W - rail.thick, railY, post.face, rail.thick, rail.face, Math.max(rail.face, D - 2 * post.face)), on: ["Post 2", "Post 4"] },
    { role: "headboard", name: "Headboard", kind: "panel", stock: SKIN, box: s(0, railY, 0, W, H - railY, moveSection(SKIN).thick), on: ["Post 1", "Post 2"] },
    { role: "footboard", name: "Footboard", kind: "panel", stock: SKIN, box: s(0, railY, D - moveSection(SKIN).thick, W, Math.max(rail.face, (H - railY) * 0.45), moveSection(SKIN).thick), on: ["Post 3", "Post 4"] },
  ];
  const pitch = 3.5;
  const span = Math.max(pitch, D - 2 * post.face);
  const slats = Math.max(3, Math.floor(span / pitch));
  const step = span / slats;
  for (let i = 0; i < slats; i++) {
    const z = post.face + step * i + Math.max(0, (step - slat.face) / 2);
    parts.push({ role: "slat", name: `Slat ${i + 1}`, kind: "member", stock: "lumber-1x4-8", box: s(0, railY + rail.face - slat.thick, z, W, slat.thick, Math.min(slat.face, step)), on: ["Left rail", "Right rail"] });
  }
  if (bunk) {
    const y = H * 0.62;
    parts.push(
      { role: "rail", name: "Upper left rail", kind: "member", stock: "lumber-2x4-8", box: s(0, y, post.face, rail.thick, rail.face, Math.max(rail.face, D - 2 * post.face)), on: ["Post 1", "Post 3"] },
      { role: "rail", name: "Upper right rail", kind: "member", stock: "lumber-2x4-8", box: s(W - rail.thick, y, post.face, rail.thick, rail.face, Math.max(rail.face, D - 2 * post.face)), on: ["Post 2", "Post 4"] },
      { role: "guard", name: "Guard rail", kind: "member", stock: "lumber-2x4-8", box: s(0, y + rail.face, 0, rail.thick, rail.face, Math.max(rail.face, D * 0.6)), on: ["Post 1"] },
      { role: "stringer", name: "Ladder stringer", kind: "member", stock: "lumber-2x4-8", box: s(W - rail.thick * 2, 0, D - post.face, rail.thick, y, rail.face), on: ["Post 4"] },
      { role: "tread", name: "Ladder tread 1", kind: "member", stock: "lumber-2x4-8", box: s(W - rail.thick * 2, y * 0.33, D - post.face, rail.thick * 2, rail.thick, rail.face), on: ["Ladder stringer", "Post 4"] },
      { role: "tread", name: "Ladder tread 2", kind: "member", stock: "lumber-2x4-8", box: s(W - rail.thick * 2, y * 0.66, D - post.face, rail.thick * 2, rail.thick, rail.face), on: ["Ladder stringer", "Post 4"] },
    );
  }
  if (!bunk && /\bdrawers?\b/i.test(prompt)) {
    const n = Math.max(1, Math.min(6, (prompt.match(/\b(\d+)\s+drawers?\b/i) ? Number(prompt.match(/\b(\d+)\s+drawers?\b/i)![1]) : 2)));
    const row = Math.min(6, (H * 0.45) / n);
    for (let i = 0; i < n; i++) {
      parts.push({
        role: "drawer",
        name: `Drawer ${i + 1}`,
        kind: "panel",
        stock: SKIN,
        box: s(post.thick, row * i, D - post.face - moveSection(SKIN).thick, W - 2 * post.thick, Math.max(row - 0.25, moveSection(SKIN).thick), moveSection(SKIN).thick),
        on: ["Post 2", "Post 4"],
      });
    }
  }
  return shell(spec, parts, ["rail", "slat", "headboard"]);
}

function cornhole(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = 0.75;
  const leg = 1.5;
  const backH = H;
  const front = Math.min(Math.max(backH * 0.35, T * 2), Math.max(T * 2, backH - T));
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "leg", name: "Front leg 1", kind: "panel", stock: "lumber-2x2-8", box: s(0, 0, 0, leg, front, leg) },
    { role: "leg", name: "Front leg 2", kind: "panel", stock: "lumber-2x2-8", box: s(W - leg, 0, 0, leg, front, leg) },
    { role: "leg", name: "Back leg 1", kind: "panel", stock: "lumber-2x2-8", box: s(0, 0, D - leg, leg, backH, leg) },
    { role: "leg", name: "Back leg 2", kind: "panel", stock: "lumber-2x2-8", box: s(W - leg, 0, D - leg, leg, backH, leg) },
    { role: "deck", name: "Deck", kind: "panel", stock: "plywood-3-4-4x8", box: s(0, front, 0, W, T, D), on: ["Front leg 1", "Front leg 2", "Back leg 1", "Back leg 2"], holes: { count: 1, dia: 6 } },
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
    { role: "ledge", name: "Ledge", kind: "panel", stock: ledgeStock(spec.stock, W, D), box: s(0, H * 0.28, 0, W, T, D), on: ["Front leg 1", "Front leg 2", "Back leg 1", "Back leg 2"] },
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

function ledgeStock(stock: string, width: number, depth: number): string {
  if (!stock.startsWith("lumber-")) return stock;
  const section = moveSection(stock);
  if (width > section.face + 0.25 && depth > section.face + 0.25) return SKIN;
  return stock;
}

function ladder(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const rail = moveSection("lumber-2x4-8");
  const rung = moveSection("lumber-1x4-8");
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "rail", name: "Left rail", kind: "member", stock: "lumber-2x4-8", box: s(0, 0, 0, rail.thick, H, rail.face) },
    { role: "rail", name: "Right rail", kind: "member", stock: "lumber-2x4-8", box: s(W - rail.thick, 0, 0, rail.thick, H, rail.face) },
  ];
  const n = Math.max(2, Math.floor(H / 12));
  for (let i = 0; i < n; i++) {
    const y = (H * (i + 1)) / (n + 1);
    parts.push({ role: "rung", name: `Rung ${i + 1}`, kind: "member", stock: "lumber-1x4-8", box: s(0, y, 0, W, rung.thick, rung.face), on: ["Left rail", "Right rail"] });
  }
  return shell(spec, parts, ["rail", "rung"]);
}

function phoneStand(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = moveSection(SKIN).thick;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "lip", name: "Lip", kind: "panel", stock: SKIN, box: s(0, 0, 0, W, T, D) },
    { role: "back", name: "Back", kind: "panel", stock: SKIN, box: s(0, T, 0, W, Math.max(T, H - T), T), on: ["Lip"] },
    { role: "brace", name: "Brace", kind: "panel", stock: SKIN, box: s(0, T, D - T, W, T, T), on: ["Lip"] },
  ];
  return shell({ ...spec, stock: SKIN }, parts, ["back", "lip"]);
}

function counterStand(spec: PartsSpec): Recipe {
  const size = spec.size;
  const height = spec.size.height >= 30 && spec.size.height <= 42 ? spec.size.height : 36;
  const sized = { ...spec, size: { ...size, height } };
  const { width: W, depth: D } = size;
  const H = height;
  const T = moveSection(SKIN).thick;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(sized.size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "front", name: "Front", kind: "panel", stock: SKIN, box: s(0, 0, D - T, W, H - T, T) },
    { role: "back", name: "Back", kind: "panel", stock: SKIN, box: s(0, 0, 0, W, H - T, T) },
    { role: "top", name: "Top", kind: "panel", stock: SKIN, box: s(0, H - T, 0, W, T, D), on: ["Front", "Back"] },
  ];
  return shell({ ...sized, stock: SKIN }, parts, ["front", "top"]);
}

function sorter(spec: PartsSpec, prompt = ""): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const post = moveSection("lumber-2x2-8");
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const bins = binCount(prompt) ?? 2;
  const dividers = bins - 1;
  const parts: RecipePart[] = [
    { role: "post", name: "Post 1", kind: "member", stock: "lumber-2x2-8", box: s(0, 0, 0, post.thick, H, post.face) },
    { role: "post", name: "Post 2", kind: "member", stock: "lumber-2x2-8", box: s(W - post.thick, 0, 0, post.thick, H, post.face) },
    { role: "post", name: "Post 3", kind: "member", stock: "lumber-2x2-8", box: s(0, 0, D - post.face, post.thick, H, post.face) },
    { role: "post", name: "Post 4", kind: "member", stock: "lumber-2x2-8", box: s(W - post.thick, 0, D - post.face, post.thick, H, post.face) },
  ];
  for (let i = 0; i < dividers; i++) {
    const x = ((i + 1) * W) / bins - 0.375;
    parts.push({ role: "divider", name: dividers === 1 ? "Divider" : `Divider ${i + 1}`, kind: "panel", stock: SKIN, box: s(x, 0, 0, 0.75, H, D) });
  }
  return shell(spec, parts, ["post", "divider"], { notes: ["Open bins in a frame. No front wall."] });
}

function swing(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = 0.75;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const seatY = Math.max(T * 2, H * 0.45);
  const parts: RecipePart[] = [
    { role: "hanger", name: "Left rope", kind: "panel", stock: "lumber-1x2-8", box: s(0, 0, 0, T, H, T) },
    { role: "hanger", name: "Right rope", kind: "panel", stock: "lumber-1x2-8", box: s(W - T, 0, 0, T, H, T) },
    { role: "seat", name: "Seat", kind: "panel", stock: SKIN, box: s(0, seatY, 0, W, T, D), on: ["Left rope", "Right rope"] },
    { role: "back", name: "Back", kind: "panel", stock: SKIN, box: s(0, seatY, 0, W, Math.max(T, H - seatY - T), T), on: ["Seat", "Left rope", "Right rope"] },
    { role: "arm", name: "Left arm", kind: "panel", stock: "lumber-1x4-8", box: s(0, seatY + T, T, T, T, Math.max(T, D - T)), on: ["Seat", "Left rope"] },
    { role: "arm", name: "Right arm", kind: "panel", stock: "lumber-1x4-8", box: s(W - T, seatY + T, T, T, T, Math.max(T, D - T)), on: ["Seat", "Right rope"] },
  ];
  return shell(spec, parts, ["seat", "back", "hanger"]);
}

function bikeBay(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = moveSection(SKIN).thick;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const pegs = 2;
  const parts: RecipePart[] = [
    { role: "side", name: "Left side", kind: "panel", stock: SKIN, box: s(0, 0, 0, T, H, D) },
    { role: "side", name: "Right side", kind: "panel", stock: SKIN, box: s(W - T, 0, 0, T, H, D) },
    { role: "back", name: "Back", kind: "panel", stock: SKIN, box: s(T, 0, 0, W - 2 * T, H, T), on: ["Left side", "Right side"] },
    { role: "floor", name: "Floor", kind: "panel", stock: SKIN, box: s(T, 0, T, W - 2 * T, T, D - T), on: ["Left side", "Right side"] },
    { role: "rail", name: "Peg rail", kind: "panel", stock: "lumber-1x4-8", box: s(T, H * 0.55, T, W - 2 * T, 1.5, 0.75), on: ["Left side", "Right side"] },
  ];
  for (let i = 0; i < pegs; i++) {
    const x = T + ((i + 0.5) * (W - 2 * T)) / pegs;
    parts.push({ role: "peg", name: `Peg ${i + 1}`, kind: "panel", stock: "lumber-1x2-8", box: s(x, H * 0.55 - 2, T, 0.75, 2, 0.75), on: ["Peg rail"] });
  }
  return shell(spec, parts, ["side", "rail", "peg"], { notes: ["An open bay. Hooks on a rail, no interior shelves."] });
}

function pegRail(spec: PartsSpec, prompt: string): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const overhead = /pot|rod|fishing/i.test(prompt);
  const pegLen = /coat/i.test(prompt) ? 3.5 : 2;
  const n = Math.max(2, spec.hooks || 4);
  const T = 0.75;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const railY = overhead ? Math.max(pegLen, H - T) : 0;
  const parts: RecipePart[] = overhead
    ? [
        { role: "hanger", name: "Left hanger", kind: "panel", stock: "lumber-1x4-8", box: s(0, 0, 0, T, railY, T) },
        { role: "hanger", name: "Right hanger", kind: "panel", stock: "lumber-1x4-8", box: s(W - T, 0, 0, T, railY, T) },
        { role: "rail", name: "Overhead rail", kind: "panel", stock: "lumber-1x4-8", box: s(0, railY, 0, W, T, Math.min(D, 1.5)), on: ["Left hanger", "Right hanger"] },
      ]
    : [{ role: "rail", name: "Peg rail", kind: "panel", stock: "lumber-1x4-8", box: s(0, 0, 0, W, Math.min(H, 3.5), Math.min(D, 1.5)) }];
  const railName = parts[parts.length - 1].name;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * W) / n - 0.375;
    const box = overhead
      ? s(x, railY - pegLen + 0.25, 0, 0.75, pegLen, 0.75)
      : s(x, 0.5, Math.min(D, 1.5), 0.75, 0.75, Math.min(pegLen, Math.max(2, D - 1.5)));
    parts.push({ role: "peg", name: `Peg ${i + 1}`, kind: "panel", stock: "lumber-1x2-8", box, on: [railName] });
  }
  return shell({ ...spec, title: overhead ? "Overhead rail" : "Peg rail" }, parts, ["rail", "peg"], overhead ? {} : { wall: true });
}

function hive(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const T = moveSection(SKIN).thick;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "wall", name: "Left wall", kind: "panel", stock: SKIN, box: s(0, 0, 0, T, H, D) },
    { role: "wall", name: "Right wall", kind: "panel", stock: SKIN, box: s(W - T, 0, 0, T, H, D) },
    { role: "wall", name: "Back wall", kind: "panel", stock: SKIN, box: s(T, 0, 0, W - 2 * T, H, T) },
    { role: "wall", name: "Front wall", kind: "panel", stock: SKIN, box: s(T, 0, D - T, W - 2 * T, H, T) },
  ];
  return shell({ ...spec, stock: SKIN }, parts, ["wall"], { notes: ["Four walls. Open on the top and the bottom."] });
}

function wallBar(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const board = moveSection(SKIN);
  const bar = moveSection("dowel-1-36");
  const T = board.thick;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "board", name: "Board", kind: "panel", stock: SKIN, box: s(0, 0, 0, W, H, T) },
  ];
  for (let i = 0; i < 2; i++) {
    const y = H * (0.4 + i * 0.25);
    parts.push({ role: "bar", name: `Bar ${i + 1}`, kind: "panel", stock: "dowel-1-36", box: s(T, y, T, W - 2 * T, bar.thick || 1, Math.min(D - T, 1)), on: ["Board"] });
  }
  return shell(spec, parts, ["board", "bar"], { wall: true });
}

function firewood(spec: PartsSpec): Recipe {
  const size = spec.size;
  const { width: W, height: H, depth: D } = size;
  const board = moveSection("lumber-2x4-8");
  const T = board.thick;
  const face = board.face;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "post", name: "Post 1", kind: "member", stock: "lumber-2x4-8", box: s(0, 0, 0, T, H, face) },
    { role: "post", name: "Post 2", kind: "member", stock: "lumber-2x4-8", box: s(W - T, 0, 0, T, H, face) },
    { role: "post", name: "Post 3", kind: "member", stock: "lumber-2x4-8", box: s(0, 0, D - face, T, H, face) },
    { role: "post", name: "Post 4", kind: "member", stock: "lumber-2x4-8", box: s(W - T, 0, D - face, T, H, face) },
    { role: "rail", name: "Base rail", kind: "member", stock: "lumber-2x4-8", box: s(0, 0, 0, W, T, T), on: ["Post 1", "Post 2"] },
    { role: "rail", name: "Left rail", kind: "panel", stock: "lumber-2x4-8", box: s(0, H * 0.25, T, T, T, D - 2 * T), on: ["Post 1", "Post 3"] },
    { role: "rail", name: "Right rail", kind: "panel", stock: "lumber-2x4-8", box: s(W - T, H * 0.25, T, T, T, D - 2 * T), on: ["Post 2", "Post 4"] },
    { role: "rail", name: "Top rail", kind: "panel", stock: "lumber-2x4-8", box: s(0, H - T, T, W, T, T), on: ["Post 1", "Post 2"] },
  ];
  return shell(spec, parts, ["post", "rail"]);
}

export function moveRecipe(spec: PartsSpec, prompt: string): Recipe | null {
  switch (moveOf(prompt)) {
    case "gable": return gable(spec, prompt);
    case "cold-frame": return coldFrame(spec);
    case "stairs": return stairs(spec, prompt);
    case "ladder": return ladder(spec);
    case "stool": return stool(spec);
    case "pergola": return pergola(spec);
    case "bed": return bed(spec, false, prompt);
    case "bunk": return bed(spec, true);
    case "cornhole": return cornhole(spec);
    case "a-frame": return aFrame(spec);
    case "bar-rail": return barRail(spec);
    case "wall-bar": return wallBar(spec);
    case "firewood": return firewood(spec);
    case "hive": return hive(spec);
    case "phone": return phoneStand(spec);
    case "counter": return counterStand(spec);
    case "sorter": return sorter(spec, prompt);
    case "swing": return swing(spec);
    case "bike": return bikeBay(spec);
    case "peg-rail": return pegRail(spec, prompt);
    default: return null;
  }
}
