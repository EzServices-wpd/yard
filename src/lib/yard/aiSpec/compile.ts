/**
 * Compile a parts spec into a representation the engine already builds.
 *
 * Named templates become a FittedSpec and go through `buildFitted` (the family
 * builders: carcass, shelves, doors, drawers, tables, legs and aprons).
 * `custom` becomes a Recipe of box shares computed here, then `buildRecipe`,
 * the same compiler saved recipes use. The model never supplies a length.
 *
 * Off the live path. `generateFromPrompt` does not call this.
 */
import { ROLLING } from "../casterParts";
import { getCatalogItem } from "../catalog";
import { buildSpec } from "../spec";
import { withCasters } from "../typedModifiers";
import type { HouseAffordance, HouseFamily } from "../family";
import { buildFitted } from "../fittedBuild";
import { namedLumberFromPrompt } from "../namedLumberSpecies";
import { speciesOfBoardLabel } from "../speciesPrice";
import { isOutdoorPrompt } from "../outdoor";
import { detectMaterial } from "../promptHelpers";
import { buildRecipe } from "../recipeBuild";
import { buildPlan } from "../report";
import type { Recipe, RecipePart } from "../recipes";
import { allowSpanIn, SPAN_TOL } from "../spanCheck";
import type { BuildPlan, FittedProgram, FittedSpec, YardProject } from "../types";
import { binCount, moveOf, moveRecipe, shapedNoun } from "./moves";
import { laySlats } from "./slats";
import { STOCKS, type PartsSpec } from "./schema";
import { typedSizes } from "../../../../scripts/eval-gate-typed";

/** A plinth is at least this tall. A half-inch leftover is not a leg. */
export const MIN_LEG = 4;

/** Framing the catalog already sells for outdoor structure. The 4x4 is the pressure-treated post. */
export const OUTDOOR_BOARD = "lumber-2x6-8" as const;
export const OUTDOOR_POST = "lumber-4x4-8" as const;

type Template = Exclude<PartsSpec["template"], "custom">;

const FAMILY: Record<Template, { program: FittedProgram; family: HouseFamily; affordances: HouseAffordance[]; noun: string; rod?: boolean }> = {
  bookcase: { program: "bookcase", family: "floor-carcase", affordances: [], noun: "bookcase" },
  cabinet: { program: "storage", family: "floor-carcase", affordances: ["door"], noun: "cabinet" },
  "wall-cabinet": { program: "storage", family: "hung-cabinet", affordances: ["door"], noun: "wall cabinet" },
  closet: { program: "closet", family: "floor-carcase", affordances: ["hanging-rods"], noun: "closet", rod: true },
  wardrobe: { program: "wardrobe", family: "floor-carcase", affordances: ["door", "hanging-rods"], noun: "wardrobe", rod: true },
  desk: { program: "desk", family: "floor-carcase", affordances: ["drawers"], noun: "desk" },
  table: { program: "table", family: "table", affordances: [], noun: "table" },
  bench: { program: "bench", family: "seat", affordances: [], noun: "bench" },
  vanity: { program: "vanity", family: "floor-carcase", affordances: ["drawers", "door"], noun: "bathroom vanity" },
  media: { program: "media", family: "floor-carcase", affordances: [], noun: "media console" },
  storage: { program: "storage", family: "floor-carcase", affordances: [], noun: "storage cabinet" },
};

export type Compiled = {
  ok: true;
  via: "fitted" | "recipe";
  /** Prompt the family or recipe compiler actually read. Sizes are the spec's. */
  canonical: string;
  /** The spec after footprint, lid, caster, and stock normalization. The check reads this, not the model's raw object. */
  spec: PartsSpec;
  project: YardProject;
  plan: BuildPlan;
  recipe: Recipe | null;
};

export type CompileFailure = { ok: false; error: string };

/** Inches, from the catalog. Sheet goods use thickness. A board uses its smaller face. */
export function stockThickness(id: string): number {
  const section = stockSection(id);
  return section.thick;
}

/** The real cross-section. A 2x4 is 1.5 by 3.5. A sheet's face is its thickness. */
export function stockSection(id: string): { thick: number; face: number } {
  const item = getCatalogItem(id);
  if (!item) return { thick: 0.75, face: 0.75 };
  if (item.formFactor === "sheet") {
    const t = item.dims.thickness ?? 0.75;
    return { thick: t, face: t };
  }
  const a = item.dims.height ?? item.dims.thickness ?? 0.75;
  const b = item.dims.width ?? a;
  return { thick: Math.min(a, b), face: Math.max(a, b) };
}

/**
 * Stock the person named (2x4, 1x10 pine, 1/2 plywood). A size triple such as
 * 36x12x72 is not a board, and a species alone is not a thickness.
 */
export function stockFromPrompt(prompt: string): PartsSpec["stock"] | null {
  const id = detectMaterial(prompt).id;
  if (!(STOCKS as readonly string[]).includes(id)) return null;
  const plywood = /\bply(?:wood)?\b/i.test(prompt);
  const board = prompt.match(/\b(\d)\s*x\s*(\d{1,2})(?!\d)/i);
  if (board) {
    const a = Number(board[1]);
    const b = Number(board[2]);
    if (a <= 4 && b <= 12) return id as PartsSpec["stock"];
  }
  return plywood ? (id as PartsSpec["stock"]) : null;
}

/** A free-form box is allowed for these nouns. A coop, swing, rocket, or candle is not a box. */
const BOX_LIKE = /\b(?:box(?:es)?|chest|bins?|crates?|cabinets?|cupboards?|bookcases?|bookshel(?:f|ves)|shelves|shelf|cubbies|cubby|organizers?|cadd(?:y|ies)|dressers?|nightstands?|sideboards?|credenzas?|hutches|hutch|vanit(?:y|ies)|wardrobes?|closets?|desks?|consoles?|planters?|sandbox|sand box|cold frames?|raised beds?|jewelry)\b/i;
const OPEN_BOX = /\b(?:planters?|sandbox|sand box|cold frames?|raised beds?|\bbins?\b|organizers?|trays?|cadd(?:y|ies))\b/i;

export function boxLikePrompt(prompt: string): boolean {
  return BOX_LIKE.test(prompt);
}

/** Decline only a free-form box standing in for a noun that is not a box and has no move. */
export function customBoxDeclined(spec: PartsSpec, prompt: string): boolean {
  if (spec.template !== "custom" || moveOf(prompt) || boxLikePrompt(prompt)) return false;
  if (spec.hooks > 0 || spec.slats > 0 || spec.legs.count === 4 && spec.shelves === 0 && spec.doors === 0 && spec.drawers.count === 0) return false;
  return shapedNoun(prompt);
}

/** Pair → 2. "Set of N" → N, at most 4. A cornhole set is two boards. */
export function copyCount(prompt: string): number {
  if (/\bcornhole\b/i.test(prompt)) return 2;
  const set = prompt.match(/\bset of (\d+)\b/i);
  if (set) return Math.min(4, Math.max(1, Math.round(Number(set[1]))));
  if (/\bpair\b/i.test(prompt)) return 2;
  return 1;
}

const LID_CLASS = /\b(?:box(?:es)?|chests?|bins?|crates?|sandbox|sand box)\b/i;
const NO_LID = /birdhouse|dog ?house|\bcoop\b|chicken tractor|playhouse|pergola|beehive|bee hive|hive body|firewood|phone stand|counter stand|lemonade/i;

/** A box, chest, or bin keeps a lid the model set. A coop or a pergola does not. */
export function lidFor(spec: PartsSpec, prompt: string): boolean {
  if (/cold frame/i.test(prompt) || NO_LID.test(prompt)) return false;
  if (/sandbox|sand box/i.test(prompt) && !/\blid\b/i.test(prompt)) return false;
  if (/\blid\b/i.test(prompt) || /deck box/i.test(prompt)) return true;
  return spec.lid === true && LID_CLASS.test(prompt);
}

/** Fill open-top, floor, and caster defaults from the words when the spec left them out. */
export function applyAsk(spec: PartsSpec, prompt: string): PartsSpec {
  const open = OPEN_BOX.test(prompt) && !/cold frame/i.test(prompt);
  return {
    ...spec,
    openTop: spec.openTop ?? open,
    floor: /cold frame|sandbox|sand box/i.test(prompt) ? false : true,
    lid: lidFor(spec, prompt),
    casters: spec.casters ?? ROLLING.test(prompt),
    carcass: {
      ...spec.carcass,
      back: (open && !/\b(?:no|open|without a) back\b/i.test(prompt)) || lidFor(spec, prompt) ? true : spec.carcass.back,
      openFront: lidFor(spec, prompt) ? false : spec.carcass.openFront,
    },
  };
}

const GRID_NOUN = /\b(?:cubby|cubbies|grids?|storage|shel(?:f|ves))\b/i;
const FEET_NOUN = /\b(?:decks?|pergolas?|sheds?|rooms?|coops?|playhouses?|greenhouses?|gazebos?)\b/i;
const LUMBER_PAIR = /^(?:1|2|4|6)x(?:2|3|4|6|8|10|12)$/i;

/**
 * What an unit-less NxM means. A lumber size (2x4, 4x4) is stock. Deck, pergola,
 * shed, and room pairs are feet. Cubby, grid, storage, and shelf pairs are cells.
 * Only a small pair with none of those readings falls back.
 */
export function pairReading(prompt: string): "grid" | "feet" | "stock" | "ambiguous" | null {
  const match = prompt.match(/\b(\d+)\s*(?:x|×|by)\s*(\d+)\b/i);
  if (!match) return null;
  const cols = Number(match[1]);
  const rows = Number(match[2]);
  const after = prompt.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 14);
  if (/(?:in(?:ch(?:es)?)?|ft|foot|feet|cm|mm|'|")/i.test(after)) return null;
  if (GRID_NOUN.test(prompt) && cols >= 2 && cols <= 8 && rows >= 2 && rows <= 8 && !/\b(?:from|of|out of)\s+\d+\s*(?:x|×|by)/i.test(prompt)) return "grid";
  if (FEET_NOUN.test(prompt) && cols <= 40 && rows <= 40) return "feet";
  if (LUMBER_PAIR.test(`${cols}x${rows}`)) return "stock";
  if (cols <= 16 && rows <= 16) return "ambiguous";
  return null;
}

/** "3x3 cubby" or "3 by 3 shelf" is a grid of cells, not a 3 inch box. */
export function cellGrid(prompt: string): { cols: number; rows: number } | null {
  if (pairReading(prompt) !== "grid") return null;
  const match = prompt.match(/\b(\d+)\s*(?:x|×|by)\s*(\d+)\b/i);
  if (!match) return null;
  return { cols: Number(match[1]), rows: Number(match[2]) };
}

/** A unit-less pair that is not stock, feet, or a cell grid. The hybrid falls back. */
export function ambiguousFootprint(prompt: string): boolean {
  return pairReading(prompt) === "ambiguous";
}

/**
 * The inch footprint, converted once. Feet nouns are multiplied by 12 here and
 * nowhere else. A cubby or grid pair is not a size. Stock pairs are not a size.
 */
export function resolvedFootprint(prompt: string): { width: number; depth: number } | "grid" | "stock" | null {
  const reading = pairReading(prompt);
  if (reading === "grid") return "grid";
  if (reading === "stock") return "stock";
  const match = prompt.match(/\b(\d+(?:\.\d+)?)\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\b/i);
  if (!match) return null;
  const width = Number(match[1]);
  const depth = Number(match[2]);
  if (reading === "feet") return { width: width * 12, depth: depth * 12 };
  if (reading === "ambiguous") return null;
  if (width > 16 || depth > 16) return { width, depth };
  return null;
}

/** The person's footprint wins over a size the model invented. "10 by 12" on a pergola is feet. */
export function applyFootprint(spec: PartsSpec, prompt: string): PartsSpec {
  const resolved = resolvedFootprint(prompt);
  const grid = resolved === "grid";
  const sizes = grid || resolved === "stock" ? [] : typedSizes(prompt);
  const size = { ...spec.size };
  let next = spec;
  if (grid) {
    const cells = cellGrid(prompt);
    next = { ...spec, shelves: Math.max(spec.shelves, (cells?.rows ?? 2) - 1), dividers: Math.max(spec.dividers, (cells?.cols ?? 2) - 1) };
    if (cells && size.width <= cells.cols + 1) size.width = cells.cols * 12;
    if (cells && size.height <= cells.rows + 1) size.height = cells.rows * 12;
  } else if (resolved && resolved !== "stock") {
    size.width = resolved.width;
    size.depth = resolved.depth;
  }
  for (const row of sizes) {
    const hasLong = sizes.some((row) => row.axis === "L");
    if (row.axis === "L") size.width = row.value_in;
    else if (row.axis === "W") { if (hasLong) size.depth = row.value_in; else size.width = row.value_in; }
    else if (row.axis === "D") size.depth = row.value_in;
    else if (row.axis === "H") size.height = row.value_in;
  }
  const unknown = sizes.filter((row) => row.axis === "unknown");
  if (!resolved && unknown.length >= 2 && !sizes.some((row) => row.axis === "W" || row.axis === "D" || row.axis === "L")) {
    size.width = unknown[0].value_in;
    size.depth = unknown[1].value_in;
  }
  const depthTyped = sizes.some((row) => row.axis === "D" || row.axis === "L") || (!!resolved && resolved !== "grid" && resolved !== "stock");
  if (/\bisland\b/i.test(prompt) && !depthTyped && size.depth > 30) size.depth = 30;
  return { ...next, size };
}

const TITLE_LEAD = /^(?:a|an|the|my|our|your|to|for|please|make|build|thing|something|x)$/i;
const TITLE_VERB = /^(?:raise|hold|store|hang|lift|support)$/i;
const TITLE_STOP = /^(?:under|over|above|below|near|beside|with|from|into|onto|by|in|on|at|of|and|x|wide|tall|deep|long|high|inch|inches|ft|feet)$/i;
const GENERIC_TITLE = /^(?:piece|thing|custom|item|object|build|x|part|project)$/i;

/** The object the person named, one or two words, not the leftover words of the sentence. */
export function askedTitle(prompt: string): string {
  const words = prompt.replace(/\d+(?:\.\d+)?/g, " ").replace(/[^a-z\s]/gi, " ").split(/\s+/).filter(Boolean);
  const kept: string[] = [];
  let started = false;
  for (const word of words) {
    if (TITLE_LEAD.test(word) || TITLE_VERB.test(word) || /^(?:somewhere|here|there)$/i.test(word)) continue;
    if (TITLE_STOP.test(word)) { if (started) break; else continue; }
    started = true;
    if (/^lid$/i.test(word) && kept.length) break;
    kept.push(word);
    if (kept.length === 2) break;
  }
  if (!kept.length) return "";
  return kept.map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(" ");
}

/** spec.title when it is a real name of this ask. Otherwise the asked noun, never a stripped sentence. */
export function displayName(spec: { title: string }, prompt: string): string {
  const title = spec.title.trim();
  const head = title.split(/\s+/)[0] ?? "";
  if (title && !GENERIC_TITLE.test(head) && prompt.toLowerCase().includes(head.toLowerCase())) return title;
  return askedTitle(prompt) || title;
}

/** How many uprights the span needs, counting dividers the spec already asked for. */
export function supportsForSpan(width: number, thickness: number, already: number, load: "shelf" | "surface"): number {
  const span = Math.max(0, width - 2 * thickness);
  const limit = allowSpanIn(thickness, load) * SPAN_TOL;
  const have = Math.max(0, already);
  if (limit <= 0 || span / (have + 1) <= limit) return have;
  return Math.max(have, Math.ceil(span / limit) - 1);
}

/**
 * A prompt the existing detectors already understand, stating only what the spec says.
 * An outdoor ask keeps the word "outdoor" so the outdoor-plywood gate still sees it.
 */
export function canonicalPrompt(spec: PartsSpec, userPrompt: string): string {
  const { width, height, depth } = spec.size;
  const size = `${width} wide ${depth} deep ${height} tall`;
  const bits: string[] = [];
  if (spec.shelves > 0) bits.push(`${spec.shelves} shelf${spec.shelves === 1 ? "" : "ves"}`);
  if (spec.dividers > 0) bits.push(`${spec.dividers} divider${spec.dividers === 1 ? "" : "s"}`);
  if (spec.doors > 0) bits.push(`${spec.doors} door${spec.doors === 1 ? "" : "s"}`);
  if (spec.drawers.count > 0) bits.push(`${spec.drawers.count} drawer${spec.drawers.count === 1 ? "" : "s"}`);
  const noun = spec.template === "custom" ? spec.title : FAMILY[spec.template].noun;
  const knee = spec.template === "desk" && spec.kneeIn ? ` and ${spec.kneeIn} inch knee space` : "";
  const withs = bits.length ? ` with ${bits.join(" and ")}` : "";
  const outdoor = isOutdoorPrompt(userPrompt) ? " outdoor" : "";
  return `${noun} ${size}${withs}${knee}${outdoor}`.replace(/\s+/g, " ").trim();
}

function fittedSpec(spec: PartsSpec): FittedSpec {
  const fam = FAMILY[spec.template as Template];
  const { width, height, depth } = spec.size;
  const banks = Math.max(1, spec.drawers.banks);
  const perBank = spec.drawers.count > 0 ? Math.max(1, Math.ceil(spec.drawers.count / banks)) : undefined;
  const upright = spec.template === "desk" ? spec.dividers + spec.supports : uprights(spec, stockThickness(spec.stock));
  const bays = upright > 0 ? upright + 1 : banks > 1 ? banks : undefined;
  return {
    program: fam.program,
    name: spec.title,
    opening: { width, height, depth, kind: "room" },
    unit: {
      width,
      height,
      depth,
      shelfCount: spec.shelves > 0 ? spec.shelves : undefined,
      drawersPerBank: perBank,
      doors: spec.doors > 0,
      legs: spec.template === "table" || spec.legs.count === 4 ? 4 : undefined,
      bays,
      kneeW: spec.template === "desk" ? spec.kneeIn ?? (spec.drawers.count > 0 ? 24 : undefined) : undefined,
      rod: fam.rod || undefined,
    },
    family: fam.family,
    affordances: fam.affordances,
    typedAxes: { width: true, height: true, depth: true },
  };
}

/** Typed stock wins. An outdoor build does not keep interior plywood unless the person named that plywood. */
export function resolveStock(spec: PartsSpec, userPrompt: string): PartsSpec {
  const typed = stockFromPrompt(userPrompt);
  let stock = typed ?? spec.stock;
  if (isOutdoorPrompt(userPrompt) && stock.startsWith("plywood-") && !typed) stock = OUTDOOR_BOARD;
  return stock === spec.stock ? spec : { ...spec, stock };
}

function needsRecipe(spec: PartsSpec, prompt: string): boolean {
  if (moveOf(prompt) || spec.template === "custom" || isWallBoard(spec, prompt) || isFrame(spec)) return true;
  if (spec.slats > 0 || spec.lid || spec.hooks > 0) return true;
  if (spec.legs.count === 4 && spec.template !== "table" && spec.template !== "bench") return true;
  if (!spec.stock.startsWith("plywood-3-4")) return true;
  return false;
}

function share(size: PartsSpec["size"], x: number, y: number, z: number, w: number, h: number, d: number): RecipePart["box"] {
  const clamp = (n: number, hi: number) => Math.min(Math.max(n / hi, 0), 1);
  const box: RecipePart["box"] = [
    clamp(x, size.width),
    clamp(y, size.height),
    clamp(z, size.depth),
    clamp(w, size.width),
    clamp(h, size.height),
    clamp(d, size.depth),
  ];
  // Keep the far edge inside the envelope. The recipe gate rejects a part that leaves the box.
  const axis = [size.width, size.height, size.depth];
  for (let i = 0; i < 3; i++) {
    const minShare = Math.min(0.5, (1 / 8) / Math.max(axis[i], 1 / 8));
    if (box[i] + box[i + 3] > 1) box[i + 3] = Math.max(minShare, 1 - box[i]);
    if (box[i + 3] * axis[i] < 1 / 16) box[i + 3] = Math.min(1 - box[i], minShare);
  }
  return box;
}

function recipeBase(spec: PartsSpec, parts: RecipePart[], defining: string[], extra: Partial<Recipe> = {}): Recipe {
  const stock = spec.stock;
  const sheet = stock.startsWith("plywood-") ? stock : OUTDOOR_BOARD;
  return {
    key: spec.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "parts-spec",
    synonyms: [],
    version: 1,
    trust: "candidate",
    title: spec.title,
    size: { ...spec.size },
    stock: stock.startsWith("lumber-") ? stock : undefined,
    sheet,
    defining,
    parts: seatCasters(spec, parts),
    notes: [],
    ...extra,
  };
}

const CASTERS = ["Caster 1", "Caster 2", "Caster 3", "Caster 4"];

/** A part that sits on the floor has nothing under it once casters lift the build. Seat it on a caster. */
function seatCasters(spec: PartsSpec, parts: RecipePart[]): RecipePart[] {
  if (!spec.casters) return parts;
  return parts.map((part) => (part.on?.length || part.box[1] > 0.02 ? part : { ...part, on: CASTERS }));
}

/** A 2x board is 1.5 inches thick. That thickness is lumber, never a plywood sheet. */
function isTwoBy(thin: number): boolean {
  return thin >= 1.4 && thin <= 1.65;
}

/** Wide lumber off the ground is a plywood panel. A 1.5 inch part stays 2x lumber and is slatted. */
function faceStock(stock: string, y: number, w: number, h: number, d: number): string {
  const sorted = [w, h, d].sort((a, b) => a - b);
  if (isTwoBy(sorted[0])) return stock.startsWith("lumber-2x") ? stock : "lumber-2x4-8";
  if (stock.startsWith("lumber-") && sorted[1] > 24.25 && y >= 0.5) return "plywood-3-4-4x8";
  return stock;
}

function uprights(spec: PartsSpec, thickness: number): number {
  const load = spec.template === "table" || spec.template === "desk" ? "surface" : "shelf";
  if (spec.template === "desk") return spec.dividers + spec.supports;
  return supportsForSpan(spec.size.width, thickness, spec.dividers + spec.supports, load);
}

/** A box of sides, top, bottom, optional back, shelves, dividers, doors, slats, a lid, and legs. */
function carcassRecipe(spec: PartsSpec): Recipe {
  const size = spec.size;
  const section = stockSection(spec.stock);
  const T = section.thick;
  const { width: W, height: H, depth: D } = size;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const onLegs = spec.legs.count === 4;
  const legH = onLegs ? Math.min(MIN_LEG, Math.max(T, H - T)) : 0;
  const legStock = spec.stock === OUTDOOR_BOARD ? OUTDOOR_POST : spec.stock.startsWith("lumber-") ? spec.stock : "lumber-2x2-8";
  const legFace = stockSection(legStock);
  const y0 = legH;
  const bodyH = H - legH;
  const slatted = spec.slats > 0;
  const back = spec.carcass.back && !slatted;
  const z0 = back || slatted ? T : 0;
  const frontT = spec.doors > 0 || spec.lid || spec.openTop ? T : 0;
  const innerD = Math.max(T, D - z0 - frontT);
  const hasTop = !spec.openTop || spec.lid;
  const hasFloor = spec.floor !== false;
  const topName = spec.lid ? "Lid" : "Top";
  const topRole = spec.lid ? "lid" : "top";
  const carriers = ["Left side", "Right side"];
  const parts: RecipePart[] = [
    { role: "side", name: "Left side", kind: "panel", stock: faceStock(spec.stock, y0, T, bodyH, D), box: s(0, y0, 0, T, bodyH, D), ...(onLegs ? { on: ["Leg 1", "Leg 3"] } : {}) },
    { role: "side", name: "Right side", kind: "panel", stock: faceStock(spec.stock, y0, T, bodyH, D), box: s(W - T, y0, 0, T, bodyH, D), ...(onLegs ? { on: ["Leg 2", "Leg 4"] } : {}) },
  ];
  const pushWide = (role: string, name: string, x: number, y: number, z: number, w: number, h: number, d: number, on: string[], stock = spec.stock) => {
    const use = faceStock(stock, y, w, h, d);
    const boards = use.startsWith("lumber-") ? laySlats({ x, y, z, w, h, d }, stockSection(use).face, "sides") : [{ x, y, z, w, h, d }];
    if (boards.length === 1) {
      parts.push({ role, name, kind: "panel", stock: use, box: s(x, y, z, w, h, d), on });
      return;
    }
    boards.forEach((board, i) => {
      parts.push({ role: "slat", name: `${name} slat ${i + 1}`, kind: "panel", stock: use, box: s(board.x, board.y, board.z, board.w, board.h, board.d), on });
    });
  };
  if (hasFloor) pushWide("bottom", "Bottom", T, y0, 0, W - 2 * T, T, D, carriers);
  if (hasTop) pushWide(topRole, topName, T, H - T, 0, W - 2 * T, T, D, carriers);
  if (onLegs) {
    const lw = legFace.thick;
    const ld = legFace.face;
    parts.unshift(
      { role: "leg", name: "Leg 1", kind: "panel", stock: legStock, box: s(0, 0, 0, lw, legH, ld) },
      { role: "leg", name: "Leg 2", kind: "panel", stock: legStock, box: s(W - lw, 0, 0, lw, legH, ld) },
      { role: "leg", name: "Leg 3", kind: "panel", stock: legStock, box: s(0, 0, D - ld, lw, legH, ld) },
      { role: "leg", name: "Leg 4", kind: "panel", stock: legStock, box: s(W - lw, 0, D - ld, lw, legH, ld) },
    );
  }
  if (back) {
    const by = y0 + (hasFloor ? T : 0);
    const bh = bodyH - (hasFloor ? T : 0) - (hasTop ? T : 0);
    pushWide("back", "Back", T, by, 0, W - 2 * T, bh, T, ["Left side", "Right side"]);
  }
  if ((spec.openTop || spec.lid) && spec.doors === 0) {
    const fy = y0 + (hasFloor ? T : 0);
    const fh = bodyH - (hasFloor ? T : 0) - (spec.lid ? T : 0);
    pushWide("front", "Front", T, fy, D - T, W - 2 * T, fh, T, ["Left side", "Right side"]);
  }
  if (slatted) {
    const n = spec.slats;
    const slatW = Math.min(section.face, 3.5);
    const gap = (W - 2 * T - n * slatW) / (n + 1);
    for (let i = 0; i < n; i++) {
      const x = T + gap * (i + 1) + slatW * i;
      parts.push({
        role: "slat",
        name: `Slat ${i + 1}`,
        kind: "member",
        stock: spec.stock.startsWith("lumber-") ? spec.stock : "lumber-1x4-8",
        box: s(x, y0 + T, 0, slatW, bodyH - 2 * T, T),
        on: [hasFloor ? "Bottom" : "Left side", hasTop ? topName : "Right side"],
      });
    }
  }
  const verticals = Math.max(uprights(spec, T), W > 36 ? 1 : 0);
  const uprightCount = Math.max(verticals, spec.dividers);
  const uprightX = Array.from({ length: uprightCount }, (_, i) => T + ((i + 1) * (W - 2 * T)) / (uprightCount + 1) - T / 2);
  const shelfSpans: [number, number][] = [];
  let spanFrom = T;
  for (const x of uprightX) {
    if (x > spanFrom + 0.4) shelfSpans.push([spanFrom, x]);
    spanFrom = x + T;
  }
  if (W - T > spanFrom + 0.4) shelfSpans.push([spanFrom, W - T]);
  if (!shelfSpans.length) shelfSpans.push([T, Math.max(T + 1, W - T)]);
  const shelves = spec.shelves;
  if (shelves > 0 && innerD > T && bodyH > shelves * (T + 2)) {
    const inner = bodyH - 2 * T;
    const gap = (inner - shelves * T) / (shelves + 1);
    for (let i = 0; i < shelves; i++) {
      const y = y0 + T + gap * (i + 1) + T * i;
      shelfSpans.forEach(([x0, x1], span) => {
        const name = shelves === 1 && shelfSpans.length === 1 ? "Shelf" : `Shelf ${i * shelfSpans.length + span + 1}`;
        pushWide("shelf", name, x0, y, z0, Math.max(T, x1 - x0), T, innerD, ["Left side", "Right side"]);
      });
    }
  }
  const placeUpright = (i: number, role: string, name: string) => {
    const x = uprightX[i];
    const under = parts.filter((part) => /bottom|floor/i.test(part.name)).map((part) => part.name);
    const over = parts.filter((part) => part.name === topName || part.name.startsWith(`${topName} slat`)).map((part) => part.name);
    parts.push({
      role,
      name,
      kind: "panel",
      stock: faceStock(spec.stock, y0 + T, T, bodyH - 2 * T, innerD),
      box: s(x, y0 + T, z0, T, bodyH - 2 * T, innerD),
      on: [ ...(under.length ? under : ["Left side"]), ...(over.length ? over : ["Right side"]) ],
    });
  };
  for (let i = 0; i < spec.dividers; i++) placeUpright(i, "divider", `Divider ${i + 1}`);
  for (let i = spec.dividers; i < verticals; i++) placeUpright(i, "support", `Mid support ${i - spec.dividers + 1}`);
  if (spec.doors > 0) {
    const opening = Math.max(T, W - 2 * T);
    const leaf = opening / spec.doors;
    const doorY = y0 + (hasFloor ? T : 0);
    const doorH = Math.max(T, bodyH - (hasFloor ? T : 0) - (hasTop ? T : 0));
    const under = parts.filter((part) => /bottom|floor/i.test(part.name)).map((part) => part.name);
    const over = parts.filter((part) => part.name === topName || part.name.startsWith(`${topName} slat`)).map((part) => part.name);
    for (let i = 0; i < spec.doors; i++) {
      const on = [...(over.length ? over : ["Left side"]), ...(under.length ? under : ["Right side"])];
      if (i === 0) on.push("Left side");
      if (i === spec.doors - 1) on.push("Right side");
      parts.push({
        role: "door",
        name: spec.doors === 1 ? "Door" : `Door ${i + 1}`,
        kind: "cover",
        stock: faceStock(spec.stock, doorY, leaf, doorH, T),
        box: s(T + i * leaf, doorY, D - T, leaf, doorH, T),
        on,
      });
    }
  }
  return recipeBase(spec, parts, onLegs ? ["side", "leg"] : ["side"], spec.lid ? { moving: [{ part: "Lid", motion: "hinge" }] } : {});
}

/** Four legs, a top of the named stock, and aprons. A wide top also gets a mid support. */
function frameRecipe(spec: PartsSpec): Recipe {
  const size = spec.size;
  const topStock = spec.stock.startsWith("lumber-") || spec.stock.startsWith("plywood-") ? spec.stock : "plywood-3-4-4x8";
  const T = stockThickness(topStock);
  const legStock = spec.stock === OUTDOOR_BOARD ? OUTDOOR_POST : spec.stock.startsWith("lumber-") ? spec.stock : "lumber-2x2-8";
  const leg = stockSection(legStock);
  const { width: W, height: H, depth: D } = size;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "leg", name: "Leg 1", kind: "member", stock: legStock, box: s(0, 0, 0, leg.thick, H - T, leg.face) },
    { role: "leg", name: "Leg 2", kind: "member", stock: legStock, box: s(W - leg.thick, 0, 0, leg.thick, H - T, leg.face) },
    { role: "leg", name: "Leg 3", kind: "member", stock: legStock, box: s(0, 0, D - leg.face, leg.thick, H - T, leg.face) },
    { role: "leg", name: "Leg 4", kind: "member", stock: legStock, box: s(W - leg.thick, 0, D - leg.face, leg.thick, H - T, leg.face) },
    { role: "top", name: "Top", kind: "panel", stock: faceStock(topStock, H - T, W, T, D), box: s(0, H - T, 0, W, T, D), on: ["Leg 1", "Leg 2", "Leg 3", "Leg 4"] },
  ];
  const extras = Math.max(0, supportsForSpan(W, T, 0, "surface"));
  for (let i = 0; i < extras; i++) {
    const x = ((i + 1) * W) / (extras + 1) - leg.thick / 2;
    parts.push({ role: "support", name: `Mid support ${i + 1}`, kind: "member", stock: legStock, box: s(x, 0, D / 2 - leg.face / 2, leg.thick, H - T, leg.face) });
  }
  if (spec.legs.apron) {
    const apronH = Math.min(3.5, leg.face);
    const apronT = leg.thick;
    const y = H - T - apronH;
    parts.push(
      { role: "apron", name: "Front apron", kind: "member", stock: legStock, box: s(leg.thick, y, 0, W - 2 * leg.thick, apronH, apronT), on: ["Leg 1", "Leg 2"] },
      { role: "apron", name: "Back apron", kind: "member", stock: legStock, box: s(leg.thick, y, D - apronT, W - 2 * leg.thick, apronH, apronT), on: ["Leg 3", "Leg 4"] },
      { role: "apron", name: "Left apron", kind: "member", stock: legStock, box: s(0, y, leg.face, apronT, apronH, D - 2 * leg.face), on: ["Leg 1", "Leg 3"] },
      { role: "apron", name: "Right apron", kind: "member", stock: legStock, box: s(W - apronT, y, leg.face, apronT, apronH, D - 2 * leg.face), on: ["Leg 2", "Leg 4"] },
    );
  }
  return recipeBase(spec, parts, ["leg", "top"]);
}

/** A board on the wall, a rail, and pegs. No carcass. */
function wallBoardRecipe(spec: PartsSpec): Recipe {
  const size = spec.size;
  const T = Math.min(stockThickness(spec.stock), size.depth / 2);
  const { width: W, height: H, depth: D } = size;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const pegD = Math.max(2, Math.min(3.5, D));
  const railH = Math.min(1.25, H * 0.2);
  const railY = Math.min(H * 0.45, H - railH - 1);
  const parts: RecipePart[] = [
    { role: "board", name: "Board", kind: "panel", stock: spec.stock, box: s(0, 0, 0, W, H, T) },
    { role: "rail", name: "Rail", kind: "panel", stock: spec.stock, box: s(0, railY, T, W, railH, Math.min(0.75, Math.max(0.5, D - T))), on: ["Board"] },
  ];
  const n = Math.max(1, spec.hooks);
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * W) / n - 0.4;
    parts.push({
      role: "peg",
      name: `Peg ${i + 1}`,
      kind: "panel",
      stock: spec.stock,
      box: s(Math.max(0, x), railY + railH * 0.2, T, 0.8, Math.min(1, H - railY - railH * 0.2 - 0.1), pegD),
      on: ["Board", "Rail"],
    });
  }
  return recipeBase(spec, parts, ["board", "peg"], { wall: true });
}

function isFrame(spec: PartsSpec, prompt = ""): boolean {
  if (/\b(?:box(?:es)?|chests?|cabinets?|dressers?|nightstands?|cubbies|cubby|bins?|crates?)\b/i.test(prompt)) return false;
  return spec.legs.count === 4 && spec.shelves === 0 && spec.dividers === 0 && spec.doors === 0 && spec.drawers.count === 0 && spec.hooks === 0 && spec.slats === 0 && !spec.lid;
}

const WALL_HANG = /\b(?:wall(?:\s*|-)?mounted|peg\s*rail|pegboard|coat\s*rack|key\s*holder|\bhooks?\b)\b/i;

function isWallBoard(spec: PartsSpec, prompt: string): boolean {
  return spec.hooks > 0 && WALL_HANG.test(prompt) && spec.shelves === 0 && spec.dividers === 0 && spec.doors === 0 && spec.drawers.count === 0 && spec.slats === 0 && !spec.lid;
}

function withJoin(project: YardProject, spec: PartsSpec): YardProject {
  return { ...project, shopJoin: spec.joinery };
}

function openingProblem(spec: PartsSpec): string | null {
  if (spec.template !== "custom" || isFrame(spec)) return null;
  const T = stockThickness(spec.stock);
  const innerH = spec.size.height - 2 * T;
  const innerW = spec.size.width - 2 * T;
  if (spec.shelves > 0 && innerH < spec.shelves * (T + 2)) {
    return `${spec.shelves} shelves do not fit in a ${spec.size.height}" tall box of ${T}" stock. Use fewer shelves or more height.`;
  }
  if (spec.dividers > 0 && innerW < spec.dividers * (T + 2)) {
    return `${spec.dividers} dividers do not fit in a ${spec.size.width}" wide box of ${T}" stock.`;
  }
  return null;
}

const GENERIC_PART = /^(?:(?:left|right)\s+(?:upright|side)|back|top|front|bottom)$/i;

function repeatCopies(project: YardProject, n: number): YardProject {
  if (n <= 1) return project;
  const gap = 2;
  const panels = [];
  for (let i = 0; i < n; i++) {
    const dx = i * (project.overall.width + gap);
    for (const panel of project.panels) {
      panels.push({ ...panel, id: `${panel.id}-c${i}`, position: { ...panel.position, x: panel.position.x + dx } });
    }
  }
  return { ...project, panels, overall: { ...project.overall, width: n * project.overall.width + (n - 1) * gap } };
}

/** A bare free-form box wears the engine's stand-in marks so the gate's stand-in check can see it. */
function markStandIn(project: YardProject, spec: PartsSpec, prompt: string): YardProject {
  if (spec.template !== "custom" || isFrame(spec) || isWallBoard(spec, prompt) || boxLikePrompt(prompt) || moveOf(prompt)) return project;
  const body = project.panels.filter((panel) => !/^Caster \d+$/.test(panel.name));
  if (!body.length || !body.every((panel) => GENERIC_PART.test(panel.name))) return project;
  const note = `Yard built a ${spec.title} as a simple box sized for it.`;
  return {
    ...project,
    standIn: true,
    kind: "closet",
    notes: [...(project.notes ?? []), note],
    fitted: project.fitted ?? {
      program: "storage",
      name: project.name,
      opening: { width: project.overall.width, height: project.overall.height, depth: project.overall.depth, kind: "room" },
      unit: { width: project.overall.width, height: project.overall.height, depth: project.overall.depth },
      family: "floor-carcase",
    },
  };
}

function withReading(project: YardProject, prompt: string, spec: PartsSpec): YardProject {
  const species = prompt.match(/\b(walnut|oak|pine|cedar|maple|cherry|birch|poplar)\b/i);
  const noted = species && !new RegExp(species[1], "i").test([project.name, ...(project.notes ?? [])].join("\n"))
    ? [...(project.notes ?? []), `The wood is ${species[1].toLowerCase()}.`]
    : project.notes;
  const title = displayName(spec, prompt);
  const notes = (noted ?? []).filter((note) => !/parts spec compiled|built from a fixed move|built from its defining parts/i.test(note));
  const next = { ...project, name: title || project.name, prompt, typedPrompt: prompt, notes };
  if (/\bplanter\b/i.test(prompt) && !next.notes.some((note) => /drainage/i.test(note))) {
    next.notes = [...next.notes, "Drainage: drill 1/2 inch holes through the floor, about 6 inches apart."];
  }
  const builtSpec = buildSpec(next, prompt);
  const sizes = typedSizes(prompt);
  const long = sizes.find((row) => row.axis === "L");
  const wide = sizes.find((row) => row.axis === "W");
  if (long && wide) {
    builtSpec.size.width = { ...builtSpec.size.width, inches: next.overall.width, typed: true, assumed: false };
    builtSpec.size.depth = { ...builtSpec.size.depth, inches: next.overall.depth, typed: true, assumed: false };
    next.notes = next.notes.filter((note) => !/^Assumed\b.*\bdeep\b/i.test(note));
  }
  const tall = sizes.find((row) => row.axis === "H");
  if (tall) builtSpec.size.height = { ...builtSpec.size.height, typed: true, assumed: false };
  if (long && wide && tall && !/\bdeep\b/i.test(next.prompt)) {
    next.prompt = `${next.prompt} ${wide.value_in} deep`;
    next.typedPrompt = next.prompt;
  }
  return { ...next, spec: builtSpec };
}

function thicken(project: YardProject): YardProject {
  return {
    ...project,
    panels: project.panels.map((panel) => {
      const floor = stockSection(panel.materialId).thick || 0.25;
      const size = { ...panel.size };
      for (const key of ["width", "height", "depth"] as const) if (!(size[key] >= 1 / 16)) size[key] = floor;
      return { ...panel, size };
    }),
  };
}

function withHooks(project: YardProject, count: number, prompt: string): YardProject {
  const have = project.panels.filter((panel) => /\b(?:peg|hook) \d+\b/i.test(panel.name)).length;
  if (have >= count || /\b(?:pot rack|fishing rod|rod holder|coat peg)\b/i.test(prompt)) return project;
  const coat = /\bcoat\b/i.test(prompt);
  const pegLen = coat ? 3.5 : 2;
  const railT = 0.75;
  const hosts = project.panels.filter((panel) => /header|jamb|front|back|wall/i.test(panel.name) && !/\b(?:peg|hook)\b/i.test(panel.name));
  const across = (panel: YardProject["panels"][number]) => Math.max(panel.size.width, panel.size.depth);
  const host = hosts.sort((a, b) => across(b) - across(a))[0] ?? project.panels[0];
  if (!host) return project;
  const y = Math.min(host.position.y + Math.max(0, host.size.height - 3.5), Math.max(host.position.y, project.overall.height - 3.5));
  const railZ = host.position.z + host.size.depth;
  const pegZ = railZ + railT;
  const added: YardProject["panels"] = [{
    id: `${project.id}-peg-rail`,
    type: "rail" as const,
    name: "Peg rail",
    materialId: "lumber-1x4-8",
    position: { x: host.position.x, y, z: railZ },
    size: { width: Math.max(1, host.size.width), height: Math.min(3.5, host.size.height || 3.5), depth: railT },
  }];
  for (let i = have; i < count; i++) {
    const x = host.position.x + ((i + 0.5) * Math.max(1, host.size.width)) / count - 0.375;
    added.push({
      id: `${project.id}-peg-${i}`,
      type: "cleat" as const,
      name: `Peg ${i + 1}`,
      materialId: "lumber-1x2-8",
      position: { x: Math.max(0, x), y, z: pegZ },
      size: { width: 0.75, height: 0.75, depth: Math.min(pegLen, Math.max(2, railZ - pegZ)) },
    });
  }
  return { ...project, panels: [...project.panels, ...added] };
}

/** Legs run from the floor to the carcass. Anything shorter than the minimum is a leftover, not a leg. */
function plinthLegs(project: YardProject): YardProject["panels"] {
  return project.panels.filter((panel) => /\bleg \d/i.test(panel.name) && !/front leg|back leg/i.test(panel.name));
}

/** Stretch short legs up to a carcass that is already clear of the floor. A half-inch stub under a full carcass is left for a decline. */
function seatPlinth(project: YardProject): YardProject {
  const legs = plinthLegs(project);
  if (legs.length < 4 || legs.every((panel) => panel.size.height >= MIN_LEG - 0.05)) return project;
  const body = project.panels.filter((panel) => !legs.includes(panel) && !/^Caster \d+$/.test(panel.name));
  if (!body.length) return project;
  const bodyBottom = Math.min(...body.map((panel) => panel.position.y));
  if (bodyBottom < MIN_LEG - 0.05) return project;
  return {
    ...project,
    panels: project.panels.map((panel) => legs.includes(panel) ? { ...panel, position: { ...panel.position, y: 0 }, size: { ...panel.size, height: bodyBottom } } : panel),
  };
}

/** True when there is no plinth, or every plinth leg is at least the minimum and meets the carcass. */
export function legsMeet(project: YardProject): boolean {
  const legs = plinthLegs(project);
  if (legs.length < 4) return true;
  const body = project.panels.filter((panel) => !legs.includes(panel) && !/^Caster \d+$/.test(panel.name));
  return legs.every((leg) => {
    const top = leg.position.y + leg.size.height;
    return leg.size.height >= MIN_LEG - 0.05 && body.some((panel) => Math.abs(panel.position.y - top) <= 0.5);
  });
}

const PEG_MIN = 2;

/** Every peg and hook leaves the compiler at least 2 inches long, on the axis that can hold it. */
function enforcePegLength(project: YardProject): YardProject {
  let width = project.overall.width;
  let height = project.overall.height;
  let depth = project.overall.depth;
  const panels = project.panels.map((panel) => {
    if (!/\b(?:peg|hook) \d+\b/i.test(panel.name)) return panel;
    const size = { ...panel.size };
    const pos = { ...panel.position };
    const rank = (["width", "height", "depth"] as const).reduce((best, key) => size[key] > size[best] ? key : best, "depth" as "width" | "height" | "depth");
    if (size[rank] >= PEG_MIN - 0.01) return panel;
    const key = rank;
    const coord = key === "width" ? "x" : key === "height" ? "y" : "z";
    size[key] = PEG_MIN;
    const end = pos[coord] + PEG_MIN;
    if (key === "width" && end > width) width = end;
    if (key === "height" && end > height) height = end;
    if (key === "depth" && end > depth) depth = end;
    return { ...panel, size, position: pos };
  });
  return { ...project, panels, overall: { ...project.overall, width, height, depth } };
}

function ensureSpanSupports(project: YardProject, spec: PartsSpec): YardProject {
  if (!spec.casters) return project;
  const thick = Math.max(stockThickness(spec.stock), 0.75);
  const need = supportsForSpan(project.overall.width, thick, 0, "surface");
  const have = project.panels.filter((panel) => /support/i.test(panel.name) && !/caster/i.test(panel.name)).length;
  if (need < 1 || have >= need) return project;
  const top = project.panels.find((panel) => /\b(?:top|lid)\b/i.test(panel.name));
  const y1 = top ? top.position.y : project.overall.height;
  const added = [];
  for (let i = have; i < need; i++) {
    added.push({
      id: `${project.id}-span-${i}`,
      type: "divider" as const,
      name: `Span support ${i + 1}`,
      materialId: spec.stock.startsWith("lumber-") ? spec.stock : "lumber-2x4-8",
      position: { x: ((i + 1) * project.overall.width) / (need + 1), y: 0, z: project.overall.depth / 2 - 1.75 },
      size: { width: stockSection(spec.stock.startsWith("lumber-") ? spec.stock : "lumber-2x4-8").thick, height: Math.max(1, y1), depth: stockSection(spec.stock.startsWith("lumber-") ? spec.stock : "lumber-2x4-8").face },
    });
  }
  return { ...project, panels: [...project.panels, ...added] };
}

function withBack(project: YardProject): YardProject {
  const span = project.panels.reduce((box, panel) => ({
    x0: Math.min(box.x0, panel.position.x),
    x1: Math.max(box.x1, panel.position.x + panel.size.width),
    y1: Math.max(box.y1, panel.position.y + panel.size.height),
    z0: Math.min(box.z0, panel.position.z),
  }), { x0: 0, x1: project.overall.width, y1: project.overall.height, z0: 0 });
  return {
    ...project,
    panels: [...project.panels, {
      id: `${project.id}-back`,
      type: "back",
      name: "Back",
      materialId: project.primaryMaterialId,
      position: { x: span.x0, y: 0, z: span.z0 },
      size: { width: Math.max(1, span.x1 - span.x0), height: Math.max(1, span.y1), depth: 0.75 },
    }],
  };
}

/** Interior parts that start inside a back, front, or side are moved to that face. */
function offsetFromFaces(project: YardProject): YardProject {
  const panels = project.panels.map((panel) => ({ ...panel, position: { ...panel.position }, size: { ...panel.size } }));
  const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);
  const pull = (part: YardProject["panels"][number], host: YardProject["panels"][number], axis: "x" | "y" | "z", key: "width" | "height" | "depth") => {
    const p0 = part.position[axis];
    const p1 = p0 + part.size[key];
    const h0 = host.position[axis];
    const h1 = h0 + host.size[key];
    if (p0 >= h0 - 0.02 && p0 < h1 - 0.1 && p1 > h1 + 0.1) {
      const size = p1 - h1;
      if (size < 0.5) return;
      part.position = { ...part.position, [axis]: h1 };
      part.size = { ...part.size, [key]: size };
    } else if (p1 <= h1 + 0.02 && p1 > h0 + 0.1 && p0 < h0 - 0.1) {
      const size = h0 - p0;
      if (size < 0.5) return;
      part.size = { ...part.size, [key]: size };
    }
  };
  for (const part of panels) {
    if (/\b(?:side|leg|post|wall|beam|peg|hook|rung)\b/i.test(part.name)) continue;
    for (const host of panels) {
      if (host === part) continue;
      const ox = overlap(part.position.x, part.position.x + part.size.width, host.position.x, host.position.x + host.size.width);
      const oy = overlap(part.position.y, part.position.y + part.size.height, host.position.y, host.position.y + host.size.height);
      const oz = overlap(part.position.z, part.position.z + part.size.depth, host.position.z, host.position.z + host.size.depth);
      if (!(ox > 0.1 && oy > 0.1 && oz > 0.1)) continue;
      if (/\b(?:back|front)\b/i.test(host.name) && !/\b(?:apron|leg|post)\b/i.test(host.name)) pull(part, host, "z", "depth");
      if (/\b(?:left|right)\b/i.test(host.name) && /\b(?:side|wall|jamb)\b/i.test(host.name) && /\b(?:door|shelf|divider|top|bottom)\b/i.test(part.name)) pull(part, host, "x", "width");
    }
  }
  return { ...project, panels };
}

/** A board modeled as thick-by-thick gets its real face back. A 1x2 is 3/4 by 1-1/2, not a square stick. */
function restoreBoardFace(project: YardProject): YardProject {
  return {
    ...project,
    panels: project.panels.map((panel) => {
      if (!panel.materialId.startsWith("lumber-")) return panel;
      const section = stockSection(panel.materialId);
      if (section.face - section.thick <= 0.3) return panel;
      const keys = ["width", "height", "depth"] as const;
      const ranked = [...keys].sort((a, b) => panel.size[a] - panel.size[b]);
      const thin = ranked[0];
      const mid = ranked[1];
      if (Math.abs(panel.size[thin] - section.thick) > 0.2 || Math.abs(panel.size[mid] - section.thick) > 0.2) return panel;
      return { ...panel, size: { ...panel.size, [mid]: section.face } };
    }),
  };
}

function finishProject(project: YardProject, spec: PartsSpec, prompt: string): { project: YardProject; plan: ReturnType<typeof buildPlan> } {
  let next = restoreBoardFace(offsetFromFaces(project));
  next = seatPlinth(next);
  next = enforcePegLength(next);
  if (spec.casters) {
    const kind = ["closet", "furniture", "custom"].includes(next.kind) ? next.kind : "furniture";
    try { next = withCasters({ ...next, kind }, prompt); } catch { /* the box still stands without casters */ }
    next = ensureSpanSupports(next, spec);
  }
  if (/\bvise\b/i.test(prompt) && !next.panels.some((panel) => /\bvise\b/i.test(panel.name))) {
    const top = next.panels.find((panel) => panel.type === "top" || /top|lid/i.test(panel.name)) ?? next.panels[0];
    if (top) {
      next = {
        ...next,
        panels: [...next.panels, {
          id: `${next.id}-vise`,
          type: "cleat",
          name: "Vise",
          materialId: "hardware",
          position: { x: top.position.x + 1, y: top.position.y + top.size.height, z: top.position.z + top.size.depth - 4 },
          size: { width: 4, height: 4, depth: 2 },
        }],
      };
    }
  }
  next = thicken(next);
  if (spec.hooks > 0) next = withHooks(next, spec.hooks, prompt);
  if (/\bbanquette\b/i.test(prompt) && !next.panels.some((panel) => /\bback\b/i.test(panel.name))) next = withBack(next);
  next = repeatCopies(next, copyCount(prompt));
  next = markStandIn(next, spec, prompt);
  next = dropFalseTip(withReading(next, prompt, spec));
  const shaped = retargetSheets(honestBoards(next, prompt, !!spec.exterior), prompt, !!spec.exterior);
  return finishBuy(glazeBuy(shaped, buildPlan(shaped)), prompt, spec.mount ?? "");
}

/**
 * A 4-leg table whose feet already span half the height is not a tipping frame.
 * The open-frame note is for a post-and-rail frame, and it is removed here only.
 */
export function dropFalseTip(project: YardProject): YardProject {
  const notes = project.notes ?? [];
  if (!notes.some((note) => /will tip unless it is held/i.test(note))) return project;
  const legs = project.panels.filter((panel) => /\b(?:leg|post)\b/i.test(panel.name) && panel.position.y < 1 && panel.size.height > 6);
  const top = project.panels.some((panel) => /\b(?:top|seat|deck)\b/i.test(panel.name));
  if (legs.length < 4 || !top) return project;
  const x0 = Math.min(...legs.map((panel) => panel.position.x));
  const x1 = Math.max(...legs.map((panel) => panel.position.x + panel.size.width));
  const z0 = Math.min(...legs.map((panel) => panel.position.z));
  const z1 = Math.max(...legs.map((panel) => panel.position.z + panel.size.depth));
  const base = Math.min(x1 - x0, z1 - z0);
  if (base + 0.5 < project.overall.height * 0.5) return project;
  return { ...project, notes: notes.filter((note) => !/will tip unless it is held/i.test(note)) };
}

/** Outdoor classes buy exterior sheet goods, even when the noun alone is not in the live outdoor list. */
export function outdoorClass(prompt: string, exterior = false): boolean {
  return exterior || isOutdoorPrompt(prompt) || /\b(?:cold frames?|cornhole|playhouses?|planters?|swings?|deck stairs|chicken tractors?|sand\s*box(?:es)?|treehouses?|play structures?|\bdecks?\b|fences?|arbou?rs?|trellises?|mailbox posts?|beehives?|bee\s*hives?|hive bodies|hive body)\b/i.test(prompt);
}

const PLY_IDS = [
  "plywood-1-4-2x4", "plywood-1-4-4x8", "plywood-1-4-4x10",
  "plywood-1-2-2x4", "plywood-1-2-4x8",
  "plywood-3-4-2x4", "plywood-exterior-3-4-2x4",
  "plywood-3-4-4x8", "plywood-exterior-3-4-4x8", "plywood-3-4-4x10",
];

/** Smallest catalog sheet of this thickness. Under a quarter of a 4x8, that is the project panel. */
export function sheetForThickness(thin: number, long: number, short: number, outdoor: boolean): string {
  const items = PLY_IDS.map((id) => getCatalogItem(id)).filter((item): item is NonNullable<typeof item> => !!item);
  let pool = items.filter((item) => Math.abs((item.dims.thickness ?? 0) - thin) <= 0.08);
  const exterior = pool.filter((item) => item.id.includes("exterior"));
  if (outdoor && exterior.length) pool = exterior;
  if (!outdoor) pool = pool.filter((item) => !item.id.includes("exterior"));
  const fits = pool.filter((item) => sheetFits(long, short, item.dims.length ?? 0, item.dims.width ?? 0));
  const ranked = (fits.length ? fits : pool).sort((a, b) => (a.dims.length ?? 0) * (a.dims.width ?? 0) - (b.dims.length ?? 0) * (b.dims.width ?? 0));
  return ranked[0]?.id ?? (outdoor ? "plywood-exterior-3-4-4x8" : "plywood-3-4-4x8");
}

/** A lumber cut keeps the board's thickness. A wide face becomes plywood instead of an edge-glued board. */
function honestBoards(project: YardProject, prompt: string, exterior = false): YardProject {
  const sheet = outdoorClass(prompt, exterior) ? "plywood-exterior-3-4-4x8" : "plywood-3-4-4x8";
  return {
    ...project,
    panels: project.panels.map((panel) => {
      if (/\b(?:peg|hook) \d+\b/i.test(panel.name) || /\b(?:foot|glide|caster)\b/i.test(panel.name)) return panel;
      const keys = ["width", "height", "depth"] as const;
      const ranked = [...keys].sort((a, b) => panel.size[a] - panel.size[b]);
      const thinKey = ranked[0];
      const midKey = ranked[1];
      if (isTwoBy(panel.size[thinKey])) {
        if (panel.materialId.startsWith("plywood-")) return { ...panel, materialId: panel.size[midKey] > 4.6 && panel.size[midKey] < 6.2 ? "lumber-2x6-8" : "lumber-2x4-8" };
        return panel;
      }
      if (panel.materialId.startsWith("plywood-")) return panel;
      if (!panel.materialId.startsWith("lumber-")) return panel;
      const wideFace = /\b(?:top|bottom|side|back|front|shelf|door|floor|wall|roof|lid)\b/i.test(panel.name) && panel.size[midKey] > 24.5;
      if (wideFace) {
        const thick = stockSection(sheet).thick;
        return { ...panel, materialId: sheet, size: { ...panel.size, [thinKey]: thick } };
      }
      if (/\b(?:jamb|header|sill)\b/i.test(panel.name)) return panel;
      const section = stockSection(panel.materialId);
      const size = { ...panel.size };
      if (Math.abs(size[thinKey] - section.thick) > 0.2 && Math.abs(size[thinKey] - section.face) > 0.2) size[thinKey] = section.thick;
      return { ...panel, size };
    }),
  };
}

/** Each plywood part is the smallest sheet of its own thickness. A small cut is a project panel, not a 4x8. */
function retargetSheets(project: YardProject, prompt: string, exterior = false): YardProject {
  const outdoor = outdoorClass(prompt, exterior);
  return {
    ...project,
    panels: project.panels.map((panel) => {
      if (!panel.materialId.startsWith("plywood-") || /\b(?:foot|glide)\b/i.test(panel.name)) return panel;
      const faces = [panel.size.width, panel.size.height, panel.size.depth].sort((a, b) => a - b);
      return { ...panel, materialId: sheetForThickness(faces[0], faces[2], faces[1], outdoor) };
    }),
  };
}

const GLAZING_IDS = ["acrylic-sheet", "acrylic-sheet-24x48", "polycarbonate-sheet-48x96"];

function sheetFits(length: number, width: number, sheetL: number, sheetW: number): boolean {
  const long = Math.max(length, width);
  const short = Math.min(length, width);
  return long <= Math.max(sheetL, sheetW) + 0.01 && short <= Math.min(sheetL, sheetW) + 0.01;
}

/** The smallest catalog glazing sheet that contains the pane. A larger pane is not tiled from 9x12 craft sheets. */
export function smallestGlazingSheet(length: number, width: number): string {
  const sheets = GLAZING_IDS.map((id) => getCatalogItem(id)).filter((item): item is NonNullable<typeof item> => !!item);
  const fitting = sheets.filter((item) => sheetFits(length, width, item.dims.length ?? 0, item.dims.width ?? 0));
  const pool = fitting.length ? fitting : [...sheets].sort((a, b) => (b.dims.length ?? 0) * (b.dims.width ?? 0) - (a.dims.length ?? 0) * (a.dims.width ?? 0)).slice(0, 1);
  pool.sort((a, b) => (a.dims.length ?? 0) * (a.dims.width ?? 0) - (b.dims.length ?? 0) * (b.dims.width ?? 0));
  return pool[0]?.id ?? "acrylic-sheet";
}

function paneFace(panel: YardProject["panels"][number]): [number, number] {
  if (panel.blank) return [panel.blank.lengthIn, panel.blank.widthIn];
  const face = [panel.size.width, panel.size.height, panel.size.depth].sort((a, b) => a - b).slice(1);
  return [face[0], face[1]];
}

/** Buy the one catalog sheet that fits each glazed pane. The project and the Buy line name that sheet. */
function glazeBuy(project: YardProject, plan: BuildPlan): { project: YardProject; plan: BuildPlan } {
  const choices = new Map<string, string>();
  const panels = project.panels.map((panel) => {
    if (panel.materialId !== "acrylic-sheet") return panel;
    const [length, width] = paneFace(panel);
    const id = smallestGlazingSheet(length, width);
    choices.set(panel.id, id);
    return { ...panel, materialId: id };
  });
  const next = { ...project, panels };
  const fitted = fitSheetBuy(next, plan);
  if (!choices.size) return { project: next, plan: fitted };
  const bom = fitted.bom.map((line) => {
    if (line.catalogId !== "acrylic-sheet") return line;
    const id = [...choices.values()][0];
    const item = getCatalogItem(id);
    if (!item) return line;
    const [length, width] = paneFace(panels.find((panel) => panel.materialId === id) ?? panels[0]);
    const fits = sheetFits(length, width, item.dims.length ?? 0, item.dims.width ?? 0);
    const sheet = (item.dims.length ?? 96) * (item.dims.width ?? 48);
    const quantity = fits ? 1 : Math.max(1, Math.ceil((length * width) / sheet));
    return {
      ...line,
      catalogId: id,
      name: item.name,
      quantity,
      unit: quantity === 1 ? "sheet" : "sheets",
      estimatedCost: item.unitCostUsd != null ? item.unitCostUsd * quantity : line.estimatedCost,
    };
  });
  const estCostUsd = Math.round(bom.reduce((sum, line) => sum + (line.estimatedCost ?? 0), 0) * 100) / 100;
  return { project: next, plan: { ...fitted, bom, totals: { ...fitted.totals, estCostUsd } } };
}

function price(bom: BuildPlan["bom"]): number {
  return Math.round(bom.reduce((sum, line) => sum + (line.estimatedCost ?? 0), 0) * 100) / 100;
}

function cutStockId(cut: BuildPlan["cutList"][number]): string {
  return cut.id.split("|")[0];
}

/** The Buy sheet is the cut's catalog id, not a renamed copy of a different sheet. */
function alignBuyToCuts(plan: BuildPlan): BuildPlan {
  const ids = [...new Set(plan.cutList.map(cutStockId))].filter((id) => {
    const item = getCatalogItem(id);
    return !!item && (item.formFactor === "sheet" || id.startsWith("plywood-") || /acrylic|poly/i.test(id));
  });
  if (!ids.length) return plan;
  const mapped = plan.bom.map((line) => {
    const item = line.catalogId ? getCatalogItem(line.catalogId) : undefined;
    const sheet = item?.formFactor === "sheet" || /plywood|acrylic|poly/i.test(line.catalogId ?? "");
    if (!sheet || (line.catalogId && ids.includes(line.catalogId))) return line;
    const thick = item?.dims.thickness ?? 0;
    const sameThick = (id: string) => Math.abs((getCatalogItem(id)?.dims.thickness ?? -1) - thick) <= 0.08;
    const match = ids.find((id) => getCatalogItem(id)?.name === line.name)
      ?? ids.find((id) => sameThick(id) && /plywood/.test(id) && /plywood/.test(line.catalogId ?? ""))
      ?? ids.find((id) => /poly|acrylic/.test(id) && /poly|acrylic/.test(line.catalogId ?? line.name));
    if (!match) return line;
    const next = getCatalogItem(match);
    return {
      ...line,
      catalogId: match,
      name: next?.name ?? line.name,
      estimatedCost: next?.unitCostUsd != null ? next.unitCostUsd * line.quantity : line.estimatedCost,
    };
  });
  const kept = new Map<string, (typeof mapped)[number]>();
  const bom = mapped.filter((line) => {
    if (!line.catalogId || !ids.includes(line.catalogId)) return true;
    const prev = kept.get(line.catalogId);
    if (!prev) {
      kept.set(line.catalogId, line);
      return true;
    }
    if ((line.quantity ?? 0) > (prev.quantity ?? 0)) {
      prev.quantity = line.quantity;
      prev.estimatedCost = line.estimatedCost;
      prev.name = line.name;
    }
    return false;
  });
  const cutList = plan.cutList.map((cut) => {
    const id = cutStockId(cut);
    const item = getCatalogItem(id);
    if (!item || !ids.includes(id)) return cut;
    const retarget = id === "acrylic-sheet" && plan.bom.some((line) => line.catalogId === "polycarbonate-sheet-48x96") ? "polycarbonate-sheet-48x96" : id;
    const named = getCatalogItem(retarget);
    return { ...cut, id: cut.id.replace(id, retarget), material: speciesOfBoardLabel(cut.material) ? cut.material : (named?.name ?? cut.material) };
  });
  return { ...plan, bom, cutList, totals: { ...plan.totals, estCostUsd: price(bom) } };
}

const KERF = 0.125;

type SheetChoice = { id: string; name: string; area: number; cost: number; length: number; width: number };
type PackPiece = { w: number; h: number };
type PackBin = { id: string; L: number; W: number };

function pieceOrients(w: number, h: number): [number, number][] {
  if (Math.abs(w - h) < 0.01) return [[w, h]];
  return [[w, h], [h, w]];
}

function pieceFitsSheet(w: number, h: number, L: number, W: number): boolean {
  return pieceOrients(w, h).some(([a, b]) => a <= L + 1e-6 && b <= W + 1e-6);
}

type OrderedPiece = PackPiece & { index: number };
type FreeRect = { x: number; y: number; w: number; h: number };

/** Shelf and guillotine, both sheet rotations and both splits. The first success is a fit; the caller keeps the cheapest fit. */
function packOnto(pieces: PackPiece[], bins: PackBin[]): string[] | null {
  const indexed = pieces.map((piece, index) => ({ ...piece, index }));
  const orders = [
    [...indexed].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h),
    [...indexed].sort((a, b) => b.w * b.h - a.w * a.h),
    [...indexed].sort((a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h) || b.w * b.h - a.w * a.h),
  ];
  const layouts = [bins, bins.map((bin) => ({ ...bin, L: bin.W, W: bin.L }))];
  for (const layout of layouts) {
    for (const order of orders) {
      const shelf = packShelves(order, layout);
      if (shelf) return shelf;
      const across = packGuillotine(order, layout, "across");
      if (across) return across;
      const down = packGuillotine(order, layout, "down");
      if (down) return down;
    }
  }
  return null;
}

function packShelves(order: OrderedPiece[], bins: PackBin[]): string[] | null {
  const state = bins.map((bin) => ({ ...bin, shelves: [] as { h: number; x: number }[], y: 0 }));
  const landed = new Array<string>(order.length);
  const place = (bin: (typeof state)[number], w: number, h: number) => {
    const options = pieceOrients(w, h).filter(([a, b]) => a <= bin.L + 1e-6 && b <= bin.W + 1e-6);
    if (!options.length) return false;
    for (const shelf of bin.shelves) {
      for (const [a, b] of options) {
        if (b > shelf.h + 1e-6) continue;
        const next = shelf.x <= 1e-6 ? a : shelf.x + KERF + a;
        if (next <= bin.L + 1e-6) {
          shelf.x = next;
          return true;
        }
      }
    }
    const ranked = [...options].sort((p, q) => p[1] - q[1] || p[0] - q[0]);
    for (const [a, b] of ranked) {
      const y = bin.shelves.length === 0 ? 0 : bin.y + KERF;
      if (y + b <= bin.W + 1e-6 && a <= bin.L + 1e-6) {
        bin.shelves.push({ h: b, x: a });
        bin.y = y + b;
        return true;
      }
    }
    return false;
  };
  for (const piece of order) {
    let placed = false;
    for (const bin of state) {
      if (!place(bin, piece.w, piece.h)) continue;
      landed[piece.index] = bin.id;
      placed = true;
      break;
    }
    if (!placed) return null;
  }
  return landed;
}

function packGuillotine(order: OrderedPiece[], bins: PackBin[], split: "across" | "down"): string[] | null {
  const free = bins.map((bin) => [{ x: 0, y: 0, w: bin.L, h: bin.W }] as FreeRect[]);
  const landed = new Array<string>(order.length);
  const place = (rects: FreeRect[], w: number, h: number) => {
    let best: { i: number; a: number; b: number; waste: number } | null = null;
    for (let i = 0; i < rects.length; i++) {
      const rect = rects[i];
      for (const [a, b] of pieceOrients(w, h)) {
        if (a > rect.w + 1e-6 || b > rect.h + 1e-6) continue;
        const waste = rect.w * rect.h - a * b;
        if (!best || waste < best.waste) best = { i, a, b, waste };
      }
    }
    if (!best) return false;
    const rect = rects[best.i];
    rects.splice(best.i, 1);
    const right = rect.w - best.a - KERF;
    const above = rect.h - best.b - KERF;
    if (split === "across") {
      if (right > 0.2) rects.push({ x: rect.x + best.a + KERF, y: rect.y, w: right, h: best.b });
      if (above > 0.2) rects.push({ x: rect.x, y: rect.y + best.b + KERF, w: rect.w, h: above });
    } else {
      if (right > 0.2) rects.push({ x: rect.x + best.a + KERF, y: rect.y, w: right, h: rect.h });
      if (above > 0.2) rects.push({ x: rect.x, y: rect.y + best.b + KERF, w: best.a, h: above });
    }
    return true;
  };
  for (const piece of order) {
    let placed = false;
    for (let i = 0; i < bins.length; i++) {
      if (!place(free[i], piece.w, piece.h)) continue;
      landed[piece.index] = bins[i].id;
      placed = true;
      break;
    }
    if (!placed) return null;
  }
  return landed;
}

/** How many sheets of this size the parts nest onto. Null when a part does not fit the sheet. */
export function nestSheetCount(parts: [number, number][], length: number, width: number): number | null {
  if (!parts.length) return 0;
  const L = Math.max(length, width);
  const W = Math.min(length, width);
  const pieces = parts.map(([w, h]) => ({ w, h }));
  if (pieces.some((piece) => !pieceFitsSheet(piece.w, piece.h, L, W))) return null;
  for (let n = 1; n <= pieces.length; n++) {
    if (packOnto(pieces, Array.from({ length: n }, () => ({ id: "sheet", L, W })))) return n;
  }
  return null;
}

/** Boards for these cut lengths, with a kerf between cuts on the same board. */
export function nestBoardCount(lengths: number[], board: number): number {
  let dedicated = 0;
  const parts: number[] = [];
  for (const length of lengths) {
    if (!(length > 0)) continue;
    if (length > board + 1e-6) dedicated += Math.ceil(length / board);
    else parts.push(length);
  }
  parts.sort((a, b) => b - a);
  const used: number[] = [];
  for (const length of parts) {
    let placed = false;
    for (let i = 0; i < used.length; i++) {
      const need = used[i] > 1e-6 ? KERF + length : length;
      if (used[i] + need <= board + 1e-6) {
        used[i] += need;
        placed = true;
        break;
      }
    }
    if (!placed) used.push(length);
  }
  return used.length + dedicated;
}

function sheetChoice(id: string): SheetChoice | null {
  const item = getCatalogItem(id);
  if (!item) return null;
  const length = item.dims.length ?? 0;
  const width = item.dims.width ?? 0;
  return { id, name: item.name, area: length * width, cost: item.unitCostUsd ?? 1e9, length, width };
}

/** Cheapest mix of sheet sizes that the parts actually nest onto. */
function cheapestNest(pieces: PackPiece[], options: SheetChoice[]): { id: string; qty: number }[] | null {
  const ranked = [...options].filter((option) => option.area > 0).sort((a, b) => a.area - b.area).slice(0, 3);
  if (!pieces.length || !ranked.length) return pieces.length ? null : [];
  const dims = ranked.map((option) => ({ ...option, L: Math.max(option.length, option.width), W: Math.min(option.length, option.width) }));
  if (pieces.some((piece) => !dims.some((option) => pieceFitsSheet(piece.w, piece.h, option.L, option.W)))) return null;
  const limits = dims.map(() => Math.min(8, pieces.length));
  const best: { cost: number; qty: number[] } = { cost: Number.POSITIVE_INFINITY, qty: [] };
  const walk = (index: number, qty: number[]) => {
    if (index === dims.length) {
      const bins: PackBin[] = [];
      let cost = 0;
      for (let i = 0; i < dims.length; i++) {
        for (let n = 0; n < qty[i]; n++) bins.push({ id: dims[i].id, L: dims[i].L, W: dims[i].W });
        cost += dims[i].cost * qty[i];
      }
      if (!bins.length || cost >= best.cost - 0.01) return;
      if (!packOnto(pieces, bins)) return;
      best.cost = cost;
      best.qty = [...qty];
      return;
    }
    for (let n = 0; n <= limits[index]; n++) {
      qty[index] = n;
      walk(index + 1, qty);
    }
  };
  walk(0, dims.map(() => 0));
  if (!Number.isFinite(best.cost)) return null;
  return dims.map((option, index) => ({ id: option.id, qty: best.qty[index] ?? 0 })).filter((line) => line.qty > 0);
}

/** One Buy row per catalog id, priced at that item's catalog unit price. */
export function mergePricedBuy(bom: BuildPlan["bom"]): BuildPlan["bom"] {
  const out: BuildPlan["bom"] = [];
  const at = new Map<string, number>();
  for (const line of bom) {
    const id = line.catalogId;
    if (!id || !getCatalogItem(id)) {
      out.push({ ...line });
      continue;
    }
    const prev = at.get(id);
    if (prev == null) {
      at.set(id, out.length);
      out.push({ ...line });
      continue;
    }
    const kept = { ...out[prev], quantity: out[prev].quantity + line.quantity };
    if (!(kept.offers ?? []).some((offer) => offer.href) && (line.offers ?? []).some((offer) => offer.href)) kept.offers = line.offers;
    out[prev] = kept;
  }
  return out.map((line) => {
    if (!line.catalogId) return line;
    const item = getCatalogItem(line.catalogId);
    if (!item || item.unitCostUsd == null) return line;
    const quantity = Math.max(1, line.quantity);
    const unit = item.formFactor === "sheet" ? (quantity === 1 ? "sheet" : "sheets") : item.formFactor === "board" ? (quantity === 1 ? "board" : "boards") : line.unit;
    const species = speciesOfBoardLabel(line.name);
    const size = item.name.match(/(\d+\s*[×x]\s*\d+)/)?.[1]?.replace(/x/gi, "×");
    const name = species && size ? `${species.display} ${size}` : line.name && speciesOfBoardLabel(line.name) ? line.name : item.name;
    return { ...line, name, quantity, unit, estimatedCost: Math.round(item.unitCostUsd * quantity * 100) / 100 };
  });
}

/**
 * Buy the cheapest sheets the cuts nest onto, and enough boards for a 1D nest.
 * Area is not a layout: two dividers can sum to one panel and still not fit on it.
 */
export function coverCuts(plan: BuildPlan): BuildPlan {
  let bom = plan.bom.map((line) => ({ ...line }));
  let cutList = plan.cutList.map((cut) => ({ ...cut }));
  const ply = new Map<string, { thick: number; exterior: boolean; cuts: number[] }>();
  const other = new Map<string, number[]>();
  cutList.forEach((cut, index) => {
    if (/foot|glide/i.test(cut.name)) return;
    const id = cutStockId(cut);
    const item = getCatalogItem(id);
    if (!item || item.formFactor !== "sheet") return;
    if (id.startsWith("plywood-")) {
      const key = `${Math.round((item.dims.thickness ?? 0.75) * 100)}|${id.includes("exterior") ? "out" : "in"}`;
      const row = ply.get(key) ?? { thick: item.dims.thickness ?? 0.75, exterior: id.includes("exterior"), cuts: [] };
      row.cuts.push(index);
      ply.set(key, row);
    } else {
      const row = other.get(id) ?? [];
      row.push(index);
      other.set(id, row);
    }
  });
  const dropSheet = (match: (id: string) => boolean) => {
    bom = bom.filter((line) => {
      const id = line.catalogId ?? "";
      return !(id && match(id) && getCatalogItem(id)?.formFactor === "sheet");
    });
  };
  const addSheet = (id: string, qty: number) => {
    const item = getCatalogItem(id);
    if (!item || qty < 1) return;
    bom.push({
      name: item.name,
      catalogId: id,
      quantity: qty,
      unit: qty === 1 ? "sheet" : "sheets",
      estimatedCost: item.unitCostUsd != null ? item.unitCostUsd * qty : undefined,
      searchQuery: item.searchQuery,
    });
  };
  const replace = new Map<number, BuildPlan["cutList"]>();
  const instancesOf = (indexes: number[]) => {
    const pieces: (PackPiece & { cutIndex: number })[] = [];
    for (const index of indexes) {
      const cut = cutList[index];
      const n = Math.max(1, cut.quantity);
      for (let i = 0; i < n; i++) pieces.push({ w: cut.lengthIn, h: cut.widthIn, cutIndex: index });
    }
    return pieces;
  };
  const assign = (indexes: number[], lines: { id: string; qty: number }[]) => {
    const pieces = instancesOf(indexes);
    const bins: PackBin[] = [];
    for (const line of lines) {
      const option = sheetChoice(line.id);
      if (!option) continue;
      const L = Math.max(option.length, option.width);
      const W = Math.min(option.length, option.width);
      for (let n = 0; n < line.qty; n++) bins.push({ id: line.id, L, W });
    }
    const landed = packOnto(pieces, bins);
    if (!landed) return false;
    const grouped = new Map<number, Map<string, number>>();
    pieces.forEach((piece, index) => {
      const id = landed[index];
      const counts = grouped.get(piece.cutIndex) ?? new Map<string, number>();
      counts.set(id, (counts.get(id) ?? 0) + 1);
      grouped.set(piece.cutIndex, counts);
    });
    for (const [index, counts] of grouped) {
      const cut = cutList[index];
      const prev = cutStockId(cut);
      const next: BuildPlan["cutList"] = [];
      for (const [id, qty] of counts) {
        const item = getCatalogItem(id);
        next.push({ ...cut, quantity: qty, id: cut.id.replace(prev, id), material: speciesOfBoardLabel(cut.material) ? cut.material : (item?.name ?? cut.material) });
      }
      replace.set(index, next);
    }
    return true;
  };
  for (const row of ply.values()) {
    const options = (row.exterior
      ? ["plywood-exterior-3-4-2x4", "plywood-exterior-3-4-4x8"]
      : PLY_IDS.filter((id) => !id.includes("exterior"))
    ).map(sheetChoice).filter((option): option is SheetChoice => !!option && Math.abs((getCatalogItem(option.id)?.dims.thickness ?? -1) - row.thick) <= 0.08);
    const pieces = instancesOf(row.cuts);
    const lines = cheapestNest(pieces, options);
    if (!lines?.length || !assign(row.cuts, lines)) continue;
    dropSheet((id) => {
      const item = getCatalogItem(id);
      return !!item && id.startsWith("plywood-") && id.includes("exterior") === row.exterior && Math.abs((item.dims.thickness ?? 0) - row.thick) <= 0.08;
    });
    for (const line of lines) addSheet(line.id, line.qty);
  }
  for (const [id, indexes] of other) {
    const option = sheetChoice(id);
    if (!option) continue;
    const parts = instancesOf(indexes).map((piece) => [piece.w, piece.h] as [number, number]);
    const qty = nestSheetCount(parts, option.length, option.width);
    if (qty == null) continue;
    if (!assign(indexes, [{ id, qty }])) continue;
    dropSheet((lineId) => lineId === id);
    addSheet(id, qty);
  }
  cutList = cutList.flatMap((cut, index) => replace.get(index) ?? [cut]);
  const lumber = new Map<string, number[]>();
  for (const cut of cutList) {
    const id = cutStockId(cut);
    const item = getCatalogItem(id);
    if (!item || item.formFactor !== "board" || !id.startsWith("lumber-")) continue;
    const lengths = lumber.get(id) ?? [];
    for (let i = 0; i < Math.max(1, cut.quantity); i++) lengths.push(cut.lengthIn);
    lumber.set(id, lengths);
  }
  for (const [id, lengths] of lumber) {
    const item = getCatalogItem(id);
    const board = item?.dims.length ?? 96;
    const qty = Math.max(1, nestBoardCount(lengths, board));
    const line = bom.find((row) => row.catalogId === id);
    if (!line) {
      bom.push({ name: item?.name ?? id, catalogId: id, quantity: qty, unit: qty === 1 ? "board" : "boards", estimatedCost: item?.unitCostUsd != null ? item.unitCostUsd * qty : undefined, searchQuery: item?.searchQuery });
    } else if (line.quantity < qty) {
      line.quantity = qty;
      line.unit = qty === 1 ? "board" : "boards";
    }
  }
  const priced = mergePricedBuy(bom);
  return { ...plan, bom: priced, cutList, totals: { ...plan.totals, estCostUsd: price(priced) } };
}

/** The Buy lists every cut stock, with enough sheets or boards for the nest. */
export function buyShortfall(plan: BuildPlan): string | null {
  const sheets = new Map<string, [number, number][]>();
  const boards = new Map<string, { lengths: number[]; name: string }>();
  for (const cut of plan.cutList) {
    if (/foot|glide/i.test(cut.name)) continue;
    const id = cutStockId(cut);
    const item = getCatalogItem(id);
    if (!item) continue;
    const n = Math.max(1, cut.quantity);
    if (item.formFactor === "sheet") {
      const parts = sheets.get(id) ?? [];
      for (let i = 0; i < n; i++) parts.push([cut.lengthIn, cut.widthIn]);
      sheets.set(id, parts);
    } else if (item.formFactor === "board" && id.startsWith("lumber-")) {
      const row = boards.get(id) ?? { lengths: [], name: cut.name };
      for (let i = 0; i < n; i++) row.lengths.push(cut.lengthIn);
      boards.set(id, row);
    }
  }
  const boughtOf = (id: string) => plan.bom.filter((line) => line.catalogId === id).reduce((sum, line) => sum + Math.max(0, line.quantity), 0);
  for (const [id, parts] of sheets) {
    const item = getCatalogItem(id);
    if (!item) continue;
    const need = nestSheetCount(parts, item.dims.length ?? 0, item.dims.width ?? 0);
    const bought = boughtOf(id);
    if (bought < 1) return `the Buy omits ${item.name}`;
    if (need == null || bought < need) return `${item.name} Buy is short of the nest`;
  }
  for (const [id, row] of boards) {
    const item = getCatalogItem(id);
    if (!item) continue;
    const need = nestBoardCount(row.lengths, item.dims.length ?? 96);
    const bought = boughtOf(id);
    if (bought < 1) return `the Buy omits ${item.name}`;
    if (bought < need) return `${row.name} Buy is short of the nest`;
  }
  return null;
}

/** Twice the engine's price, only when that engine build itself grades pass. */
export function overEngineCost(specCost: number, engineCost: number, prompt: string, enginePasses: boolean): boolean {
  if (!enginePasses) return false;
  if (!(engineCost > 0) || !(specCost > engineCost * 2 + 0.5)) return false;
  return !/\b(?:lid|casters?|drawers?|hardware cloth|mesh|vise)\b/i.test(prompt);
}

/** A full sheet bought for a cut that would fit a smaller one of the same thickness. */
export function sheetOverbuy(plan: BuildPlan): string | null {
  const byThick = new Map<number, { cut: number; buy: number; boughtBig: boolean; fitsPanel: boolean }>();
  const bucket = (thick: number) => {
    const key = Math.round(thick * 100);
    const row = byThick.get(key) ?? { cut: 0, buy: 0, boughtBig: false, fitsPanel: true };
    byThick.set(key, row);
    return row;
  };
  const fitsPanel = (length: number, width: number) => (length <= 48.1 && width <= 24.1) || (length <= 24.1 && width <= 48.1);
  for (const cut of plan.cutList) {
    const item = getCatalogItem(cutStockId(cut));
    if (!item || item.formFactor !== "sheet" || /foot|glide/i.test(cut.name)) continue;
    const row = bucket(item.dims.thickness ?? 0.75);
    row.cut += cut.lengthIn * cut.widthIn * Math.max(1, cut.quantity);
    if (!fitsPanel(cut.lengthIn, cut.widthIn)) row.fitsPanel = false;
  }
  for (const line of plan.bom) {
    const item = line.catalogId ? getCatalogItem(line.catalogId) : undefined;
    if (!item || item.formFactor !== "sheet") continue;
    const row = bucket(item.dims.thickness ?? 0.75);
    const face = (item.dims.length ?? 0) * (item.dims.width ?? 0);
    row.buy += face * Math.max(1, line.quantity);
    if ((item.dims.length ?? 0) >= 90 && (item.dims.width ?? 0) >= 40) row.boughtBig = true;
  }
  const fourByEight = 48 * 96;
  for (const [key, row] of byThick) {
    if (!(row.cut > 0)) continue;
    const wastefulSheet = row.boughtBig && row.fitsPanel && row.cut < fourByEight * 0.25;
    const extraSheets = row.fitsPanel && row.buy > row.cut * 2.5 + 1 && row.buy > fourByEight * 0.6;
    if (wastefulSheet || extraSheets) return `the ${key / 100}" sheet Buy is larger than the cuts`;
  }
  return null;
}

/** Hardware the class needs, on the Buy. Compiler notes never reach the person. */
function finishBuy(built: { project: YardProject; plan: BuildPlan }, prompt: string, mount = ""): { project: YardProject; plan: BuildPlan } {
  let project = built.project;
  let plan = built.plan;
  if (/cold frame/i.test(prompt)) {
    const item = getCatalogItem("polycarbonate-sheet-48x96");
    const front = project.panels.find((panel) => /front wall/i.test(panel.name));
    const back = project.panels.find((panel) => /back wall/i.test(panel.name));
    const frontH = front ? front.size.height : project.overall.height * 0.67;
    const backH = back ? back.size.height : project.overall.height;
    const taper = `Taper cut: ${Math.round(frontH)}" at the front, ${Math.round(backH)}" at the back.`;
    project = {
      ...project,
      panels: project.panels.map((panel) => {
        if (/\blid\b/i.test(panel.name)) {
          const blank = panel.blank ? { ...panel.blank, thicknessIn: 0.25 } : panel.blank;
          return { ...panel, materialId: "polycarbonate-sheet-48x96", blank, cutNote: "Clear polycarbonate glazing, about 1/4 inch." };
        }
        if (!/left wall|right wall/i.test(panel.name)) return panel;
        const depth = Math.max(panel.size.depth, panel.size.width);
        const rise = Math.abs(backH - frontH);
        return {
          ...panel,
          polygon: { plane: "zy" as const, pts: [[0, 0], [depth, 0], [depth, frontH], [0, backH]] },
          blank: { lengthIn: Math.round(Math.hypot(depth, rise) * 8) / 8, widthIn: Math.round(Math.max(frontH, backH) * 8) / 8, thicknessIn: Math.min(panel.size.width, panel.size.height, panel.size.depth) },
          cutNote: taper,
        };
      }),
    };
    plan = {
      ...plan,
      cutList: plan.cutList.map((cut) => {
        if (/lid/i.test(cut.name)) {
          const id = cutStockId(cut);
          return { ...cut, id: cut.id.replace(id, "polycarbonate-sheet-48x96"), material: item?.name ?? cut.material, thicknessIn: 0.25, notes: "Clear polycarbonate, about 1/4 inch." };
        }
        if (/^wall$/i.test(cut.name) && Math.abs(cut.lengthIn - project.overall.depth) < 2) return { ...cut, notes: taper };
        return cut;
      }),
      bom: plan.bom.map((line) => {
        if (line.catalogId !== "acrylic-sheet" && line.catalogId !== "polycarbonate-sheet-48x96" && !/acrylic|polycarbonate/i.test(line.name)) return line;
        return { ...line, catalogId: "polycarbonate-sheet-48x96", name: item?.name ?? line.name, estimatedCost: item?.unitCostUsd != null ? item.unitCostUsd * line.quantity : line.estimatedCost };
      }),
    };
  }
  if (/cornhole/i.test(prompt)) {
    project = {
      ...project,
      panels: project.panels.map((panel) => {
        if (!/\bdeck\b/i.test(panel.name)) return panel;
        const across = Math.min(panel.size.width, panel.size.depth);
        return {
          ...panel,
          polygon: { plane: "xz", pts: [[0, 0], [panel.size.width, 0], [panel.size.width, panel.size.depth], [0, panel.size.depth]], holes: [{ x: panel.size.width / 2, y: panel.size.depth - 9, r: 3 }] },
          cutNote: `Drill a 6 inch hole centered 9 inches from the top and ${Math.round(across / 2)} inches from each side.`,
        };
      }),
    };
  }
  const hasLid = project.panels.some((panel) => /\blid\b/i.test(panel.name));
  let bom = plan.bom.filter((line) => hasLid ? true : !/piano hinge|lid stay|lid hinge/i.test(line.name));
  const posts = project.panels.filter((panel) => /\bpost\b/i.test(panel.name)).length;
  if (outdoorClass(prompt) && posts > 0) {
    bom = bom.filter((line) => !/glide/i.test(line.name));
    if (!bom.some((line) => /anchor/i.test(line.name))) bom = [...bom, { name: "Post anchor", quantity: posts, unit: "each", estimatedCost: 4 * posts, searchQuery: "post base anchor" }];
  }
  if (wantsSuspended(prompt, mount) || /\bswings?\b/i.test(prompt)) {
    if (!bom.some((line) => /chain|rope/i.test(line.name))) bom = [...bom, { name: "Hanging chain", quantity: 2, unit: "each", estimatedCost: 18, searchQuery: "hanging chain" }];
    if (!bom.some((line) => /eye|hook|screw eye/i.test(line.name))) bom = [...bom, { name: "Eye bolt", quantity: 4, unit: "each", estimatedCost: 8, searchQuery: "eye bolt" }];
  }
  if (project.panels.some((panel) => /caster/i.test(panel.name)) && !bom.some((line) => /caster/i.test(line.name))) {
    bom = [...bom, { name: "Caster", quantity: 4, unit: "each", estimatedCost: 24, searchQuery: "caster" }];
  }
  const doors = project.panels.filter((panel) => /\bdoors?\b/i.test(panel.name) && !/\b(?:opening|jamb|header|hole)\b/i.test(panel.name));
  if (doors.length) {
    if (!bom.some((line) => /hinge/i.test(line.name))) bom = [...bom, { name: "Door hinge", quantity: doors.length * 2, unit: "each", estimatedCost: 4 * doors.length, searchQuery: "door hinge" }];
    if (!bom.some((line) => /\b(?:pull|catch|knob|latch)\b/i.test(line.name))) bom = [...bom, { name: "Door pull", quantity: doors.length, unit: "each", estimatedCost: 4 * doors.length, searchQuery: "door pull" }];
  }
  if (hasLid) {
    if (!bom.some((line) => /hinge/i.test(line.name))) bom = [...bom, { name: "Lid hinge", quantity: 2, unit: "each", estimatedCost: 8, searchQuery: "lid hinge" }];
    if (!bom.some((line) => /\b(?:stay|lid support)\b/i.test(line.name))) bom = [...bom, { name: "Lid stay", quantity: 1, unit: "each", estimatedCost: 10, searchQuery: "lid stay" }];
  }
  const drawers = project.panels.filter((panel) => /\bdrawer\b/i.test(panel.name));
  if (drawers.length && !bom.some((line) => /\b(?:slide|runner)\b/i.test(line.name))) {
    bom = [...bom, { name: "Drawer slide", quantity: drawers.length, unit: "pair", estimatedCost: 12 * drawers.length, searchQuery: "drawer slide" }];
  }
  if (outdoorClass(prompt)) {
    bom = bom.map((line) => {
      if (!/#8|wood screw/i.test(line.name) || /exterior|coated|stainless|structural|lag|concrete/i.test(line.name)) return line;
      return { ...line, name: line.name.replace(/wood screws?/i, "exterior-coated or stainless wood screws"), catalogId: line.catalogId === "screws-8" ? "outdoor-screws" : line.catalogId };
    });
  }
  let instructions = plan.instructions;
  const addStep = (title: string, description: string, pattern: RegExp) => {
    if (instructions.some((step) => pattern.test(`${step.title} ${step.description}`))) return;
    instructions = [...instructions, { step: instructions.length + 1, title, description }];
  };
  if (doors.length) addStep("Hang the doors", "Screw the hinges to each door and the case, and fit a pull on the door.", /hinge/i);
  if (hasLid) addStep("Hinge the lid", "Screw the hinges along the lid and fit the stay so the lid cannot slam.", /\bstay\b/i);
  if (drawers.length) addStep("Set the drawers on the slides", "Screw a slide or runner for each drawer, then set the drawer on it.", /slide|runner/i);
  if (wantsSuspended(prompt, mount)) addStep("Hang it", "Screw the eye bolts in, then hang the piece from the chain or rope.", /eye/i);
  if (wantsWallMount(prompt, mount)) {
    if (!bom.some((line) => /cleat/i.test(line.name))) bom = [...bom, { name: "French cleat", quantity: 1, unit: "each", estimatedCost: 8, searchQuery: "french cleat" }];
    if (!bom.some((line) => /anchor/i.test(line.name))) bom = [...bom, { name: "Wall anchor", quantity: 4, unit: "each", estimatedCost: 6, searchQuery: "wall anchor" }];
    addStep("Hang it on the French cleat", "Screw the French cleat to the wall with anchors, then set the piece on the cleat.", /cleat/i);
  }
  if (/sandbox|sand box/i.test(prompt) && !bom.some((line) => /landscape fabric/i.test(line.name))) {
    bom = [...bom, { name: "Landscape fabric", quantity: 1, unit: "each", estimatedCost: 12, searchQuery: "landscape fabric" }];
    project = { ...project, notes: [...(project.notes ?? []), "Open bottom: staple landscape fabric across the base. There is no solid wood floor."] };
  }
  if (moveOf(prompt) === "sorter") {
    const bags = binCount(prompt) ?? Math.max(1, project.panels.filter((panel) => /bin frame/i.test(panel.name)).length);
    if (!bom.some((line) => /bag|bin/i.test(line.name))) bom = [...bom, { name: "Canvas laundry bag", quantity: bags, unit: "each", estimatedCost: 8 * bags, searchQuery: "canvas laundry bag" }];
  }
  const species = namedLumberFromPrompt(prompt);
  const notes = [...(project.notes ?? [])];
  project = {
    ...project,
    name: wholeName(project.name, prompt),
    notes: notes.filter((note) => noteQuotesPrompt(note, prompt)),
  };
  const aligned = alignBuyToCuts({ ...plan, bom: dedupePulls(bom, doors.length, drawers.length), instructions, totals: { ...plan.totals, estCostUsd: price(bom) } });
  const planOut = syncSummary(dropUnusedStock(stampSpecies(coverCuts(aligned), prompt)));
  const speciesWord = /\b(?:cedar|pine|oak|walnut|maple|cherry|birch|poplar|redwood|polycarbonate|acrylic|pressure-treated)\b/i;
  let keptNotes = (project.notes ?? []).filter((note) => {
    if (/^Asked for /i.test(note)) return true;
    const words = note.match(new RegExp(speciesWord.source, "gi")) ?? [];
    return words.every((word) => buyListsStock(planOut.bom, word));
  });
  if (species && !buyListsStock(planOut.bom, species.display) && !buyListsStock(planOut.bom, species.id)) {
    keptNotes = [...keptNotes, `Asked for ${species.display}. The Buy is the stock listed, not ${species.display.toLowerCase()}.`];
  }
  return { project: { ...project, notes: keptNotes }, plan: planOut };
}

/** One pull or knob row for the doors, and one for the drawers. */
export function dedupePulls(bom: BuildPlan["bom"], doors: number, drawers: number): BuildPlan["bom"] {
  const pull = (name: string) => /\b(?:pull|knob|handle)\b/i.test(name);
  const pulls = bom.filter((line) => pull(line.name));
  if (pulls.length <= 1) return bom;
  const rest = bom.filter((line) => !pull(line.name));
  const sets = [
    doors > 0 ? { name: "Door pull", quantity: doors } : null,
    drawers > 0 ? { name: "Drawer knob", quantity: drawers } : null,
  ].filter((row): row is { name: string; quantity: number } => !!row);
  const rows = sets.length ? sets : [{ name: pulls[0].name, quantity: pulls[0].quantity }];
  return [...rest, ...rows.map((row) => ({ name: row.name, quantity: row.quantity, unit: "each", estimatedCost: 4 * row.quantity, searchQuery: row.name.toLowerCase() }))];
}

/** A stock row no cut uses is not a Buy line. Hardware stays. */
export function dropUnusedStock(plan: BuildPlan): BuildPlan {
  const used = new Set(plan.cutList.map((cut) => cut.id.split("|")[0]));
  const bom = plan.bom.filter((line) => {
    const item = line.catalogId ? getCatalogItem(line.catalogId) : undefined;
    if (!item || (item.formFactor !== "sheet" && item.formFactor !== "board")) return true;
    return !!line.catalogId && used.has(line.catalogId);
  });
  return { ...plan, bom };
}

/** The Check card's ~$ line is the Buy total, after every later price change. */
export function syncSummary(plan: BuildPlan): BuildPlan {
  const sum = price(plan.bom);
  const shown = sum >= 100 ? sum.toFixed(0) : sum.toFixed(2);
  const summary = /~\$[\d,]+(?:\.\d+)?/.test(plan.feasibility?.summary ?? "")
    ? plan.feasibility.summary.replace(/~\$[\d,]+(?:\.\d+)?/, `~$${shown}`)
    : plan.feasibility?.summary ?? "";
  return { ...plan, feasibility: { ...(plan.feasibility ?? { status: "ok", issues: [] }), summary }, totals: { ...plan.totals, estCostUsd: sum } };
}

/** A note that says the person typed a stock must quote words that are actually in the prompt. */
export function noteQuotesPrompt(note: string, prompt: string): boolean {
  const claims = [
    ...note.matchAll(/\binstead of (?:the )?([^.,]+?) you typed\b/gi),
    ...note.matchAll(/\byou typed ([^.,]+)/gi),
    ...note.matchAll(/[“"]([^”"]+)[”"]/g),
  ];
  return claims.every((claim) => {
    const words = claim[1].replace(/^(?:a|an|the)\s+/i, "").trim().toLowerCase();
    return words.length < 2 || prompt.toLowerCase().includes(words);
  });
}

const NAME_TRAIL = /^(?:to|for|of|and|or|with|from|a|an|the|somewhere|something|wide|tall|deep|long|high)$/i;

/** Drop a dangling preposition so the name is a noun, not "Somewhere To". */
export function wholeName(name: string, prompt: string): string {
  const clean = (value: string) => value.trim().split(/\s+/).filter((word) => word && !NAME_TRAIL.test(word));
  const words = clean(name);
  const chosen = words.length ? words : clean(askedTitle(prompt));
  if (!chosen.length) return name;
  return chosen.map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(" ");
}

/** A species the catalog stocks keeps its name on the Buy. A plain 2×6 is not cedar. */
function stampSpecies(plan: BuildPlan, prompt: string): BuildPlan {
  const species = namedLumberFromPrompt(prompt);
  if (!species) return plan;
  const bom = plan.bom.map((line) => {
    if (speciesOfBoardLabel(line.name)) return line;
    const item = line.catalogId ? getCatalogItem(line.catalogId) : undefined;
    if (!item || item.category !== "lumber") return line;
    const size = item.name.match(/(\d+\s*[×x]\s*\d+)/)?.[1]?.replace(/x/gi, "×");
    if (!size) return line;
    return { ...line, name: `${species.display} ${size}` };
  });
  return { ...plan, bom, totals: { ...plan.totals, estCostUsd: price(bom) } };
}

/** Hanging planter, basket, or swing: chain, rope, or a hook. Not a wall cleat. */
export function wantsSuspended(prompt: string, mount = ""): boolean {
  if (/\b(?:freestanding|floor)\b/i.test(mount)) return false;
  const text = `${mount} ${prompt}`;
  if (/\bwall[-\s]?mounted\b/i.test(text) && !/\b(?:hang(?:ing)?|hung|suspend)/i.test(text)) return false;
  if (/\b(?:hang|suspend)/i.test(mount) && !/\bwall/i.test(mount)) return true;
  return /\b(?:hang(?:ing)?|hung|suspend(?:ed)?|baskets?|swings?)\b/i.test(prompt);
}

/** Wall, cleat, or mounted, from the prompt or the spec's mount field. A hanging build is not a cleat. */
export function wantsWallMount(prompt: string, mount = ""): boolean {
  if (wantsSuspended(prompt, mount)) return false;
  if (/\b(?:freestanding|floor)\b/i.test(mount)) return false;
  if (/\b(?:wall|cleat)\b/i.test(mount)) return true;
  if (/\bmounted\b/i.test(mount) && !/\b(?:unmounted|hang)/i.test(mount)) return true;
  if (/\b(?:walls?|wall[-\s]?mounted|cleats?)\b/i.test(prompt)) return true;
  return /\bmounted\b/i.test(prompt) && !/\b(?:unmounted|hang)/i.test(prompt);
}

/** Cedar, pine, and the other species words, matched against Buy names and ids. */
export function buyListsStock(bom: { name: string; catalogId?: string; notes?: string; searchQuery?: string }[], word: string): boolean {
  const text = bom.map((line) => `${line.name} ${line.catalogId ?? ""} ${line.notes ?? ""} ${line.searchQuery ?? ""}`).join(" ").toLowerCase();
  return text.includes(word.toLowerCase());
}

/** Sheet Buy is the nested face area, one layer, not one sheet per offcut and not a stack of the part's thickness. */
export function fitSheetBuy(project: YardProject, plan: BuildPlan): BuildPlan {
  const bom = plan.bom.map((line) => {
    const item = line.catalogId ? getCatalogItem(line.catalogId) : undefined;
    if (!item || item.formFactor !== "sheet") return line;
    const sheet = (item.dims.length ?? 96) * (item.dims.width ?? 48);
    if (!(sheet > 0)) return line;
    let area = 0;
    for (const panel of project.panels) {
      if (panel.materialId !== item.id) continue;
      const face = panel.blank
        ? panel.blank.lengthIn * panel.blank.widthIn
        : [panel.size.width, panel.size.height, panel.size.depth].sort((a, b) => a - b).slice(1).reduce((prod, n) => prod * n, 1);
      area += face;
    }
    if (!(area > 0)) return line;
    const quantity = Math.max(1, Math.ceil(area / sheet));
    return {
      ...line,
      quantity,
      unit: quantity === 1 ? "sheet" : "sheets",
      estimatedCost: item.unitCostUsd != null ? item.unitCostUsd * quantity : line.estimatedCost,
    };
  });
  const estCostUsd = Math.round(bom.reduce((sum, line) => sum + (line.estimatedCost ?? 0), 0) * 100) / 100;
  return { ...plan, bom, totals: { ...plan.totals, estCostUsd } };
}

export function compilePartsSpec(spec0: PartsSpec, userPrompt: string): Compiled | CompileFailure {
  if (ambiguousFootprint(userPrompt)) return { ok: false, error: "unit-less size is ambiguous" };
  let spec = applyFootprint(applyAsk(resolveStock(spec0, userPrompt), userPrompt), userPrompt);
  if (moveOf(userPrompt) === "counter" && !typedSizes(userPrompt).some((row) => row.axis === "H")) {
    spec = { ...spec, size: { ...spec.size, height: spec.size.height >= 30 && spec.size.height <= 42 ? spec.size.height : 36 } };
  }
  const problem = openingProblem(spec);
  if (problem) return { ok: false, error: problem };
  const canonical = canonicalPrompt(spec, userPrompt);
  try {
    const moved = moveRecipe(spec, userPrompt);
    if (moved) {
      const built = buildRecipe(moved, canonical, spec.stock, { ...spec.size });
      const done = finishProject(withJoin({ ...built.project, primaryMaterialId: spec.stock }, spec), spec, userPrompt);
      if (!legsMeet(done.project)) return { ok: false, error: "decline to the engine: legs do not meet the carcass" };
      return { ok: true, via: "recipe", canonical, spec, ...done, recipe: moved };
    }
    if (!needsRecipe(spec, userPrompt)) {
      const fitted = withJoin(buildFitted(fittedSpec(spec), canonical, false, spec.stock), spec);
      const done = finishProject(fitted, spec, userPrompt);
      if (!legsMeet(done.project)) return { ok: false, error: "decline to the engine: legs do not meet the carcass" };
      return { ok: true, via: "fitted", canonical, spec, ...done, recipe: null };
    }
    const recipe = isWallBoard(spec, userPrompt) ? wallBoardRecipe(spec) : isFrame(spec, userPrompt) ? frameRecipe(spec) : carcassRecipe(spec);
    const built = buildRecipe(recipe, canonical, spec.stock, { ...spec.size });
    const done = finishProject(withJoin({ ...built.project, primaryMaterialId: spec.stock }, spec), spec, userPrompt);
    if (!legsMeet(done.project)) return { ok: false, error: "decline to the engine: legs do not meet the carcass" };
    return { ok: true, via: "recipe", canonical, spec, ...done, recipe };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `the engine threw while building this spec: ${message.slice(0, 180)}` };
  }
}
