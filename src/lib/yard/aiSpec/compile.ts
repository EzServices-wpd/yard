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
import { getCatalogItem } from "../catalog";
import type { HouseAffordance, HouseFamily } from "../family";
import { buildFitted } from "../fittedBuild";
import { isOutdoorPrompt } from "../outdoor";
import { buildRecipe } from "../recipeBuild";
import { buildPlan } from "../report";
import type { Recipe, RecipePart } from "../recipes";
import type { BuildPlan, FittedProgram, FittedSpec, YardProject } from "../types";
import type { PartsSpec } from "./schema";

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
  project: YardProject;
  plan: BuildPlan;
  recipe: Recipe | null;
};

export type CompileFailure = { ok: false; error: string };

/** Inches, from the catalog. Sheet goods use thickness. A board uses its smaller face. */
export function stockThickness(id: string): number {
  const item = getCatalogItem(id);
  if (!item) return 0.75;
  if (item.formFactor === "sheet") return item.dims.thickness ?? 0.75;
  const faces = [item.dims.thickness, item.dims.height, item.dims.width].filter((n): n is number => !!n && n > 0);
  return faces.length ? Math.min(...faces) : 0.75;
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
      bays: spec.dividers > 0 ? spec.dividers + 1 : banks > 1 ? banks : undefined,
      kneeW: spec.template === "desk" ? spec.kneeIn ?? (spec.drawers.count > 0 ? 24 : undefined) : undefined,
      rod: fam.rod || undefined,
    },
    family: fam.family,
    affordances: fam.affordances,
    typedAxes: { width: true, height: true, depth: true },
  };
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
  for (let i = 0; i < 3; i++) {
    if (box[i] + box[i + 3] > 1) box[i + 3] = Math.max(0.005, 1 - box[i]);
  }
  return box;
}

function recipeBase(spec: PartsSpec, parts: RecipePart[], defining: string[]): Recipe {
  const stock = spec.stock;
  const sheet = stock.startsWith("plywood-") ? stock : "plywood-3-4-4x8";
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
    parts,
    notes: ["Parts spec compiled into a recipe. Lengths come from the spec size and the stock thickness."],
  };
}

/** A box of sides, top, bottom, optional back, shelves, dividers and doors. Shares are code, not model output. */
function carcassRecipe(spec: PartsSpec): Recipe {
  const size = spec.size;
  const T = stockThickness(spec.stock);
  const { width: W, height: H, depth: D } = size;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const back = spec.carcass.back;
  const z0 = back ? T : 0;
  const depth = (spec.doors > 0 ? D - T : D) - z0;
  const parts: RecipePart[] = [
    { role: "side", name: "Left side", kind: "panel", box: s(0, 0, 0, T, H, D) },
    { role: "side", name: "Right side", kind: "panel", box: s(W - T, 0, 0, T, H, D) },
    { role: "bottom", name: "Bottom", kind: "panel", box: s(T, 0, 0, W - 2 * T, T, D), on: ["Left side", "Right side"] },
    { role: "top", name: "Top", kind: "panel", box: s(T, H - T, 0, W - 2 * T, T, D), on: ["Left side", "Right side"] },
  ];
  if (back) {
    parts.push({ role: "back", name: "Back", kind: "panel", box: s(T, T, 0, W - 2 * T, H - 2 * T, T), on: ["Left side", "Right side", "Bottom", "Top"] });
  }
  const shelves = spec.shelves;
  if (shelves > 0 && depth > T) {
    const inner = H - 2 * T;
    const gap = (inner - shelves * T) / (shelves + 1);
    for (let i = 0; i < shelves; i++) {
      const y = T + gap * (i + 1) + T * i;
      parts.push({
        role: "shelf",
        name: shelves === 1 ? "Shelf" : `Shelf ${i + 1}`,
        kind: "panel",
        box: s(T, y, z0, W - 2 * T, T, depth),
        on: ["Left side", "Right side"],
      });
    }
  }
  const dividers = spec.dividers;
  if (dividers > 0 && depth > T) {
    const inner = W - 2 * T;
    const gap = (inner - dividers * T) / (dividers + 1);
    for (let i = 0; i < dividers; i++) {
      const x = T + gap * (i + 1) + T * i;
      parts.push({
        role: "divider",
        name: `Divider ${i + 1}`,
        kind: "panel",
        box: s(x, T, z0, T, H - 2 * T, depth),
        on: ["Bottom", "Top"],
      });
    }
  }
  if (spec.doors > 0) {
    const leaf = W / spec.doors;
    for (let i = 0; i < spec.doors; i++) {
      const on = ["Top", "Bottom"];
      if (i === 0) on.push("Left side");
      if (i === spec.doors - 1) on.push("Right side");
      parts.push({
        role: "door",
        name: spec.doors === 1 ? "Door" : `Door ${i + 1}`,
        kind: "cover",
        box: s(i * leaf, 0, D - T, leaf, H, T),
        on,
      });
    }
  }
  return recipeBase(spec, parts, ["side"]);
}

/** Four legs, a top, and aprons. Used when custom asks for a frame and no carcass parts. */
function frameRecipe(spec: PartsSpec): Recipe {
  const size = spec.size;
  const T = 0.75;
  const leg = 1.5;
  const { width: W, height: H, depth: D } = size;
  const s = (x: number, y: number, z: number, w: number, h: number, d: number) => share(size, x, y, z, w, h, d);
  const parts: RecipePart[] = [
    { role: "leg", name: "Leg 1", kind: "member", stock: "lumber-2x2-8", box: s(0, 0, 0, leg, H - T, leg) },
    { role: "leg", name: "Leg 2", kind: "member", stock: "lumber-2x2-8", box: s(W - leg, 0, 0, leg, H - T, leg) },
    { role: "leg", name: "Leg 3", kind: "member", stock: "lumber-2x2-8", box: s(0, 0, D - leg, leg, H - T, leg) },
    { role: "leg", name: "Leg 4", kind: "member", stock: "lumber-2x2-8", box: s(W - leg, 0, D - leg, leg, H - T, leg) },
    { role: "top", name: "Top", kind: "panel", box: s(0, H - T, 0, W, T, D), on: ["Leg 1", "Leg 2", "Leg 3", "Leg 4"] },
  ];
  if (spec.legs.apron) {
    const apronH = 3.5;
    const apronT = 0.75;
    const y = H - T - apronH;
    parts.push(
      { role: "apron", name: "Front apron", kind: "member", stock: "lumber-1x4-8", box: s(leg, y, 0, W - 2 * leg, apronH, apronT), on: ["Leg 1", "Leg 2"] },
      { role: "apron", name: "Back apron", kind: "member", stock: "lumber-1x4-8", box: s(leg, y, D - apronT, W - 2 * leg, apronH, apronT), on: ["Leg 3", "Leg 4"] },
      { role: "apron", name: "Left apron", kind: "member", stock: "lumber-1x4-8", box: s(0, y, leg, apronT, apronH, D - 2 * leg), on: ["Leg 1", "Leg 3"] },
      { role: "apron", name: "Right apron", kind: "member", stock: "lumber-1x4-8", box: s(W - apronT, y, leg, apronT, apronH, D - 2 * leg), on: ["Leg 2", "Leg 4"] },
    );
  }
  return recipeBase(spec, parts, ["leg", "top"]);
}

function isFrame(spec: PartsSpec): boolean {
  return spec.legs.count === 4 && spec.shelves === 0 && spec.dividers === 0 && spec.doors === 0 && spec.drawers.count === 0;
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

export function compilePartsSpec(spec: PartsSpec, userPrompt: string): Compiled | CompileFailure {
  const problem = openingProblem(spec);
  if (problem) return { ok: false, error: problem };
  const canonical = canonicalPrompt(spec, userPrompt);
  try {
    if (spec.template !== "custom") {
      const project = withJoin(buildFitted(fittedSpec(spec), canonical, false, spec.stock), spec);
      const plan = buildPlan(project);
      return { ok: true, via: "fitted", canonical, project, plan, recipe: null };
    }
    const recipe = isFrame(spec) ? frameRecipe(spec) : carcassRecipe(spec);
    const built = buildRecipe(recipe, canonical, spec.stock, { ...spec.size });
    const project = withJoin(built.project, spec);
    const plan = buildPlan(project);
    return { ok: true, via: "recipe", canonical, project, plan, recipe };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `the engine threw while building this spec: ${message.slice(0, 180)}` };
  }
}
