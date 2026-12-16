import { FORGE_CATALOG, getCatalogItem } from "../catalog";
import { nestBoardCount, nestSheetCount } from "../aiSpec/compile";
import { boardPickOf, boardPriceUsd, pickNearestPricedLength, type BoardPick } from "../pricedStock";
import { spanFindings } from "../spanCheck";
import { orderStepsBySupport } from "../supportOrder";
import type { AssemblyStep, BomLine, BuildPlan, CutLine, Panel, PanelType, YardProject } from "../types";
import type { BoardPlan, PlanFix, Pose, Vec3 } from "./schema";
import { dressedThickness, isWallHung, localSize } from "./solve";

/**
 * Turns a solved plan into a Yard project, a cut list, and a Buy list.
 * This file does not take the person's sentence. Species and prices come from each part's stock record.
 */

const SPECIES = ["cedar", "pine", "oak", "walnut", "maple", "cherry", "birch", "poplar", "redwood", "spruce", "fir", "hemlock"];

export type CompiledBoard = {
  project: YardProject;
  buy: BuildPlan;
};

function panelType(role: string): PanelType {
  const key = role.toLowerCase();
  if (key === "leg" || key === "post") return "upright";
  if (key === "shelf") return "shelf";
  if (key === "top" || key === "seat") return "top";
  if (key === "rail" || key === "rung" || key === "apron") return "rail";
  if (key === "door") return "door";
  if (key === "back") return "back";
  if (key === "bottom") return "bottom";
  return "side";
}

function itemText(id: string): string {
  const item = getCatalogItem(id);
  if (!item) return "";
  return `${item.name} ${item.brand ?? ""} ${item.searchQuery ?? ""} ${(item.aliases ?? []).join(" ")}`.toLowerCase();
}

function speciesOnItem(id: string): string[] {
  const text = itemText(id);
  return SPECIES.filter((species) => text.includes(species));
}

/** The halves of a French cleat: cut parts named cleat in a plan that says French cleat or joins two cleats. */
function frenchCleats(plan: BoardPlan): Set<string> {
  const words = (part: BoardPlan["parts"][number]) => `${part.name} ${part.role}`;
  const halves = plan.parts.filter((part) => part.stock.kind !== "hardware" && /cleat/i.test(words(part)));
  const says = plan.parts.some((part) => /french/i.test(words(part))) || plan.features.some((feature) => /french cleat/i.test(feature.phrase));
  const paired = halves.some((half) => halves.some((other) => other.id !== half.id && plan.joints.some((joint) => (joint.a === half.id && joint.b === other.id) || (joint.b === half.id && joint.a === other.id))));
  return new Set(says || paired ? halves.map((part) => part.id) : []);
}

const RIP_NOTE = "Rip at 45° along the length, so the bevel of one half hooks over the other.";

function cutNote(pose: Pose, ripped = false, part?: BoardPlan["parts"][number]): string {
  const notes: string[] = [];
  if (ripped) notes.push(RIP_NOTE);
  for (const op of part?.ops ?? []) {
    if (op.kind !== "shape") continue;
    const profile = op.profile ?? "curve";
    notes.push(profile === "round" ? `Round over the corners and edges${op.rise ? ` to a ${op.rise} in radius` : ""}.` : `Cut the ${profile === "scallop" ? "scalloped edge" : profile === "arch" ? "arch" : "curve"}${op.rise ? `, ${op.rise} in deep at its deepest` : ""}, along the length.`);
  }
  for (const turn of pose.rotations) {
    if (Math.abs(turn.degrees) > 0.1 && !ripped) notes.push(`Set this piece at ${turn.degrees}° about the ${turn.axis} axis.`);
  }
  for (const miter of pose.miters) notes.push(`Miter the ${miter.end} ${miter.degrees}° off square.`);
  if (pose.taper) notes.push(`Taper from ${pose.taper.from} in to ${pose.taper.to} in along the length.`);
  return notes.join(" ");
}

/** Mitered pieces joined to other mitered pieces: a frame, drawn corner to corner, so the drawn length is the long point. */
function frameMembers(plan: BoardPlan, poses: Pose[]): Set<string> {
  const mitered = new Set(poses.filter((pose) => pose.miters.length > 0 && !pose.rotations.some((turn) => Math.abs(turn.degrees) > 0.1)).map((pose) => pose.id));
  const out = new Set<string>();
  for (const joint of plan.joints) {
    if (mitered.has(joint.a) && mitered.has(joint.b)) { out.add(joint.a); out.add(joint.b); }
  }
  return out;
}

function blankLength(plan: BoardPlan, pose: Pose, framed?: Set<string>): number {
  const part = plan.parts.find((item) => item.id === pose.id);
  if (!part) return 0;
  let length = part.stock.length;
  const thick = part.stock.actual.thick;
  if (!framed?.has(pose.id)) for (const miter of pose.miters) length += thick * Math.tan((miter.degrees * Math.PI) / 180);
  return Math.round(length * 1000) / 1000;
}

/** Boards edge-glued for one face that no single board is wide enough for: the strip width and how many. */
function glueUp(part: BoardPlan["parts"][number]): { face: number; strips: number } | null {
  if (part.stock.kind !== "board") return null;
  const spec = parseStock(part.stock.nominal);
  const widest = widestBoard(part.stock.actual.thick);
  const limit = Math.min(spec?.face ?? Infinity, widest);
  if (part.stock.actual.face <= limit + 0.15) return null;
  // A named board that exists is used as the strip; otherwise a 6 in board, which glues flat and is easy to find.
  const face = spec?.face != null && spec.face <= widest + 0.15 ? spec.face : Math.min(5.5, widest);
  return { face, strips: Math.ceil(part.stock.actual.face / face - 0.02) };
}

/** Ends of a bought board are rarely square or clean: a cut is taken from a board at least this much longer. */
const TRIM_INCHES = 1;

function plyInches(thick: number): 0.25 | 0.5 | 0.75 | null {
  if (thick >= 0.71 && thick <= 0.78) return 0.75;
  if (Math.abs(thick - 0.5) <= 0.06) return 0.5;
  if (Math.abs(thick - 0.25) <= 0.05) return 0.25;
  return null;
}

/** The largest sheet sold: 4×8. */
const SHEET_L = 96;
const SHEET_W = 48;

/** Whether a panel fits on one 4×8 sheet, either way round. */
function fitsSheet(length: number, width: number): boolean {
  const long = Math.max(length, width);
  const short = Math.min(length, width);
  return long <= SHEET_L + 1e-6 && short <= SHEET_W + 1e-6;
}

/** A panel larger than a sheet, cut into the fewest equal pieces that each fit one; a panel that fits stays whole. */
function sheetPieces(length: number, width: number): [number, number][] {
  if (fitsSheet(length, width)) return [[length, width]];
  let best: { a: number; b: number } | null = null;
  for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) {
    if (!fitsSheet(length / a, width / b) || (best && a * b >= best.a * best.b)) continue;
    best = { a, b };
  }
  if (!best) return [[length, width]];
  return Array.from({ length: best.a * best.b }, () => [length / best!.a, width / best!.b] as [number, number]);
}

/** The plan says a panel is pieced from several sheets: its name or role, or a feature, names a seam. */
function seamDeclared(plan: BoardPlan, part: BoardPlan["parts"][number]): boolean {
  const seam = /\b(?:seams?|seamed|pieced|spliced|two[- ]piece|joined panels?|butt[- ]joined)\b/i;
  return seam.test(`${part.name} ${part.role}`) || plan.features.some((feature) => seam.test(feature.phrase) && (feature.partIds ?? []).includes(part.id));
}

function sheetStock(thick: number, label: string): { id?: string; price?: number; name: string } {
  const band = plyInches(thick);
  const id = !band ? undefined : label === "4×8"
    ? (band === 0.25 ? "plywood-1-4-4x8" : band === 0.5 ? "plywood-1-2-4x8" : "plywood-3-4-4x8")
    : label === "2×4"
      ? (band === 0.25 ? "plywood-1-4-2x4" : band === 0.5 ? "plywood-1-2-2x4" : "plywood-3-4-2x4")
      : undefined;
  const item = id ? getCatalogItem(id) : undefined;
  if (item) return { id, price: boardPriceUsd(item) ?? undefined, name: item.name };
  const full = getCatalogItem(thick <= 0.3 ? "plywood-1-4-4x8" : thick <= 0.6 ? "plywood-1-2-4x8" : "plywood-3-4-4x8");
  return { name: `${thick} in plywood 4×4`, price: full?.unitCostUsd != null ? Math.round(full.unitCostUsd * 0.5 * 100) / 100 : undefined };
}

const SECTION: Record<string, [number, number]> = {
  "1x2": [0.75, 1.5], "1x3": [0.75, 2.5], "1x4": [0.75, 3.5], "1x6": [0.75, 5.5], "1x8": [0.75, 7.25], "1x10": [0.75, 9.25], "1x12": [0.75, 11.25],
  "2x2": [1.5, 1.5], "2x4": [1.5, 3.5], "2x6": [1.5, 5.5], "2x8": [1.5, 7.25], "2x10": [1.5, 9.25], "2x12": [1.5, 11.25], "4x4": [3.5, 3.5],
};

function normNominal(nominal: string | undefined): string {
  return (nominal ?? "").toLowerCase().replace(/\s+/g, "").replace(/×/g, "x");
}

type StockSpec = { thick: number; face: number | null; min: number; max: number };

/** A stock spec. Quarters are dressed sizes: 4/4 is 0.75, 8/4 is 1.5 or 1.75. 3/4 plywood is 0.71 to 0.75. */
function parseStock(nominal: string | undefined): StockSpec | null {
  const key = normNominal(nominal);
  if (!key) return null;
  const ply = /ply|sheet/.test(key);
  if (ply && /3\/4|0\.75/.test(key)) return { thick: 0.75, face: null, min: 0.71, max: 0.75 };
  if (ply && /1\/2|0\.5/.test(key)) return { thick: 0.5, face: null, min: 0.45, max: 0.55 };
  if (ply && /1\/4|0\.25/.test(key)) return { thick: 0.25, face: null, min: 0.2, max: 0.3 };
  const quarter = key.match(/^(\d+)\/4$/);
  if (quarter) {
    const n = Number(quarter[1]);
    if (n === 4) return { thick: 0.75, face: null, min: 0.75, max: 0.8125 };
    if (n === 8) return { thick: 1.5, face: null, min: 1.5, max: 1.75 };
    if (n === 5) return { thick: 1, face: null, min: 1, max: 1.125 };
    if (n === 6) return { thick: 1.25, face: null, min: 1.25, max: 1.375 };
    const rough = n / 4;
    return { thick: rough, face: null, min: rough * 0.75, max: rough };
  }
  const known = SECTION[key];
  if (known) return { thick: known[0], face: known[1], min: known[0] - 0.06, max: known[0] + 0.06 };
  // Nominal lumber named by two whole numbers (1x16, 2x14) is a dressed size: a 1x is 0.75 in thick.
  const whole = key.match(/^(\d+)x(\d+)$/);
  const dressed = whole ? dressedThickness(key) : null;
  if (whole && dressed != null) {
    const wide = Math.max(Number(whole[1]), Number(whole[2]));
    return { thick: dressed, face: wide <= 7 ? wide - 0.5 : wide - 0.75, min: dressed - 0.06, max: dressed + 0.06 };
  }
  const pair = key.match(/^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/);
  if (pair) {
    const a = Number(pair[1]);
    const b = Number(pair[2]);
    const thick = Math.min(a, b);
    return { thick, face: Math.max(a, b), min: thick - 0.06, max: thick + 0.06 };
  }
  const one = key.match(/^(\d+(?:\.\d+)?)(?:in|inch|")$/);
  if (one) {
    const n = Number(one[1]);
    return { thick: n, face: n, min: n - 0.06, max: n + 0.06 };
  }
  return null;
}

/** A dowel or rod named by its diameter: 1/2 dowel, 3/4 in dowel, 0.5 rod, 1-1/4 dowel. */
function parseDowel(nominal: string | undefined): StockSpec | null {
  const key = normNominal(nominal);
  const mixed = key.match(/(\d+)-(\d+)\/(\d+)/);
  const frac = key.match(/(\d+)\/(\d+)/);
  const dec = key.match(/(\d*\.\d+|\d+)/);
  const d = mixed ? Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]) : frac ? Number(frac[1]) / Number(frac[2]) : dec ? Number(dec[1]) : NaN;
  if (!Number.isFinite(d) || d <= 0 || d > 4) return null;
  return { thick: d, face: d, min: d - 0.06, max: d + 0.06 };
}

function thicknessFits(actual: number, spec: StockSpec): boolean {
  return actual >= spec.min - 0.001 && actual <= spec.max + 0.001;
}

/** Widest single board the catalog sells near this thickness. */
function widestBoard(thick: number): number {
  const faces = FORGE_CATALOG.map(boardPickOf).filter((board): board is BoardPick => !!board && Math.abs(board.thick - thick) < 0.2).map((board) => board.width);
  return faces.length ? Math.max(...faces) : 11.25;
}

function sectionPrice(thick: number, face: number): { id: string; price: number; length: number } | null {
  const boards = FORGE_CATALOG.map(boardPickOf).filter((board): board is BoardPick => !!board && Math.abs(board.thick - thick) < 0.08 && Math.abs(board.width - face) < 0.15);
  if (!boards.length) return null;
  const want: BoardPick = { id: "want", length: 96, width: face, thick, price: null };
  const picked = pickNearestPricedLength(want, boards) ?? boards.find((board) => board.price != null && board.price > 0);
  if (!picked?.price) return null;
  return { id: picked.id, price: picked.price, length: picked.length };
}

/**
 * How far a joint may enter the host, in inches. A screw or a glue line only needs the faces to meet.
 * A mortise takes a tenon length. A dado takes a dado depth. The solver can read these same numbers.
 */
export const JOINT_ALLOWANCE: Record<string, number> = {
  screw: 0.25,
  glue: 0.125,
  pocket: 0.75,
  dowel: 1,
  hinge: 0.25,
  hang: 0.25,
  mortise: 1.5,
  tenon: 1.5,
  dado: 0.375,
  "half-lap": 0.75,
  notch: 0.75,
  bridle: 1.5,
};

function opSize(plan: BoardPlan, part: BoardPlan["parts"][number], kind: string): { width: number; height: number } | null {
  const features = plan.features.filter((feature) => feature.partIds.length === 0 || feature.partIds.includes(part.id));
  for (const feature of features) {
    if (!claimMatches(feature.phrase, kind)) continue;
    const text = feature.phrase;
    const dia = text.match(/(\d+(?:\.\d+)?)\s*(?:in(?:ch|ches)?|")?\s*(?:diameter|dia)\b/i)
      ?? text.match(/\b(?:diameter|dia)\s*(?:of\s*)?(\d+(?:\.\d+)?)/i);
    if (dia) {
      const across = Number(dia[1]);
      const depth = text.match(/(\d+(?:\.\d+)?)\s*(?:in(?:ch|ches)?|")?\s*deep/i);
      return { width: across, height: depth ? Number(depth[1]) : across };
    }
    const pair = text.match(/(\d+(?:\.\d+)?)\s*(?:in(?:ch|ches)?|")?\s*(?:by|x|×)\s*(\d+(?:\.\d+)?)/i);
    if (pair) return { width: Number(pair[1]), height: Number(pair[2]) };
  }
  return null;
}

function claimMatches(phrase: string, kind: string): boolean {
  const text = phrase.toLowerCase();
  if (kind === "cutout" || kind === "hole") return /entrance|cut-?out|hole|recess/.test(text);
  if (kind === "taper") return /taper/.test(text);
  return text.includes(kind);
}

function stockLabel(plan: BoardPlan, pose: Pose): string {
  const part = plan.parts.find((item) => item.id === pose.id);
  if (!part) return pose.name;
  if (part.stock.price.source === "listing") return getCatalogItem(part.stock.price.catalogId)?.name ?? part.stock.price.catalogId;
  const bits = [part.stock.species, part.stock.nominal].filter(Boolean).join(" ");
  return bits || pose.name;
}

export function compileBoard(plan: BoardPlan, poses: Pose[]): CompiledBoard {
  const framed = frameMembers(plan, poses);
  const cleats = frenchCleats(plan);
  const baseId = (id: string) => id.split("~")[0];
  const glued = new Map(plan.parts.map((part) => [part.id, glueUp(part)] as const).filter((entry): entry is readonly [string, { face: number; strips: number }] => !!entry[1]));
  const panels: Panel[] = poses.map((pose) => {
    const part = plan.parts.find((item) => item.id === pose.id)!;
    const listing = part.stock.price.source === "listing" ? part.stock.price.catalogId : "lumber-1x4-8";
    const note = cutNote(pose, cleats.has(baseId(pose.id)), part);
    const turns = pose.rotations.filter((turn) => Math.abs(turn.degrees) > 0.1);
    return {
      id: pose.id,
      type: panelType(part.role),
      name: part.name,
      position: { ...pose.position },
      size: { ...pose.size },
      materialId: listing,
      ...(turns.length ? { rotation: turns[0], rotations: turns } : {}),
      ...(pose.taper ? { taper: pose.taper } : {}),
      ...(() => {
        const cutouts = (part.ops ?? []).flatMap((op, index) => {
          if (op.kind === "taper") return [];
          const size = opSize(plan, part, op.kind);
          if (!size) return [];
          return [{ id: `${pose.id}-${op.kind}-${index}`, x: 0, y: 0, width: size.width, height: size.height, label: op.kind }];
        });
        return cutouts.length ? { cutouts } : {};
      })(),
      ...(note ? { cutNote: note } : {}),
      blank: {
        lengthIn: blankLength(plan, pose, framed),
        widthIn: part.stock.kind === "dowel" ? part.stock.actual.thick : part.stock.actual.face,
        thicknessIn: part.stock.actual.thick,
      },
    };
  });
  const spanOf = (axis: keyof Vec3) => {
    const lo = Math.min(...poses.map((pose) => pose.bounds.min[axis]));
    const hi = Math.max(...poses.map((pose) => pose.bounds.max[axis]));
    return Math.max(1, Math.round((hi - lo) * 1000) / 1000);
  };
  const project: YardProject = {
    id: `board-${plan.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    name: plan.name,
    prompt: "",
    kind: "custom",
    overall: { width: spanOf("x"), height: spanOf("y"), depth: spanOf("z") },
    instances: [],
    panels,
    primaryMaterialId: panels[0]?.materialId ?? "lumber-1x4-8",
    notes: [],
    assumptions: { load: "medium", units: "inches", installMode: "freestanding", wallType: "wood_stud" },
  };
  const cuts: CutLine[] = poses.filter((pose) => {
    const part = plan.parts.find((item) => item.id === pose.id);
    return part && part.stock.kind !== "hardware";
  }).map((pose) => {
    const part = plan.parts.find((item) => item.id === pose.id)!;
    const strips = glued.get(part.id);
    const note = [strips ? `Edge-glue ${strips.strips} boards ${strips.face} in wide into a ${part.stock.actual.face} in panel, then cut to size.` : "", cutNote(pose, cleats.has(baseId(pose.id)), part)].filter(Boolean).join(" ");
    return {
      id: `${part.stock.price.source === "listing" ? part.stock.price.catalogId : "estimate"}|${pose.id}`,
      name: pose.name,
      quantity: 1,
      lengthIn: blankLength(plan, pose, framed),
      widthIn: part.stock.kind === "dowel" ? part.stock.actual.thick : part.stock.actual.face,
      thicknessIn: part.stock.actual.thick,
      material: stockLabel(plan, pose),
      ...(note ? { notes: note } : {}),
      partIds: [pose.id],
    };
  });
  const bom: BomLine[] = [];
  const sheetGroups = new Map<string, Pose[]>();
  const groups = new Map<string, { poses: Pose[]; listing: string | null; usd: number; label: string }>();
  for (const pose of poses) {
    const part = plan.parts.find((item) => item.id === pose.id);
    if (!part || part.stock.kind === "hardware") continue;
    if (part.stock.kind === "sheet") {
      const key = `${Math.round(part.stock.actual.thick * 100)}:${part.stock.species ?? ""}`;
      const rows = sheetGroups.get(key) ?? [];
      rows.push(pose);
      sheetGroups.set(key, rows);
      continue;
    }
    const listing = part.stock.price.source === "listing" ? part.stock.price.catalogId : null;
    const key = `${listing ?? `estimate:${part.stock.species ?? ""}:${part.stock.nominal ?? ""}:${part.stock.actual.thick}:${part.stock.actual.face}`}${glued.has(part.id) ? ":glued" : ""}`;
    const row = groups.get(key) ?? { poses: [], listing, usd: part.stock.price.source === "estimate" ? part.stock.price.usd : 0, label: stockLabel(plan, pose) };
    row.poses.push(pose);
    groups.set(key, row);
  }
  const sheetChoices = [
    { label: "4×8", length: 96, width: 48 },
    { label: "4×4", length: 48, width: 48 },
    { label: "2×4", length: 48, width: 24 },
  ];
  for (const rows of sheetGroups.values()) {
    const part = plan.parts.find((item) => item.id === rows[0].id)!;
    // A panel larger than any sheet is bought as the pieces it must be cut from, so the sheet count is always one that nests.
    const pieces = rows.flatMap((pose) => {
      const owner = plan.parts.find((item) => item.id === pose.id)!;
      return sheetPieces(blankLength(plan, pose), owner.stock.actual.face);
    });
    const thick = part.stock.actual.thick;
    let best: { qty: number; label: string; id?: string; price?: number; name: string } | null = null;
    for (const choice of sheetChoices) {
      const qty = nestSheetCount(pieces, choice.length, choice.width);
      if (qty == null) continue;
      const picked = sheetStock(thick, choice.label);
      const cost = (picked.price ?? Number.POSITIVE_INFINITY) * qty;
      if (!best || qty < best.qty || (qty === best.qty && cost < (best.price ?? Number.POSITIVE_INFINITY) * best.qty)) {
        best = { qty, label: choice.label, id: picked.id, price: picked.price, name: picked.name };
      }
    }
    const species = part.stock.species;
    const name = best
      ? [species, best.name].filter(Boolean).join(" ")
      : [species, part.stock.nominal, "plywood"].filter(Boolean).join(" ");
    bom.push({
      name,
      quantity: best?.qty ?? rows.length,
      unit: (best?.qty ?? rows.length) === 1 ? "sheet" : "sheets",
      ...(best?.id ? { catalogId: best.id, searchQuery: getCatalogItem(best.id)?.searchQuery } : {}),
      estimatedCost: best?.price != null ? Math.round(best.price * (best.qty) * 100) / 100 : undefined,
      notes: [best?.id ? "" : "Estimated price", rows.map((pose) => pose.name).join(", ")].filter(Boolean).join(" · "),
    });
  }
  for (const row of groups.values()) {
    const part = plan.parts.find((item) => item.id === row.poses[0].id)!;
    const strips = glued.get(part.id);
    // A glued-up face is bought as its strips: every strip is a board the length of the part.
    const cuts = row.poses.flatMap((pose) => Array.from({ length: strips?.strips ?? 1 }, () => blankLength(plan, pose, framed)));
    const stockLengths = [72, 96, 120, 144];
    const longest = Math.max(...cuts);
    const spec = parseStock(part.stock.nominal);
    const section = !strips && !row.listing && spec?.face != null && Math.abs(spec.face - part.stock.actual.face) < 0.2 && thicknessFits(part.stock.actual.thick, spec)
      ? sectionPrice(part.stock.actual.thick, part.stock.actual.face)
      : null;
    const board = row.listing
      ? (getCatalogItem(row.listing)?.dims.length ?? 96)
      : (section?.length ?? stockLengths.find((length) => length >= longest + TRIM_INCHES) ?? 144);
    const qty = Math.max(1, nestBoardCount(cuts, board));
    const item = row.listing ? getCatalogItem(row.listing) : section ? getCatalogItem(section.id) : undefined;
    const feet = Math.round(board / 12);
    const nominal = part.stock.nominal ?? "board";
    const titled = [part.stock.species, strips ? `${nominal} × ${strips.face} in × ${feet} ft` : `${nominal} × ${feet} ft`].filter(Boolean).join(" ");
    const catalogName = item?.name ?? titled;
    const withSpecies = part.stock.species && !catalogName.toLowerCase().includes(part.stock.species.toLowerCase()) ? `${part.stock.species} ${catalogName}` : catalogName;
    const name = row.listing || section ? withSpecies : `${titled} — Estimated price`;
    // An estimate is for the part's whole face; a strip costs its share of it.
    const cost = row.listing ? boardPriceUsd(item) : section ? section.price : strips ? Math.round((row.usd * strips.face / part.stock.actual.face) * 100) / 100 : row.usd;
    bom.push({
      name,
      quantity: qty,
      unit: qty === 1 ? "board" : "boards",
      ...(row.listing ? { catalogId: row.listing, searchQuery: item?.searchQuery } : section ? { catalogId: section.id, searchQuery: item?.searchQuery } : {}),
      estimatedCost: cost != null ? Math.round(cost * qty * 100) / 100 : undefined,
      notes: [row.listing || section ? "" : "Estimated price", row.poses.map((pose) => pose.name).join(", "), strips ? `edge-glued, ${strips.strips} boards per panel` : ""].filter(Boolean).join(" · "),
    });
  }
  // The same bought item is one row with a count: Hinge and Hinge 2, or Left hinge and Right hinge, are two hinges.
  const hardwareRows = new Map<string, { name: string; qty: number; cost: number | undefined; listing: string | null }>();
  for (const pose of poses) {
    const part = plan.parts.find((item) => item.id === pose.id);
    if (!part || part.stock.kind !== "hardware") continue;
    const base = part.name.replace(/\s+(?:#?\d+|\(\d+\))$/, "").replace(/^(?:left|right|front|back|top|bottom|upper|lower|first|second|third)\s+/i, "");
    const label = base.charAt(0).toUpperCase() + base.slice(1);
    const listing = part.stock.price.source === "listing" ? part.stock.price.catalogId : null;
    const name = listing ? (getCatalogItem(listing)?.name ?? label) : `${label} — Estimated price`;
    const cost = part.stock.price.source === "estimate" ? part.stock.price.usd : getCatalogItem(part.stock.price.catalogId)?.unitCostUsd;
    const key = `${listing ?? label.toLowerCase()}|${cost ?? ""}`;
    const row = hardwareRows.get(key) ?? { name, qty: 0, cost, listing };
    row.qty += 1;
    hardwareRows.set(key, row);
  }
  for (const row of hardwareRows.values()) {
    bom.push({
      name: row.name,
      quantity: row.qty,
      unit: "each",
      estimatedCost: row.cost != null ? Math.round(row.cost * row.qty * 100) / 100 : undefined,
      ...(row.listing ? { catalogId: row.listing } : { notes: "Estimated price" }),
    });
  }
  const screwJoints = plan.joints.filter((joint) => joint.kind === "screw" || joint.kind === "pocket");
  if (screwJoints.length) {
    const qty = screwJoints.length * 2;
    bom.push({ name: "#8 wood screws — Estimated price", quantity: qty, unit: "each", estimatedCost: Math.round(qty * 0.1 * 100) / 100, notes: "Estimated price" });
  }
  const mentionsGlue = plan.features.some((feature) => /\bglu(?:e|ed|ing)\b/i.test(`${feature.phrase} ${feature.stepTitles.join(" ")}`));
  if (plan.joints.some((joint) => joint.kind === "glue") || mentionsGlue || glued.size) {
    const glue = getCatalogItem("glue");
    bom.push({
      name: glue?.name ?? "Wood glue",
      quantity: 1,
      unit: "bottle",
      ...(glue ? { catalogId: glue.id, searchQuery: glue.searchQuery, estimatedCost: glue.unitCostUsd } : { notes: "Estimated price" }),
    });
  }
  // A hinge joint between cut parts buys the hinges, the same way glue is bought. Bought hinge parts already have rows.
  const hingeHardware = plan.parts.filter((part) => part.stock.kind === "hardware" && /hinge/i.test(`${part.name} ${part.role}`));
  const swings = new Set<string>();
  for (const joint of plan.joints) {
    if (joint.kind !== "hinge") continue;
    const a = plan.parts.find((part) => part.id === joint.a);
    const b = plan.parts.find((part) => part.id === joint.b);
    if (!a || !b || a.stock.kind === "hardware" || b.stock.kind === "hardware") continue;
    const moving = [a, b].find((part) => /\b(?:lid|door|stand|brace|flap|leaf|gate|hatch|prop)\b/i.test(`${part.name} ${part.role}`)) ?? a;
    if (hingeHardware.some((hinge) => plan.joints.some((item) => (item.a === hinge.id && item.b === moving.id) || (item.b === hinge.id && item.a === moving.id)))) continue;
    swings.add(moving.id);
  }
  for (const id of swings) {
    const part = plan.parts.find((item) => item.id === id)!;
    const pose = poses.find((item) => item.id === id);
    const longest = pose ? Math.max(pose.size.width, pose.size.height, pose.size.depth) : 24;
    const count = /stand|brace|prop/i.test(`${part.name} ${part.role}`) && longest <= 10 ? 1 : longest <= 36 ? 2 : longest <= 72 ? 3 : 4;
    bom.push({ name: `Hinge for ${part.name} — Estimated price`, quantity: count, unit: "each", estimatedCost: count * 6, notes: "Estimated price" });
  }
  const steps: AssemblyStep[] = plan.joints.map((joint, index) => {
    const a = plan.parts.find((part) => part.id === joint.a);
    const b = plan.parts.find((part) => part.id === joint.b);
    const screw = joint.kind === "screw" || joint.kind === "pocket";
    return {
      step: index + 1,
      title: joint.kind === "hang" ? `Hang ${a?.name ?? joint.a}` : `Join ${a?.name ?? joint.a} to ${b?.name ?? joint.b}`,
      description: joint.kind === "hang"
        ? `Hang ${a?.name ?? joint.a} from ${b?.name ?? joint.b}.`
        : `Fasten ${a?.name ?? joint.a} to ${b?.name ?? joint.b} with a ${joint.kind}.`,
      partsUsed: [joint.a, joint.b],
      ...(screw ? { fastenersUsed: [{ id: "board-screws", qty: 2 }] } : {}),
    };
  });
  // Glue-ups come first: the panel has to exist before it is cut and joined.
  const glueSteps: AssemblyStep[] = [...glued.entries()].map(([id, strips]) => {
    const part = plan.parts.find((item) => item.id === id)!;
    return { step: 0, title: `Glue up ${part.name}`, description: `Edge-glue ${strips.strips} boards ${strips.face} in wide side by side with wood glue, clamp until dry, then cut ${part.name} to ${part.stock.length} × ${part.stock.actual.face} in.`, partsUsed: [id] };
  });
  const ripIds = plan.parts.filter((part) => cleats.has(part.id)).map((part) => part.id);
  const ripSteps: AssemblyStep[] = ripIds.length ? [{
    step: 0,
    title: "Rip the French cleat",
    description: `Rip ${ripIds.map((id) => plan.parts.find((part) => part.id === id)!.name).join(" and ")} at 45° along the length (table saw blade tilted 45°). Screw the wall half to the wall with its bevel facing up and toward the wall, and the build half to the back with its bevel facing down, so the two hook together.`,
    partsUsed: ripIds,
  }] : [];
  const ordered = [...ripSteps, ...glueSteps, ...orderStepsBySupport(project, steps)].map((step, index) => ({ ...step, step: index + 1 }));
  const finishWords = [...ordered.map((step) => `${step.title} ${step.description}`), ...plan.features.flatMap((feature) => [feature.phrase, ...feature.stepTitles])].join(" ");
  if (/\b(?:finish|stain|varnish|polyurethane|linseed|danish oil|paint)\b/i.test(finishWords)) {
    bom.push({ name: "Finish — Estimated price", quantity: 1, unit: "can", notes: "Estimated price" });
  }
  // A wall-hung build is screwed to the wall: the Buy carries wall screws or anchors even when the plan left them out.
  if (isWallHung(plan) && !bom.some((line) => /anchor|wall screw|lag|toggle|drywall|mounting screw/i.test(line.name))) {
    bom.push({ name: "Wall screws and anchors — Estimated price", quantity: 1, unit: "pack", estimatedCost: 8, notes: "Estimated price · added: a wall-hung build needs wall screws or anchors" });
    project.notes.push("Added wall screws and anchors to the Buy: the plan hangs on the wall and listed none.");
  }
  const cost = Math.round(bom.reduce((sum, line) => sum + (line.estimatedCost ?? 0), 0) * 100) / 100;
  const buy: BuildPlan = {
    feasibility: { status: "ok", summary: `${cuts.length} pieces · ~$${cost >= 100 ? cost.toFixed(0) : cost.toFixed(2)}`, issues: [] },
    cutList: cuts,
    bom,
    instructions: ordered,
    totals: { pieces: cuts.length, estCostUsd: cost, packs: bom.length },
    generatedAt: new Date(0).toISOString(),
  };
  return { project, buy };
}

function axisOf(pose: Pose, index: number): Vec3 {
  const origin = pose.corners[0];
  const tip = pose.corners[index] ?? origin;
  return { x: tip.x - origin.x, y: tip.y - origin.y, z: tip.z - origin.z };
}

/** Positive when the oriented boxes are apart, in inches. Zero when they meet or overlap. */
function orientedGap(a: Pose, b: Pose): number {
  const axes = [1, 2, 4].flatMap((index) => [axisOf(a, index), axisOf(b, index)]);
  let separating = 0;
  for (const axis of axes) {
    const scale = Math.hypot(axis.x, axis.y, axis.z);
    if (scale < 1e-6) continue;
    const project = (pose: Pose) => pose.corners.map((corner) => (corner.x * axis.x + corner.y * axis.y + corner.z * axis.z) / scale);
    const as = project(a);
    const bs = project(b);
    const overlap = Math.min(Math.max(...as), Math.max(...bs)) - Math.max(Math.min(...as), Math.min(...bs));
    if (overlap < 0) separating = Math.max(separating, -overlap);
  }
  return separating;
}

function penetration(a: Pose, b: Pose): number {
  const axes = [1, 2, 4].flatMap((index) => [axisOf(a, index), axisOf(b, index)]);
  let min = Infinity;
  for (const axis of axes) {
    const scale = Math.hypot(axis.x, axis.y, axis.z);
    if (scale < 1e-6) continue;
    const project = (pose: Pose) => pose.corners.map((corner) => corner.x * axis.x + corner.y * axis.y + corner.z * axis.z);
    const as = project(a);
    const bs = project(b);
    const overlap = Math.min(Math.max(...as), Math.max(...bs)) - Math.max(Math.min(...as), Math.min(...bs));
    if (overlap <= 0.1 * scale) return 0;
    min = Math.min(min, overlap / scale);
  }
  return Number.isFinite(min) ? min : 0;
}

function crossOf(pose: Pose): number {
  return Math.min(pose.size.width, pose.size.height, pose.size.depth);
}

function endPoint(pose: Pose, end: "start" | "end"): Vec3 {
  return end === "start" ? pose.foot : pose.top;
}

function dist(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function centroid(corners: Vec3[]): Vec3 {
  const n = corners.length || 1;
  return corners.reduce((sum, corner) => ({ x: sum.x + corner.x / n, y: sum.y + corner.y / n, z: sum.z + corner.z / n }), { x: 0, y: 0, z: 0 });
}

/** The miters meet at a corner, rather than the two bodies overlapping along their length. */
function miterCornerOnly(a: Pose, b: Pose): boolean {
  if (!a.miters.length || !b.miters.length) return false;
  const apart = dist(centroid(a.corners), centroid(b.corners));
  const long = Math.max(a.size.width, a.size.height, a.size.depth, b.size.width, b.size.height, b.size.depth);
  if (apart < long * 0.35) return false;
  const limit = Math.max(crossOf(a), crossOf(b)) + 0.5;
  const ae = a.miters.map((miter) => endPoint(a, miter.end));
  const be = b.miters.map((miter) => endPoint(b, miter.end));
  return ae.some((point) => be.some((other) => dist(point, other) <= limit));
}

function miterWedge(a: Pose, b: Pose): number {
  return Math.max(crossOf(a), crossOf(b));
}

function overlapAxis(a: Pose, b: Pose): { axis: "x" | "y" | "z"; depth: number; dir: string } {
  let best: { axis: "x" | "y" | "z"; depth: number; dir: string } = { axis: "y", depth: penetration(a, b), dir: "up" };
  for (const axis of ["x", "y", "z"] as const) {
    const overlap = Math.min(a.bounds.max[axis], b.bounds.max[axis]) - Math.max(a.bounds.min[axis], b.bounds.min[axis]);
    if (overlap <= 0 || overlap >= best.depth) continue;
    const aMid = (a.bounds.min[axis] + a.bounds.max[axis]) / 2;
    const bMid = (b.bounds.min[axis] + b.bounds.max[axis]) / 2;
    const dir = axis === "y" ? (bMid >= aMid ? "up" : "down") : axis === "x" ? (bMid >= aMid ? "right" : "left") : (bMid >= aMid ? "forward" : "back");
    best = { axis, depth: overlap, dir };
  }
  return best;
}

function gapWay(a: Pose, b: Pose): { axis: "x" | "y" | "z"; dir: string } {
  const from = centroid(a.corners);
  const to = centroid(b.corners);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  if (Math.abs(dy) >= Math.abs(dx) && Math.abs(dy) >= Math.abs(dz)) return { axis: "y", dir: dy >= 0 ? "above" : "below" };
  if (Math.abs(dx) >= Math.abs(dz)) return { axis: "x", dir: dx >= 0 ? "to the right" : "to the left" };
  return { axis: "z", dir: dz >= 0 ? "forward" : "back" };
}

function centerOutsideFeet(poses: Pose[]): boolean {
  const contacts: Vec3[] = [];
  for (const pose of poses) {
    const low = Math.min(...pose.corners.map((corner) => corner.y));
    if (low > 0.2) continue;
    for (const corner of pose.corners) if (corner.y <= low + 0.12) contacts.push(corner);
  }
  if (contacts.length < 2) return false;
  let weight = 0;
  const com = { x: 0, z: 0 };
  for (const pose of poses) {
    const mass = Math.max(0.01, pose.size.width * pose.size.height * pose.size.depth);
    const at = centroid(pose.corners);
    com.x += at.x * mass;
    com.z += at.z * mass;
    weight += mass;
  }
  com.x /= weight;
  com.z /= weight;
  const x0 = Math.min(...contacts.map((corner) => corner.x));
  const x1 = Math.max(...contacts.map((corner) => corner.x));
  const z0 = Math.min(...contacts.map((corner) => corner.z));
  const z1 = Math.max(...contacts.map((corner) => corner.z));
  const margin = 0.25;
  return com.x < x0 - margin || com.x > x1 + margin || com.z < z0 - margin || com.z > z1 + margin;
}

const WAY: Record<"x" | "y" | "z", [string, string]> = { x: ["to the right", "to the left"], y: ["up", "down"], z: ["forward", "back"] };

/** Which of two parts a fix should move: the one placed from the other, else the one fewer parts are placed from, else the smaller. */
function moverOf(plan: BoardPlan, a: Pose, b: Pose): { mover: Pose; anchor: Pose } {
  const placedFrom = (part: string, host: string) => plan.relations.some((relation) => relation.part === part && (("host" in relation && relation.host === host) || ("a" in relation && (relation.a === host || relation.b === host))));
  if (placedFrom(a.id, b.id) !== placedFrom(b.id, a.id)) return placedFrom(a.id, b.id) ? { mover: a, anchor: b } : { mover: b, anchor: a };
  const hosting = (id: string) => plan.relations.filter((relation) => ("host" in relation && relation.host === id) || ("a" in relation && (relation.a === id || relation.b === id))).length;
  if (hosting(a.id) !== hosting(b.id)) return hosting(a.id) > hosting(b.id) ? { mover: b, anchor: a } : { mover: a, anchor: b };
  const volume = (pose: Pose) => pose.size.width * pose.size.height * pose.size.depth;
  return volume(a) <= volume(b) ? { mover: a, anchor: b } : { mover: b, anchor: a };
}

const midOf = (pose: Pose, axis: "x" | "y" | "z") => (pose.bounds.min[axis] + pose.bounds.max[axis]) / 2;

/** The axis two overlapping parts share least, and how far the mover goes along it, away from the anchor, to clear it. */
const dimOf = (pose: Pose, axis: "x" | "y" | "z") => pose.bounds.max[axis] - pose.bounds.min[axis];

/** The axis a board or panel is thin along, or null for a stick that is about as thick as it is wide. */
function plateAxis(pose: Pose): "x" | "y" | "z" | null {
  const dims = (["x", "y", "z"] as const).map((axis) => ({ axis, size: dimOf(pose, axis) })).sort((p, q) => p.size - q.size);
  return dims[0].size * 1.5 < dims[1].size ? dims[0].axis : null;
}

/**
 * Moving a board across its thickness when its whole thickness sits inside the other part's slab takes it out of
 * the plane it shares with that part (a frame rail pushed in front of the stiles). Such a move never clears an overlap.
 */
function outOfPlane(mover: Pose, anchor: Pose, axis: "x" | "y" | "z"): boolean {
  if (plateAxis(mover) !== axis) return false;
  if (edgeMates(mover, anchor) === axis) return true;
  const overlap = Math.min(mover.bounds.max[axis], anchor.bounds.max[axis]) - Math.max(mover.bounds.min[axis], anchor.bounds.min[axis]);
  if (overlap < dimOf(mover, axis) - 0.01) return false;
  // Two boards drawn on the same footprint (a French cleat's halves) are a stack, not a plane: the mover may step off the other's face.
  const [u, v] = (["x", "y", "z"] as const).filter((item) => item !== axis);
  const span = (item: "x" | "y" | "z") => Math.max(0, Math.min(mover.bounds.max[item], anchor.bounds.max[item]) - Math.max(mover.bounds.min[item], anchor.bounds.min[item]));
  return span(u) * span(v) < 0.9 * dimOf(mover, u) * dimOf(mover, v);
}

/**
 * Two boards thin along the same axis that meet edge to edge (a frame's rail and stile, two edge-glued panels) share a
 * plane: their faces overlap less than half of the smaller one. Returns that shared thin axis, or null.
 */
function edgeMates(a: Pose, b: Pose): "x" | "y" | "z" | null {
  const plane = plateAxis(a);
  if (!plane || plateAxis(b) !== plane) return null;
  const [u, v] = (["x", "y", "z"] as const).filter((axis) => axis !== plane);
  const span = (axis: "x" | "y" | "z") => Math.max(0, Math.min(a.bounds.max[axis], b.bounds.max[axis]) - Math.max(a.bounds.min[axis], b.bounds.min[axis]));
  const face = (pose: Pose) => dimOf(pose, u) * dimOf(pose, v);
  return span(u) * span(v) < 0.5 * Math.min(face(a), face(b)) ? plane : null;
}

function clearMove(mover: Pose, anchor: Pose, away?: Vec3): { axis: "x" | "y" | "z"; depth: number; dir: string } | null {
  let best: { axis: "x" | "y" | "z"; depth: number; dir: string } | null = null;
  for (const axis of ["x", "y", "z"] as const) {
    const overlap = Math.min(mover.bounds.max[axis], anchor.bounds.max[axis]) - Math.max(mover.bounds.min[axis], anchor.bounds.min[axis]);
    if (overlap <= 0 || outOfPlane(mover, anchor, axis)) continue;
    // Out through the nearer face of the anchor.
    const up = anchor.bounds.max[axis] - mover.bounds.min[axis];
    const down = mover.bounds.max[axis] - anchor.bounds.min[axis];
    const depth = Math.min(up, down);
    if (best && depth >= best.depth) continue;
    // Two parts in the same place: out the side away from the rest of the build (a wall cleat goes behind its mate, not into the build).
    const tie = Math.abs(up - down) < 0.01 && away;
    best = { axis, depth, dir: tie ? (midOf(mover, axis) <= away[axis] ? WAY[axis][1] : WAY[axis][0]) : up <= down ? WAY[axis][0] : WAY[axis][1] };
  }
  return best;
}

/** The axis two joined parts are furthest apart on, and how far the mover goes toward the anchor to meet it. */
function meetMove(mover: Pose, anchor: Pose): { axis: "x" | "y" | "z"; gap: number; dir: string } | null {
  let best: { axis: "x" | "y" | "z"; gap: number; dir: string } | null = null;
  for (const axis of ["x", "y", "z"] as const) {
    const gap = Math.max(anchor.bounds.min[axis] - mover.bounds.max[axis], mover.bounds.min[axis] - anchor.bounds.max[axis]);
    if (gap <= 1 / 16 || (best && gap <= best.gap)) continue;
    best = { axis, gap, dir: midOf(anchor, axis) >= midOf(mover, axis) ? WAY[axis][0] : WAY[axis][1] };
  }
  return best;
}

/**
 * The edit that moves a part: the relation that set that axis and the number to give it. delta is along +axis.
 * Names the relation the plan already has, so a repair changes it instead of adding a second one.
 */
function relationHint(mover: Pose, axis: "x" | "y" | "z", delta: number, byId: Map<string, Pose>, anchor?: Pose): string {
  const placement = mover.placedBy?.[axis];
  const n = (inches: number) => (Math.round(inches * 100) / 100).toFixed(2);
  const host = placement?.hostId ? byId.get(placement.hostId) : undefined;
  const target = mover.position[axis] + delta;
  const round = (inches: number) => Math.round(inches * 1000) / 1000;
  // Copies come from a row, not a relation of their own; they are not edited here.
  const real = (id: string | undefined): id is string => !!id && !id.includes("~");
  if (fixSink && real(mover.id)) {
    const from = !placement || placement.kind === "origin" ? anchor : placement.kind === "inherit" || placement.kind === "centered" ? host : undefined;
    if (from && real(from.id) && from.id !== mover.id) {
      fixSink.push({ kind: "offset", part: mover.id, host: from.id, axis, inches: round(target - from.position[axis]), ...(placement?.kind === "centered" ? { replace: { kind: "centered", part: mover.id, host: from.id, axis } } : {}) });
    } else if (placement?.kind === "offset" && real(placement.hostId)) {
      fixSink.push({ kind: "offset", part: mover.id, host: placement.hostId, axis, inches: round((placement.inches ?? 0) + delta) });
    } else if (placement?.kind === "offset-of" && real(placement.hostId)) {
      fixSink.push({ kind: "offset", part: placement.hostId, host: mover.id, axis, inches: round((placement.inches ?? 0) - delta) });
    }
  }
  const offsetFrom = (from: Pose | undefined) => from ? `an offset from ${from.name} of ${n(target - from.position[axis])} in along ${axis}` : `an offset along ${axis}`;
  const way = delta >= 0 ? WAY[axis][0] : WAY[axis][1];
  if (!placement || placement.kind === "origin") return `nothing sets ${mover.name}'s ${axis}; give it one relation: ${offsetFrom(anchor)}`;
  switch (placement.kind) {
    case "offset": return `${mover.name}'s ${axis} comes from its offset from ${placement.host}; set that offset to ${n((placement.inches ?? 0) + delta)} (now ${n(placement.inches ?? 0)})`;
    case "offset-of": return `${mover.name}'s ${axis} comes from the offset of ${placement.host} from it; set that offset to ${n((placement.inches ?? 0) - delta)} (now ${n(placement.inches ?? 0)})`;
    case "inherit": return `nothing sets ${mover.name}'s ${axis} (it copies ${placement.host}'s); add one relation: ${offsetFrom(host)}`;
    case "spaced": return `${mover.name}'s ${axis} comes from the spaced row of ${placement.host}; change that row's start or gap by ${n(Math.abs(delta))} in ${way}`;
    case "centered": return `${mover.name}'s ${axis} comes from its centered on ${placement.host}; replace that centered with ${offsetFrom(host)}`;
    case "between": return `${mover.name}'s ${axis} comes from its between ${placement.host}; set it between the parts it really sits between, or move those parts ${n(Math.abs(delta))} in ${way}`;
    case "on-top-of": return `${mover.name}'s y comes from its on-top-of ${placement.host}; that puts it ${n(Math.abs(delta))} in too ${delta > 0 ? "low" : "high"}, so set it on-top-of the part it really rests on`;
    case "under": return `${mover.name}'s y comes from ${placement.host}'s on-top-of it; change that on-top-of so ${mover.name} ends ${n(Math.abs(delta))} in ${way}`;
    default:
      if (placement.kind.endsWith("-of")) return `${mover.name}'s ${axis} comes from ${placement.host}'s ${placement.kind.slice(0, -3)} its ${placement.face} face; change that relation so ${mover.name} ends ${n(Math.abs(delta))} in ${way}`;
      return `${mover.name}'s ${axis} comes from its ${placement.kind} ${placement.host}'s ${placement.face} face; change that face or host, or replace it with ${offsetFrom(host)}`;
  }
}

/** Whether a part's axis is set by a number the code can edit (an offset, or nothing at all), so it can be the one that moves. */
function editable(pose: Pose, axis: "x" | "y" | "z"): boolean {
  if (pose.id.includes("~")) return false;
  const kind = pose.placedBy?.[axis]?.kind;
  return !kind || kind === "origin" || kind === "inherit" || kind === "centered" || kind === "offset" || kind === "offset-of";
}

type Snap = { mover: Pose; anchor: Pose; axis: "x" | "y" | "z"; delta: number; face: string };

/**
 * The face a part belongs on, read from the relation between the two parts: on top of its host, under the part on top
 * of it, against the face it is attached to, flush with the face it is flush with, or against the inner face of a part
 * it sits between. delta moves the mover there along +axis.
 */
function faceTarget(plan: BoardPlan, mover: Pose, anchor: Pose, byId: Map<string, Pose>): Omit<Snap, "mover" | "anchor"> | null {
  const m = mover.id.split("~")[0];
  const a = anchor.id.split("~")[0];
  for (const relation of plan.relations) {
    if (relation.kind === "on-top-of") {
      if (relation.part === m && relation.host === a) return { axis: "y", delta: anchor.bounds.max.y - mover.bounds.min.y, face: `on top of ${anchor.name}` };
      if (relation.part === a && relation.host === m) return { axis: "y", delta: anchor.bounds.min.y - mover.bounds.max.y, face: `under ${anchor.name}` };
    } else if (relation.kind === "attached-to-face" || relation.kind === "flush-with") {
      const forward = relation.part === m && relation.host === a;
      const backward = relation.part === a && relation.host === m;
      if (!forward && !backward) continue;
      const axis = relation.face === "left" || relation.face === "right" ? "x" : relation.face === "front" || relation.face === "back" ? "z" : "y";
      const high = relation.face === "right" || relation.face === "front" || relation.face === "top";
      if (relation.kind === "flush-with") {
        return { axis, delta: high ? anchor.bounds.max[axis] - mover.bounds.max[axis] : anchor.bounds.min[axis] - mover.bounds.min[axis], face: `flush with ${anchor.name}'s ${relation.face} face` };
      }
      if (forward) return { axis, delta: high ? anchor.bounds.max[axis] - mover.bounds.min[axis] : anchor.bounds.min[axis] - mover.bounds.max[axis], face: `against ${anchor.name}'s ${relation.face} face` };
      return { axis, delta: high ? anchor.bounds.min[axis] - mover.bounds.max[axis] : anchor.bounds.max[axis] - mover.bounds.min[axis], face: `behind ${anchor.name}, on its own ${relation.face} face` };
    } else if (relation.kind === "between") {
      const axis = relation.axis;
      if (relation.part === m && (relation.a === a || relation.b === a)) {
        const other = byId.get(relation.a === a ? relation.b : relation.a);
        const low = midOf(anchor, axis) < (other ? midOf(other, axis) : midOf(mover, axis));
        return { axis, delta: low ? anchor.bounds.max[axis] - mover.bounds.min[axis] : anchor.bounds.min[axis] - mover.bounds.max[axis], face: `against the inner face of ${anchor.name}` };
      }
      if (relation.part === a && (relation.a === m || relation.b === m)) {
        const low = midOf(mover, axis) < midOf(anchor, axis);
        return { axis, delta: low ? anchor.bounds.min[axis] - mover.bounds.max[axis] : anchor.bounds.max[axis] - mover.bounds.min[axis], face: `outside ${anchor.name}, which sits between it and its mate` };
      }
    }
  }
  return null;
}

/** Which of two related parts moves, and where: the one whose axis is an editable number, onto the face the relation names. */
function snapFace(plan: BoardPlan, a: Pose, b: Pose, byId: Map<string, Pose>): Snap | null {
  // A tilted part's faces are not the box's faces: a sloped roof does not snap flat onto a wall.
  if ([a, b].some((pose) => pose.rotations.some((turn) => Math.abs(turn.degrees) > 0.1))) return null;
  let { mover, anchor } = moverOf(plan, a, b);
  // Boards that meet edge to edge in one plane line up in it before anything else moves.
  const plane = edgeMates(a, b);
  if (plane && Math.abs(a.bounds.min[plane] - b.bounds.min[plane]) > 1 / 16) {
    if (!editable(mover, plane) && editable(anchor, plane)) [mover, anchor] = [anchor, mover];
    return { mover, anchor, axis: plane, delta: anchor.bounds.min[plane] - mover.bounds.min[plane], face: `in ${anchor.name}'s plane` };
  }
  const target = faceTarget(plan, mover, anchor, byId);
  if (target) {
    if (!editable(mover, target.axis) && editable(anchor, target.axis)) {
      const back = faceTarget(plan, anchor, mover, byId);
      if (back && back.axis === target.axis) return { mover: anchor, anchor: mover, ...back };
    }
    return { mover, anchor, ...target };
  }
  const back = faceTarget(plan, anchor, mover, byId);
  return back ? { mover: anchor, anchor: mover, ...back } : null;
}

/** Exact edits the failures of one check name, collected while checkBoard runs. */
let fixSink: PlanFix[] | null = null;

/** checkBoard, plus the exact edit behind each failure that names one, so the code can make it. */
export function checkBoardFixes(plan: BoardPlan, poses: Pose[], compiled: CompiledBoard): { gaps: string[]; fixes: PlanFix[] } {
  const fixes: PlanFix[] = [];
  fixSink = fixes;
  try {
    return { gaps: checkBoard(plan, poses, compiled), fixes };
  } finally {
    fixSink = null;
  }
}

const signed = (axis: "x" | "y" | "z", dir: string, inches: number) => (dir === WAY[axis][0] ? inches : -inches);

/** Bought hardware and pins go into the wood on purpose. */
function pierces(part: BoardPlan["parts"][number] | undefined): boolean {
  if (!part) return false;
  if (part.stock.kind === "hardware") return true;
  return part.stock.kind === "dowel" && /\b(?:pin|peg|dowel|pegs|pins|dowels)\b/i.test(`${part.name} ${part.role}`);
}

function joined(plan: BoardPlan, a: string, b: string): boolean {
  return plan.joints.some((joint) => (joint.a === a && joint.b === b) || (joint.a === b && joint.b === a));
}

/**
 * Words in a sentence about the build that the plan does not back: a hinge with no hinge in the Buy, an entrance,
 * hole, recess, notch, dado or taper with no such cut on any part, a drawer or handle with no part. The caller drops them.
 */
export function unbackedClaims(text: string, plan: BoardPlan, compiled: CompiledBoard): string[] {
  const out: string[] = [];
  const opKinds = new Set(plan.parts.flatMap((part) => (part.ops ?? []).map((op) => op.kind)));
  const named = (pattern: RegExp) => plan.parts.some((part) => pattern.test(`${part.name} ${part.role}`));
  if (/\bhing(?:e|ed)\b/i.test(text) && !compiled.buy.bom.some((line) => /hinge/i.test(line.name))) out.push("hinged");
  if (/\b(?:entrance|doorway)\b/i.test(text) && !opKinds.has("cutout") && !opKinds.has("hole")) out.push("entrance");
  if (/\b(?:hole|recess|cut-?out)\b/i.test(text) && !opKinds.has("hole") && !opKinds.has("cutout")) out.push("hole or recess");
  if (/\bnotch(?:ed)?\b/i.test(text) && !opKinds.has("notch")) out.push("notch");
  if (/\bdado(?:es|ed)?\b/i.test(text) && !opKinds.has("dado")) out.push("dado");
  if (/\b(?:curved|arched|scalloped|rounded)\b/i.test(text) && !opKinds.has("shape")) out.push("curved, arched, scalloped or rounded");
  if (/\btaper(?:ed|s)?\b/i.test(text) && !opKinds.has("taper") && !plan.relations.some((relation) => relation.kind === "taper")) out.push("taper");
  if (/\bdrawers?\b/i.test(text) && !named(/drawer/i)) out.push("drawer");
  if (/\b(?:handle|knob|pull)s?\b/i.test(text) && !named(/handle|knob|pull/i) && !compiled.buy.bom.some((line) => /handle|knob|pull/i.test(line.name))) out.push("handle");
  return out;
}

/** Every part is jointed, nothing passes through, every feature is mapped, and the Buy is the stock record. */
export function checkBoard(plan: BoardPlan, poses: Pose[], compiled: CompiledBoard): string[] {
  const gaps: string[] = [];
  const byId = new Map(poses.map((pose) => [pose.id, pose]));
  const body = poses.filter((pose) => plan.parts.find((part) => part.id === pose.id.split("~")[0])?.stock.kind !== "hardware");
  const center: Vec3 = { x: 0, y: 0, z: 0 };
  for (const axis of ["x", "y", "z"] as const) center[axis] = body.length ? body.reduce((sum, pose) => sum + midOf(pose, axis), 0) / body.length : 0;
  for (let i = 0; i < poses.length; i++) {
    for (let j = i + 1; j < poses.length; j++) {
      const a = poses[i];
      const b = poses[j];
      const depth = penetration(a, b);
      if (depth <= 0.1) continue;
      const tag = (pose: Pose) => poses.some((other) => other.id !== pose.id && other.name === pose.name) ? `${pose.name} (${pose.id})` : pose.name;
      const joint = plan.joints.find((item) => (item.a === a.id && item.b === b.id) || (item.a === b.id && item.b === a.id));
      const partA = plan.parts.find((item) => item.id === a.id);
      const partB = plan.parts.find((item) => item.id === b.id);
      if (pierces(partA) || pierces(partB)) continue;
      if (joint && miterCornerOnly(a, b) && depth <= miterWedge(a, b) + 0.05) continue;
      if (!joint) {
        const hit = overlapAxis(a, b);
        // A part that rests on or is attached to the other goes onto the face the relation names.
        const snap = snapFace(plan, a, b, byId);
        if (snap && Math.abs(snap.delta) > 0.05) {
          const way = snap.delta > 0 ? WAY[snap.axis][0] : WAY[snap.axis][1];
          gaps.push(`overlap: ${tag(a)} passes through ${tag(b)} by ${hit.depth.toFixed(2)} in along ${hit.axis}. ${tag(snap.mover)} belongs ${snap.face}: it must move ${way} ${Math.abs(snap.delta).toFixed(2)} in along ${snap.axis} to sit flush: ${relationHint(snap.mover, snap.axis, snap.delta, byId, snap.anchor)}`);
          continue;
        }
        // Otherwise out along the axis it sinks in least, never across a board's thickness out of its plane; the part whose axis is a number moves.
        let { mover, anchor } = moverOf(plan, a, b);
        let out = clearMove(mover, anchor, center);
        if (out && !editable(mover, out.axis)) {
          const swap = clearMove(anchor, mover, center);
          if (swap && editable(anchor, swap.axis)) [mover, anchor, out] = [anchor, mover, swap];
        }
        if (!out) {
          gaps.push(`overlap: ${tag(a)} passes through ${tag(b)} by ${hit.depth.toFixed(2)} in along ${hit.axis}. They share a plane, so neither can step out of it: move one along its length or width, or add a joint if they really meet`);
          continue;
        }
        gaps.push(`overlap: ${tag(a)} passes through ${tag(b)} by ${hit.depth.toFixed(2)} in along ${hit.axis}. ${tag(mover)} must move ${out.dir} ${out.depth.toFixed(2)} in along ${out.axis} to clear ${tag(anchor)}: ${relationHint(mover, out.axis, signed(out.axis, out.dir, out.depth), byId, anchor)}, or add a joint if they really meet`);
        continue;
      }
      // The two halves of a French cleat interlock along their bevel, so they may nest by up to a cleat's thickness.
      const cleats = !!partA && !!partB && /cleat/i.test(`${partA.name} ${partA.role}`) && /cleat/i.test(`${partB.name} ${partB.role}`);
      const tiltedHalf = [a, b].some((pose) => pose.rotations.some((turn) => Math.abs(turn.degrees) > 0.1));
      const allowance = cleats && tiltedHalf ? Math.max(crossOf(a), crossOf(b)) : (JOINT_ALLOWANCE[joint.kind] ?? 0.25);
      if (depth <= allowance + 0.05) continue;
      const snap = snapFace(plan, a, b, byId);
      let fix = "";
      if (snap && Math.abs(snap.delta) > 0.05) {
        const way = snap.delta > 0 ? WAY[snap.axis][0] : WAY[snap.axis][1];
        fix = `. ${tag(snap.mover)} belongs ${snap.face}: it must move ${way} ${Math.abs(snap.delta).toFixed(2)} in along ${snap.axis} to sit flush: ${relationHint(snap.mover, snap.axis, snap.delta, byId, snap.anchor)}`;
      } else {
        let { mover: other, anchor: host } = moverOf(plan, a, b);
        let out = clearMove(other, host, center);
        if (out && !editable(other, out.axis)) {
          const swap = clearMove(host, other, center);
          if (swap && editable(host, swap.axis)) [other, host, out] = [host, other, swap];
        }
        fix = out ? `. ${tag(other)} must move ${out.dir} ${out.depth.toFixed(2)} in along ${out.axis} to sit against ${tag(host)}: ${relationHint(other, out.axis, signed(out.axis, out.dir, out.depth), byId, host)}` : ". They share a plane, so neither steps out of it: move one along its length or width";
      }
      const other = snap && Math.abs(snap.delta) > 0.05 ? snap.mover : moverOf(plan, a, b).mover;
      const host = other.id === a.id ? b : a;
      gaps.push(`overlap: ${tag(other)} embeds ${depth.toFixed(2)} in into ${tag(host)}, deeper than the ${allowance.toFixed(2)} in ${joint.kind} allowance${fix}`);
    }
  }
  const parent = new Map(poses.map((pose) => [pose.id, pose.id]));
  const find = (id: string): string => {
    const next = parent.get(id) ?? id;
    if (next === id) return id;
    const root = find(next);
    parent.set(id, root);
    return root;
  };
  const unite = (a: string, b: string) => parent.set(find(a), find(b));
  for (const joint of plan.joints) unite(joint.a, joint.b);
  const grounded = new Set<string>();
  for (const pose of poses) {
    if (pose.bounds.min.y <= 0.1) grounded.add(find(pose.id));
  }
  for (const joint of plan.joints) {
    if (joint.kind === "hang") {
      grounded.add(find(joint.a));
      grounded.add(find(joint.b));
    }
  }
  for (const pose of poses) {
    if (!grounded.has(find(pose.id))) gaps.push(`floater: ${pose.name}`);
  }
  for (const feature of plan.features) {
    const parts = feature.partIds.some((id) => byId.has(id));
    const buy = feature.buyNames.some((name) => compiled.buy.bom.some((line) => line.name === name));
    const step = feature.stepTitles.some((title) => compiled.buy.instructions.some((line) => line.title === title));
    if (!parts && !buy && !step) gaps.push(`unmapped feature: ${feature.phrase}`);
  }
  for (const part of plan.parts) {
    if (part.stock.price.source !== "listing" || !part.stock.species) continue;
    const named = speciesOnItem(part.stock.price.catalogId);
    if (!named.includes(part.stock.species.toLowerCase())) {
      const item = getCatalogItem(part.stock.price.catalogId);
      gaps.push(`${part.name} is cut from ${part.stock.species} and the Buy item ${item?.name ?? part.stock.price.catalogId} is not that species`);
    }
  }
  for (const finding of spanFindings(compiled.project)) gaps.push(finding.message);
  if (!plan.joints.some((joint) => joint.kind === "hang") && centerOutsideFeet(poses)) {
    gaps.push("the frame will tip unless it is held");
  }
  const words = (part: BoardPlan["parts"][number]) => `${part.role} ${part.name}`.toLowerCase();
  const hardware = (id: string) => plan.parts.find((part) => part.id === id)?.stock.kind === "hardware";
  const wallDisplay = plan.joints.some((joint) => joint.kind === "hang")
    || plan.features.some((feature) => /wall[-\s]?mount|wall[-\s]?hung|hang(?:ing)? (?:it )?on the wall/i.test(feature.phrase));
  const stands = /leg|post|foot|base|rocker|runner|floor|stretcher|beam|rail|apron|side|cleat|box/;
  for (const pose of poses) {
    const part = plan.parts.find((item) => item.id === pose.id);
    if (!part || part.stock.kind === "hardware" || pose.bounds.min.y > 0.1 || stands.test(words(part))) continue;
    if (wallDisplay) continue;
    const wood = poses.filter((other) => plan.parts.find((item) => item.id === other.id)?.stock.kind !== "hardware");
    if (wood.length === 1 && /top|counter|panel|slab|board|holder/.test(words(part))) continue;
    const under = poses.some((other) => {
      if (other.id === pose.id) return false;
      const owner = plan.parts.find((item) => item.id === other.id);
      if (!owner || owner.stock.kind === "hardware") return false;
      return other.bounds.max.y <= pose.bounds.min.y + 0.2 && other.bounds.max.y >= pose.bounds.min.y - 1.5 && orientedGap(pose, other) <= 1;
    });
    if (under) continue;
    if (/shelf|bracket|lid|door|top|counter|peg|hook/.test(words(part))) gaps.push(`${part.name} rests on the floor`);
  }
  const wallMade = /french cleat|keyhole|cleat strip|wall anchor|lag screw|\bcleat\b/i;
  const wallTrigger = plan.joints.some((joint) => joint.kind === "hang")
    || plan.parts.some((part) => /wall[-\s]?plane|wall[-\s]?mount/.test(words(part)))
    || plan.features.some((feature) => /wall[-\s]?mount|wall[-\s]?hung|french cleat|keyhole|hang(?:ing)? (?:it )?on the wall/i.test(feature.phrase));
  if (wallTrigger) {
    const gear = plan.parts.filter((part) => wallMade.test(`${part.name} ${part.role}`));
    const joinedGear = gear.some((part) => plan.joints.some((joint) => joint.a === part.id || joint.b === part.id));
    const bought = compiled.buy.bom.some((line) => wallMade.test(`${line.name} ${line.notes ?? ""}`));
    if (!joinedGear || !bought) gaps.push("this build hangs on the wall and needs wall hardware joined to the build and listed in the Buy");
    const saysFrench = plan.parts.some((part) => /french cleat/i.test(words(part))) || plan.features.some((feature) => /french cleat/i.test(feature.phrase));
    if (saysFrench) {
      const halves = plan.parts.filter((part) => part.stock.kind !== "hardware" && /cleat/i.test(words(part)));
      const paired = halves.some((half) => halves.some((other) => other.id !== half.id && joined(plan, half.id, other.id)));
      const kit = plan.parts.some((part) => part.stock.kind === "hardware" && /cleat/i.test(words(part)));
      if (!paired && !kit) gaps.push("a French cleat has two halves: add the wall half (a cleat screwed to the wall, bevel up) and join it to the half on the build with a hang joint");
    }
    // The back or board that carries the cleat stands against the wall. A shelf or top joined to a cleat is meant to be flat.
    const cleats = new Set([...gear.filter((part) => /cleat/i.test(words(part))).map((part) => part.id), ...plan.joints.filter((joint) => joint.kind === "hang").map((joint) => joint.b)]);
    for (const part of plan.parts) {
      if (part.stock.kind === "hardware" || cleats.has(part.id)) continue;
      const text = words(part);
      if (!/back|panel|board|plaque|backer|rack|holder|mount/.test(text) || /shelf|ledge|top|seat|tray|platform|lid|desk|table|counter|bracket|cleat/.test(text)) continue;
      if (!plan.joints.some((joint) => (joint.a === part.id && cleats.has(joint.b)) || (joint.b === part.id && cleats.has(joint.a)))) continue;
      const pose = byId.get(part.id);
      if (!pose || pose.rotations.length) continue;
      const dims = [pose.size.width, pose.size.height, pose.size.depth].sort((x, y) => x - y);
      if (pose.size.height <= dims[0] + 1e-6 && dims[1] >= dims[0] * 2) {
        gaps.push(`${part.name} hangs on the wall but lies flat, with its ${dims[0].toFixed(2)} in thickness vertical. Stand it against the wall: set orient on-edge (or upright) so the wide face is vertical and the cleat is on its back`);
      }
    }
  }
  // A lid, top or seat sits over the body that carries it: past a quarter of the body on a side it is misplaced or the body is too small.
  const capWord = /\b(?:lid|top|tabletop|countertop|seat|cover)\b/;
  const notCap = /\b(?:rail|stretcher|apron|plate|cleat|trim|frame|molding|moulding|shelf|step|slat|support|brace|band|edge|cap)\b/;
  for (const pose of poses) {
    const part = plan.parts.find((item) => item.id === pose.id);
    if (!part || part.stock.kind === "hardware" || !capWord.test(words(part)) || notCap.test(words(part))) continue;
    const body = poses.filter((other) => other.id !== pose.id && !hardware(other.id) && find(other.id) === find(pose.id) && other.bounds.min.y < pose.bounds.min.y - 0.1);
    if (!body.length) continue;
    for (const axis of ["x", "z"] as const) {
      const b0 = Math.min(...body.map((other) => other.bounds.min[axis]));
      const b1 = Math.max(...body.map((other) => other.bounds.max[axis]));
      const extent = b1 - b0;
      if (extent < 1) continue;
      const low = b0 - pose.bounds.min[axis];
      const high = pose.bounds.max[axis] - b1;
      const worst = Math.max(low, high);
      if (worst <= Math.max(1, extent * 0.25)) continue;
      const shift = (b0 + b1) / 2 - midOf(pose, axis);
      const side = low >= high ? WAY[axis][1] : WAY[axis][0];
      const size = pose.bounds.max[axis] - pose.bounds.min[axis];
      const fix = Math.abs(shift) >= 0.25
        ? `${part.name} must move ${shift > 0 ? WAY[axis][0] : WAY[axis][1]} ${Math.abs(shift).toFixed(2)} in along ${axis} to center over the body: ${relationHint(pose, axis, shift, byId)} (or center it on the whole group of supports)`
        : `Make ${part.name} at most ${(extent * 1.5).toFixed(2)} in along ${axis} or space the supports wider; it is ${size.toFixed(2)} in`;
      gaps.push(`${part.name} overhangs the body below it by ${worst.toFixed(2)} in ${side} along ${axis}, more than a quarter of the ${extent.toFixed(2)} in body. ${fix}`);
      break;
    }
  }
  // A lid, top or seat covers every support it is joined to and rests on; a leg poking out past the top is a misplaced or undersized top.
  for (const pose of poses) {
    const part = plan.parts.find((item) => item.id === pose.id);
    if (!part || part.stock.kind === "hardware" || !capWord.test(words(part)) || notCap.test(words(part)) || pose.rotations.some((turn) => Math.abs(turn.degrees) > 0.1)) continue;
    // The supports are the parts it is joined to that sit right under it, and the parts joined to those at the same height (the legs under an apron's ends).
    const neighbours = (id: string) => plan.joints.flatMap((joint) => (joint.a === id ? [joint.b] : joint.b === id ? [joint.a] : []));
    const atLevel = (other: Pose | undefined): other is Pose => !!other && other.id !== pose.id && !hardware(other.id) && Math.abs(other.bounds.max.y - pose.bounds.min.y) <= 0.3;
    const first = neighbours(pose.id).map((id) => byId.get(id)).filter(atLevel);
    const under = [...new Map([...first, ...first.flatMap((other) => neighbours(other.id).map((id) => byId.get(id)).filter(atLevel))].map((other) => [other.id, other])).values()];
    if (!under.length) continue;
    for (const axis of ["x", "z"] as const) {
      const s0 = Math.min(...under.map((other) => other.bounds.min[axis]));
      const s1 = Math.max(...under.map((other) => other.bounds.max[axis]));
      const c0 = pose.bounds.min[axis];
      const c1 = pose.bounds.max[axis];
      // Half an inch of a support showing past an edge reads as a reveal; more is a misplaced or undersized top.
      const tol = 0.5;
      if (c0 - s0 <= tol && s1 - c1 <= tol) continue;
      const out = under.filter((other) => other.bounds.min[axis] < c0 - tol || other.bounds.max[axis] > c1 + tol).map((other) => other.name);
      const size = c1 - c0;
      const need = s1 - s0;
      if (size + 2 * tol >= need) {
        const delta = (s0 + s1) / 2 - (c0 + c1) / 2;
        const way = delta < 0 ? WAY[axis][1] : WAY[axis][0];
        gaps.push(`${part.name} does not cover ${out.join(", ")} along ${axis}: they reach ${Math.max(c0 - s0, s1 - c1).toFixed(2)} in past its edge. ${part.name} must move ${way} ${Math.abs(delta).toFixed(2)} in along ${axis} to center over them: ${relationHint(pose, axis, delta, byId)}`);
      } else {
        gaps.push(`${part.name} does not cover ${out.join(", ")} along ${axis}: the supports span ${need.toFixed(2)} in and ${part.name} is ${size.toFixed(2)} in. Make ${part.name} at least ${need.toFixed(2)} in along ${axis} (a wider board or panel), centered over them`);
      }
      break;
    }
  }
  // A mitered corner needs a miter on both pieces; a mitered piece butted to a square one leaves an open wedge.
  for (const joint of plan.joints) {
    const a = byId.get(joint.a);
    const b = byId.get(joint.b);
    if (!a || !b || hardware(a.id) || hardware(b.id)) continue;
    if ([a, b].some((pose) => pose.rotations.some((turn) => Math.abs(turn.degrees) > 0.1))) continue;
    const mitered = a.miters.length >= 2 && !b.miters.length ? a : b.miters.length >= 2 && !a.miters.length ? b : null;
    if (!mitered) continue;
    const square = mitered === a ? b : a;
    const lengthAxis = (pose: Pose) => (pose.size.width >= pose.size.height && pose.size.width >= pose.size.depth ? "x" : pose.size.height >= pose.size.depth ? "y" : "z");
    if (lengthAxis(a) === lengthAxis(b)) continue;
    // Mitered to some other piece (aprons mitered to each other at a leg): that corner is mitered, this joint is not a corner.
    if (plan.joints.some((other) => other !== joint && (other.a === mitered.id || other.b === mitered.id) && (byId.get(other.a === mitered.id ? other.b : other.a)?.miters.length ?? 0) > 0)) continue;
    gaps.push(`${mitered.name} is mitered and ${square.name} is cut square where they meet: miter both pieces 45° so they meet at the corner, or cut both square and butt them`);
  }
  for (const feature of plan.features) {
    if (!/\bhing(?:e|ed)\b/i.test(feature.phrase)) continue;
    const swing = plan.joints.some((joint) => joint.kind === "hinge") || plan.parts.some((part) => part.stock.kind === "hardware" && /hinge/i.test(words(part)));
    if (!swing) gaps.push(`the plan claims ${feature.phrase} and has no hinge joint`);
  }
  for (const joint of plan.joints) {
    if (hardware(joint.a) || hardware(joint.b)) continue;
    const a = byId.get(joint.a);
    const b = byId.get(joint.b);
    if (!a || !b) continue;
    const gap = orientedGap(a, b);
    if (gap > 1 / 16) {
      const way = gapWay(a, b);
      // The face the relation names first; else the axis they are furthest apart on. The part whose axis is a number moves.
      const snap = snapFace(plan, a, b, byId);
      let fix = "";
      if (snap && Math.abs(snap.delta) > 1 / 16) {
        const dir = snap.delta > 0 ? WAY[snap.axis][0] : WAY[snap.axis][1];
        fix = `. ${snap.mover.name} belongs ${snap.face}: it must move ${dir} ${Math.abs(snap.delta).toFixed(2)} in along ${snap.axis} to sit flush: ${relationHint(snap.mover, snap.axis, snap.delta, byId, snap.anchor)}`;
      } else {
        let { mover, anchor } = moverOf(plan, a, b);
        let meet = meetMove(mover, anchor);
        if (meet && !editable(mover, meet.axis) && editable(anchor, meet.axis)) {
          const swap = meetMove(anchor, mover);
          if (swap) [mover, anchor, meet] = [anchor, mover, swap];
        }
        fix = meet ? `. ${mover.name} must move ${meet.dir} ${meet.gap.toFixed(2)} in along ${meet.axis} to meet ${anchor.name}: ${relationHint(mover, meet.axis, signed(meet.axis, meet.dir, meet.gap), byId, anchor)}` : "";
      }
      gaps.push(`${a.name} and ${b.name} are joined but they do not touch: ${gap.toFixed(2)} in ${way.dir} along ${way.axis}${fix}`);
    }
  }
  for (const pose of poses) {
    const part = plan.parts.find((item) => item.id === pose.id);
    if (!part || !/\b(floor|bottom|shelf)\b/.test(words(part))) continue;
    const carriers = poses.filter((other) => {
      if (other.id === pose.id) return false;
      const owner = plan.parts.find((item) => item.id === other.id);
      return !!owner && /\b(wall|side|leg|post|apron|rail)\b/.test(words(owner));
    });
    if (carriers.length < 2) continue;
    const x0 = Math.min(...carriers.map((item) => item.bounds.min.x)) - 1;
    const x1 = Math.max(...carriers.map((item) => item.bounds.max.x)) + 1;
    const z0 = Math.min(...carriers.map((item) => item.bounds.min.z)) - 1;
    const z1 = Math.max(...carriers.map((item) => item.bounds.max.z)) + 1;
    if (pose.bounds.min.x < x0 || pose.bounds.max.x > x1 || pose.bounds.min.z < z0 || pose.bounds.max.z > z1) {
      // The axis it pokes out furthest on, and the move that centers it over the parts that carry it.
      const out = (["x", "z"] as const).map((axis) => {
        const lo = axis === "x" ? x0 : z0;
        const hi = axis === "x" ? x1 : z1;
        return { axis, past: Math.max(lo - pose.bounds.min[axis], pose.bounds.max[axis] - hi), room: hi - lo - 2, size: pose.bounds.max[axis] - pose.bounds.min[axis], shift: (lo + hi) / 2 - midOf(pose, axis) };
      }).sort((p, q) => q.past - p.past)[0];
      const nearest = [...carriers].sort((p, q) => Math.abs(midOf(p, out.axis) - midOf(pose, out.axis)) - Math.abs(midOf(q, out.axis) - midOf(pose, out.axis)))[0];
      const fix = out.size <= out.room + 2.01
        ? `${pose.name} must move ${out.shift > 0 ? WAY[out.axis][0] : WAY[out.axis][1]} ${Math.abs(out.shift).toFixed(2)} in along ${out.axis} to sit over them: ${relationHint(pose, out.axis, out.shift, byId, nearest)}`
        : `Make ${pose.name} at most ${(out.room + 2).toFixed(2)} in along ${out.axis}; it is ${out.size.toFixed(2)} in`;
      gaps.push(`${pose.name} sits outside the parts that support it: it reaches ${out.past.toFixed(2)} in past them along ${out.axis}. ${fix}`);
    }
  }
  const tilted = poses.filter((pose) => {
    const part = plan.parts.find((item) => item.id === pose.id);
    return !!part && /\bleg\b/.test(words(part)) && pose.rotations.some((turn) => turn.axis !== "y" && Math.abs(turn.degrees) > 1);
  });
  if (tilted.length >= 2) {
    const span = (points: Vec3[], axis: "x" | "z") => Math.max(...points.map((point) => point[axis])) - Math.min(...points.map((point) => point[axis]));
    const feet = span(tilted.map((pose) => pose.foot), "x") + span(tilted.map((pose) => pose.foot), "z");
    const tops = span(tilted.map((pose) => pose.top), "x") + span(tilted.map((pose) => pose.top), "z");
    if (tops > feet + 0.5) gaps.push("splayed legs lean inward; the feet should span wider than the tops");
  }
  for (const feature of plan.features) {
    const claimed = feature.phrase.match(/entrance|cut-?out|hole|recess|notch|dado|taper/i)?.[0]?.toLowerCase().replace("-", "");
    if (!claimed) continue;
    const kind = /entrance|cutout|recess/.test(claimed) ? "cutout" : claimed === "hole" ? "hole" : claimed;
    const hosts = plan.parts.filter((part) => {
      const text = words(part);
      const named = feature.partIds.length === 0 || feature.partIds.includes(part.id);
      if (!named) return false;
      if (/entrance/.test(feature.phrase)) return /front|wall|side|door|face/.test(text);
      if (/candle|recess/.test(feature.phrase)) return /top|plate|seat|slab/.test(text);
      return true;
    });
    const op = hosts.find((part) => (part.ops ?? []).some((item) => item.kind === kind || (kind === "cutout" && item.kind === "hole")) || (kind === "taper" && plan.relations.some((relation) => relation.kind === "taper" && relation.part === part.id)));
    if (!op) {
      gaps.push(`the plan claims ${feature.phrase} and no part has that cut`);
      continue;
    }
    if (kind !== "taper" && !opSize(plan, op, kind === "hole" ? "hole" : "cutout")) gaps.push(`${feature.phrase} needs a size: a width and a height, or a diameter`);
  }
  // A shape the plan claims (curved rockers, a rounded top, an arched apron, a scalloped edge) is a shaping cut on the part it names.
  const SHAPE_WORD = /\b(curv(?:e|ed|es|ing)|round(?:ed)?|arch(?:ed|es)?|scallop(?:ed|s)?)\b/i;
  for (const feature of plan.features) {
    const word = feature.phrase.match(SHAPE_WORD)?.[1]?.toLowerCase();
    if (!word) continue;
    const profile = word.startsWith("curv") ? "curve" : word.startsWith("round") ? "round" : word.startsWith("arch") ? "arch" : "scallop";
    // Dowels and rods are round as bought.
    const shapedStock = (part: BoardPlan["parts"][number]) => part.stock.kind === "board" || part.stock.kind === "sheet";
    const named = plan.parts.filter((part) => feature.partIds.includes(part.id) && shapedStock(part));
    const hasShape = (part: BoardPlan["parts"][number]) => (part.ops ?? []).some((op) => op.kind === "shape");
    if (feature.partIds.length && !named.length) continue;
    const missing = named.length ? named.filter((part) => !hasShape(part)) : plan.parts.some((part) => shapedStock(part) && hasShape(part)) ? [] : null;
    if (missing && !missing.length) continue;
    const who = missing ? missing.map((part) => part.name).join(", ") : "no part";
    gaps.push(`the plan claims ${feature.phrase} and ${who} ${missing && missing.length === 1 ? "has" : "have"} no shaping cut: add an op {kind: "shape", profile: "${profile}", rise: inches} to ${missing ? "each part it shapes" : "the part it shapes, and map the feature to it"}`);
  }
  for (const part of plan.parts) {
    if (part.stock.kind === "hardware") continue;
    const spec = parseStock(part.stock.nominal) ?? (part.stock.kind === "dowel" ? parseDowel(part.stock.nominal) : null);
    if (!spec && part.stock.kind !== "sheet") {
      gaps.push(`${part.name} needs a stock size, such as 1x4 or 1.5x3.5`);
      continue;
    }
    const laminated = !!spec && plan.joints.some((joint) => joint.kind === "glue" && (joint.a === part.id || joint.b === part.id))
      && part.stock.actual.thick > spec.max + 0.08
      && Math.abs(part.stock.actual.thick / spec.thick - Math.round(part.stock.actual.thick / spec.thick)) < 0.08
      && Math.round(part.stock.actual.thick / spec.thick) >= 2;
    if (spec && !thicknessFits(part.stock.actual.thick, spec) && !laminated) {
      gaps.push(`${part.name} is ${part.stock.actual.thick.toFixed(2)} in thick and ${part.stock.nominal} is ${spec.thick.toFixed(2)} in`);
    }
    if (part.stock.kind === "sheet") {
      const long = Math.max(part.stock.length, part.stock.actual.face);
      const short = Math.min(part.stock.length, part.stock.actual.face);
      if (!fitsSheet(long, short) && !seamDeclared(plan, part)) {
        const split = sheetPieces(long, short).length;
        gaps.push(`${part.name} is ${long.toFixed(2)} × ${short.toFixed(2)} in and the largest sheet is ${SHEET_L} × ${SHEET_W} in: make it at most ${SHEET_L} in long and ${SHEET_W} in wide, or split it into ${split} parts joined at a seam (name the seam in the parts)`);
      }
      if (!plyInches(part.stock.actual.thick) && !laminated) {
        gaps.push(`${part.name} is ${part.stock.actual.thick.toFixed(2)} in thick and no plywood in the Buy is that thick`);
      }
      if (spec?.face != null && !/ply|sheet/i.test(part.stock.nominal ?? "")) {
        gaps.push(`${part.name} is edge-glued ${part.stock.nominal} lumber, not plywood`);
      }
      continue;
    }
    if (!spec || spec.face == null) continue;
    const limit = Math.min(spec.face, widestBoard(spec.thick));
    if (part.stock.actual.face <= limit + 0.15) continue;
    const mates = plan.parts.filter((other) => other.id !== part.id && other.stock.kind === "board" && plan.joints.some((joint) => joint.kind === "glue" && ((joint.a === part.id && joint.b === other.id) || (joint.b === part.id && joint.a === other.id))));
    const glued = mates.length > 0 && mates.every((other) => other.stock.actual.face <= widestBoard(other.stock.actual.thick) + 0.15);
    if (glued) continue;
    // compileBoard buys it as edge-glued boards with glue and a glue-up step; only a Buy that lost that is a gap.
    if (!compiled.buy.instructions.some((step) => step.title === `Glue up ${part.name}`)) gaps.push(`${part.name} is wider than one ${part.stock.nominal}; it needs an edge-glued panel or sheet goods`);
  }
  for (const joint of plan.joints) {
    if (joint.kind !== "hang") continue;
    const host = plan.parts.find((part) => part.id === joint.b);
    if (!host || !/wall|cleat/.test(words(host))) gaps.push(`a hang joint's host must be the wall or a cleat, not ${host?.name ?? joint.b}`);
  }
  for (const part of plan.parts) {
    if (!/\blid\b|\bdoor\b/.test(words(part))) continue;
    const hinged = plan.joints.some((joint) => joint.kind === "hinge" && (joint.a === part.id || joint.b === part.id));
    const bought = compiled.buy.bom.some((line) => /hinge/i.test(line.name));
    if (!hinged && !bought) gaps.push(`${part.name} has no hinge`);
  }
  const partOf = (id: string) => plan.parts.find((part) => part.id === id) ?? plan.parts.find((part) => part.id === id.split("~")[0]);
  const isHardware = (id: string) => partOf(id)?.stock.kind === "hardware";
  const untilted = (pose: Pose) => !pose.rotations.some((turn) => Math.abs(turn.degrees) > 0.1);
  const linked = (id: string) => plan.joints.flatMap((joint) => (joint.a === id ? [joint.b] : joint.b === id ? [joint.a] : []));
  // Bought hardware sits on the parts it fastens: a hinge drawn in the air is in the wrong place. Wall anchors go into the wall, and packs of screws have no place.
  for (const pose of poses) {
    const part = partOf(pose.id);
    if (!part || part.stock.kind !== "hardware" || /\b(?:screws|nails|bolts|anchors?|plugs?|glue|finish|stain|paint|kit|pack)\b/.test(words(part))) continue;
    const partners = linked(part.id).map((id) => byId.get(id)).filter((other): other is Pose => !!other && !isHardware(other.id));
    const pool = partners.length ? partners : poses.filter((other) => other.id !== pose.id && !isHardware(other.id));
    if (!pool.length) continue;
    const near = pool.map((other) => ({ other, gap: orientedGap(pose, other) })).sort((p, q) => p.gap - q.gap)[0];
    if (near.gap <= 1 / 16) continue;
    const meet = meetMove(pose, near.other);
    const fix = meet ? `. ${pose.name} must move ${meet.dir} ${meet.gap.toFixed(2)} in along ${meet.axis} to meet ${near.other.name}: ${relationHint(pose, meet.axis, signed(meet.axis, meet.dir, meet.gap), byId, near.other)}` : "";
    gaps.push(partners.length
      ? `${pose.name} is joined to ${near.other.name} but does not touch it: ${near.gap.toFixed(2)} in away${fix}`
      : `${pose.name} touches no part of the build: it is ${near.gap.toFixed(2)} in from ${near.other.name}${fix}`);
  }
  // Hardware sits within the parts it fastens: a hinge, or a row of hinges, hanging past the end of the lid is misplaced.
  const rowsDone = new Set<string>();
  const round = (inches: number) => Math.round(inches * 1000) / 1000;
  for (const pose of poses) {
    const part = partOf(pose.id);
    if (!part || part.stock.kind !== "hardware" || /\b(?:screws|nails|bolts|anchors?|plugs?|glue|finish|stain|paint|kit|pack)\b/.test(words(part))) continue;
    const base = pose.id.split("~")[0];
    if (rowsDone.has(base)) continue;
    rowsDone.add(base);
    // A row of copies (hinges along a lid) is placed as one: judge the whole row against the parts it fastens.
    const row = poses.filter((other) => other.id.split("~")[0] === base);
    const partners = linked(base).map((id) => byId.get(id)).filter((other): other is Pose => !!other && !isHardware(other.id));
    // Not touching at all is the contact rule's failure.
    if (!partners.length || row.every((copy) => partners.every((other) => orientedGap(copy, other) > 1 / 16))) continue;
    // Rolls, mesh and sheets bought as hardware cover the build; the rule is for small fittings.
    if (Math.max(dimOf(pose, "x"), dimOf(pose, "y"), dimOf(pose, "z")) > 12) continue;
    const thin = (["x", "y", "z"] as const).reduce((low, axis) => (dimOf(pose, axis) < dimOf(pose, low) ? axis : low), "x" as "x" | "y" | "z");
    const span = (axis: "x" | "y" | "z") => Math.min(pose.bounds.max[axis], Math.max(...partners.map((other) => other.bounds.max[axis]))) - Math.max(pose.bounds.min[axis], Math.min(...partners.map((other) => other.bounds.min[axis])));
    // The axis it is mounted across (it sits on a face, outside the part) is not a containment axis; a row's own axis is.
    for (const axis of (["x", "y", "z"] as const).filter((item) => item !== thin && (span(item) > 1 / 16 || row.length > 1 && dimOf(pose, item) > 1 / 16 && new Set(row.map((copy) => copy.bounds.min[item].toFixed(2))).size > 1))) {
      const u0 = Math.min(...partners.map((other) => other.bounds.min[axis]));
      const u1 = Math.max(...partners.map((other) => other.bounds.max[axis]));
      const r0 = Math.min(...row.map((other) => other.bounds.min[axis]));
      const r1 = Math.max(...row.map((other) => other.bounds.max[axis]));
      const over = Math.max(u0 - r0, r1 - u1);
      // A hinge barrel or bracket lip may stand a little proud of an edge.
      if (over <= 0.25) continue;
      const rowAxis = row.length > 1 && new Set(row.map((copy) => copy.bounds.min[axis].toFixed(2))).size > 1;
      const lead = byId.get(base) ?? pose;
      const names = partners.map((other) => other.name).join(" and ");
      const slack = (u1 - u0) - (r1 - r0);
      if (slack < -0.01) {
        gaps.push(`${pose.name} hangs ${over.toFixed(2)} in past ${names} along ${axis}: hardware sits within the part it fastens, and the row is ${(r1 - r0).toFixed(2)} in on a ${(u1 - u0).toFixed(2)} in part. Space the copies closer or use fewer`);
        break;
      }
      const inset = Math.min(0.25, slack / 2);
      const delta = rowAxis ? (u0 + u1) / 2 - (r0 + r1) / 2 : r0 < u0 ? u0 - r0 + inset : u1 - r1 - inset;
      const spaced = plan.relations.find((relation): relation is Extract<BoardPlan["relations"][number], { kind: "spaced" }> => relation.kind === "spaced" && relation.part === base && relation.axis === axis);
      let how: string;
      if (spaced?.start != null) {
        if (fixSink) fixSink.push({ kind: "row", part: base, axis, start: round(spaced.start + delta) });
        how = `the row of ${lead.name} starts at ${spaced.start.toFixed(2)}; set its start to ${(spaced.start + delta).toFixed(2)}`;
      } else how = relationHint(lead, axis, delta, byId, partners[0]);
      gaps.push(`${pose.name} hangs ${over.toFixed(2)} in past ${names} along ${axis}: hardware sits within the part it fastens. Move ${row.length > 1 ? `the row of ${lead.name}` : lead.name} ${delta > 0 ? WAY[axis][0] : WAY[axis][1]} ${Math.abs(delta).toFixed(2)} in along ${axis}: ${how}`);
      break;
    }
  }
  // Flat hardware (a hinge leaf, a plate, a bracket) lies flat on the face it is mounted to, not edge-on to it.
  for (const pose of poses) {
    const part = partOf(pose.id);
    if (pose.id.includes("~") || !part || part.stock.kind !== "hardware" || /\b(?:screws|nails|bolts|anchors?|plugs?|glue|finish|stain|paint|kit|pack|hooks?|knobs?|pulls?|handles?)\b/.test(words(part))) continue;
    if (pose.rotations.some((turn) => Math.abs(turn.degrees) > 0.1)) continue;
    const plate = plateAxis(pose);
    if (!plate) continue;
    const row = poses.filter((other) => other.id.split("~")[0] === pose.id);
    const partners = linked(pose.id).map((id) => byId.get(id)).filter((other): other is Pose => !!other && !isHardware(other.id));
    const span = (p: Pose, q: Pose, axis: "x" | "y" | "z") => Math.min(p.bounds.max[axis], q.bounds.max[axis]) - Math.max(p.bounds.min[axis], q.bounds.min[axis]);
    const contacts: { axis: "x" | "y" | "z"; other: Pose; area: number }[] = [];
    let set = false;
    for (const copy of row) for (const other of partners) {
      const spans = (["x", "y", "z"] as const).map((axis) => ({ axis, len: span(copy, other, axis) }));
      // Let into the wood along its thin side (a mortised hinge): it lies flat already.
      if (spans.every((item) => item.len > 1 / 16)) { if (spans.find((item) => item.axis === plate)!.len >= dimOf(copy, plate) - 0.01) set = true; continue; }
      const touch = spans.filter((item) => Math.abs(item.len) <= 1 / 16);
      const open = spans.filter((item) => item.len > 1 / 16);
      if (touch.length === 1 && open.length === 2) contacts.push({ axis: touch[0].axis, other, area: open[0].len * open[1].len });
    }
    if (set || !contacts.length || contacts.some((item) => item.axis === plate)) continue;
    const mount = contacts.sort((p, q) => q.area - p.area)[0];
    const longOf = (size: { width: number; height: number; depth: number }) => (size.width >= size.height && size.width >= size.depth ? "x" : size.height >= size.depth ? "y" : "z");
    const thinOf = (size: { width: number; height: number; depth: number }) => (size.width <= size.height && size.width <= size.depth ? "x" : size.height <= size.depth ? "y" : "z");
    const now = localSize(part.stock, part.along, part.orient);
    let turn: { along: "x" | "y" | "z"; orient: "flat" | "on-edge" | "upright" } | null = null;
    for (const along of [part.along, ...(["x", "y", "z"] as const).filter((axis) => axis !== part.along)]) {
      for (const orient of ["flat", "on-edge", "upright"] as const) {
        const size = localSize(part.stock, along, orient);
        if (thinOf(size) !== mount.axis) continue;
        const keeps = (pick: { along: "x" | "y" | "z"; orient: "flat" | "on-edge" | "upright" }) => pick.along === part.along && longOf(localSize(part.stock, pick.along, pick.orient)) === longOf(now);
        if (!turn || (!keeps(turn) && keeps({ along, orient }))) turn = { along, orient };
      }
      if (turn) break;
    }
    if (turn && fixSink) fixSink.push({ kind: "orient", part: part.id, along: turn.along, orient: turn.orient });
    gaps.push(`${pose.name} stands edge-on to ${mount.other.name}'s face: a hinge leaf, plate or bracket lies flat on the face it is mounted to. Turn ${pose.name} so its thin side runs along ${mount.axis}${turn ? `: set along ${turn.along} and orient ${turn.orient}` : ""}`);
  }
  // Mitered frame pieces lie in one plane: a rail in front of the stiles leaves the corners open.
  const framedParts = frameMembers(plan, poses);
  // And they all face one way: a member whose face normal differs from the rest of the frame stands across it.
  {
    const normals = new Map<string, number>();
    for (const id of framedParts) { const plane = byId.get(id) && plateAxis(byId.get(id)!); if (plane) normals.set(plane, (normals.get(plane) ?? 0) + 1); }
    const frameNormal = [...normals.entries()].sort((p, q) => q[1] - p[1])[0]?.[0];
    if (frameNormal && normals.size > 1) {
      for (const id of framedParts) {
        const pose = byId.get(id)!;
        const plane = plateAxis(pose);
        if (plane && plane !== frameNormal) gaps.push(`${pose.name} faces a different way from the rest of the frame: its face normal is along ${plane} and the frame's is along ${frameNormal}. Turn ${pose.name} so it lies in the frame's plane`);
      }
    }
  }
  for (const joint of plan.joints) {
    const a = byId.get(joint.a);
    const b = byId.get(joint.b);
    if (!a || !b || !framedParts.has(a.id) || !framedParts.has(b.id)) continue;
    const plane = plateAxis(a);
    if (!plane || plateAxis(b) !== plane || Math.abs(a.bounds.min[plane] - b.bounds.min[plane]) <= 1 / 16) continue;
    let { mover, anchor } = moverOf(plan, a, b);
    if (!editable(mover, plane) && editable(anchor, plane)) [mover, anchor] = [anchor, mover];
    const delta = anchor.bounds.min[plane] - mover.bounds.min[plane];
    gaps.push(`${mover.name} sits ${Math.abs(delta).toFixed(2)} in out of the frame's plane: mitered frame pieces lie in one plane. ${mover.name} must move ${delta > 0 ? WAY[plane][0] : WAY[plane][1]} ${Math.abs(delta).toFixed(2)} in along ${plane} to line up with ${anchor.name}: ${relationHint(mover, plane, delta, byId, anchor)}`);
  }
  // Legs, braces, stretchers and rockers come in mirrored pairs: each one has a twin across the build's middle, the
  // same size, tilted the same amount and spaced the same. Checked left to right, or front to back for a build turned that way.
  for (const [role, label] of [[/\blegs?\b/, "leg"], [/\bbraces?\b/, "brace"], [/\bstretchers?\b/, "stretcher"], [/\brockers?\b/, "rocker"]] as const) {
    const group = poses.filter((pose) => {
      const part = partOf(pose.id);
      return !!part && part.stock.kind !== "hardware" && role.test(words(part));
    });
    if (group.length < 2) continue;
    const mid = (pose: Pose, axis: "x" | "y" | "z") => (pose.bounds.min[axis] + pose.bounds.max[axis]) / 2;
    const dims = (pose: Pose) => { const part = partOf(pose.id)!; return [part.stock.length, part.stock.actual.face, part.stock.actual.thick].sort((p, q) => p - q); };
    const tilt = (pose: Pose, axis: "x" | "y" | "z") => Math.abs(pose.rotations.filter((turn) => turn.axis === axis).reduce((sum, turn) => sum + turn.degrees, 0));
    const twins = (p: Pose, q: Pose) => dims(p).every((value, index) => Math.abs(value - dims(q)[index]) <= 1 / 16) && (["x", "y", "z"] as const).every((axis) => Math.abs(tilt(p, axis) - tilt(q, axis)) <= 0.5);
    // A board's thickness of play: a stretcher on a leg's outer face against one on the inner face still reads as a pair.
    const ROOM = 0.8;
    const across = (axis: "x" | "z") => {
      const centre = (Math.min(...group.map((pose) => mid(pose, axis))) + Math.max(...group.map((pose) => mid(pose, axis)))) / 2;
      const misses: { pose: Pose; near: Pose | null; off: number; size: boolean }[] = [];
      for (const pose of group) {
        const want = { x: mid(pose, "x"), y: mid(pose, "y"), z: mid(pose, "z") };
        want[axis] = 2 * centre - want[axis];
        const scored = group.map((other) => ({ other, off: Math.max(...(["x", "y", "z"] as const).map((item) => Math.abs(mid(other, item) - want[item]))) })).sort((p, q) => p.off - q.off);
        const match = scored.find((item) => item.off <= ROOM && twins(pose, item.other));
        if (match) continue;
        const near = scored.find((item) => item.other !== pose) ?? null;
        misses.push({ pose, near: near?.other ?? null, off: near?.off ?? 0, size: !!near && Math.max(Math.abs(mid(near.other, "x") - want.x), Math.abs(mid(near.other, "z") - want.z)) <= ROOM && !twins(pose, near.other) });
      }
      return misses;
    };
    // Named left and right, the pair mirrors left to right; otherwise either way, for a build turned front to back.
    const sided = group.some((pose) => /\b(?:left|right)\b/i.test(pose.name));
    const lr = across("x");
    if (!lr.length) continue;
    if (!sided && !across("z").length) continue;
    const miss = lr[0];
    if (miss.near && miss.size) gaps.push(`${miss.pose.name} and ${miss.near.name} are a mirrored pair of ${label}s but differ in size or angle: give them the same length, stock and tilt`);
    else if (miss.near) gaps.push(`${miss.pose.name} has no mirrored twin across the build's middle: the nearest, ${miss.near.name}, sits ${miss.off.toFixed(2)} in off the mirror spot. Mirrored ${label}s match in size, angle and spacing; place it to mirror its twin`);
  }
  // A French cleat's two halves lie parallel, face to face, and overlap in height so the bevels hook.
  const halves = [...frenchCleats(plan)].map((id) => byId.get(id)).filter((pose): pose is Pose => !!pose);
  for (let i = 0; i < halves.length; i++) {
    for (let j = i + 1; j < halves.length; j++) {
      const a = halves[i];
      const b = halves[j];
      if (!joined(plan, a.id, b.id)) continue;
      const along = (pose: Pose) => (["x", "y", "z"] as const).reduce((high, axis) => (dimOf(pose, axis) > dimOf(pose, high) ? axis : high), "x" as "x" | "y" | "z");
      const thinA = plateAxis(a);
      if (along(a) !== along(b) || thinA !== plateAxis(b)) {
        gaps.push(`${a.name} and ${b.name} are the two halves of a French cleat and must lie parallel: give both the same along and orient`);
        continue;
      }
      if (!thinA) continue;
      const height = (["x", "y", "z"] as const).find((axis) => axis !== along(a) && axis !== thinA)!;
      const shared = Math.min(a.bounds.max[height], b.bounds.max[height]) - Math.max(a.bounds.min[height], b.bounds.min[height]);
      if (shared >= 0.5 * Math.min(dimOf(a, height), dimOf(b, height))) continue;
      let mover = b;
      let anchor = a;
      if (!editable(mover, height) && editable(anchor, height)) [mover, anchor] = [anchor, mover];
      const delta = midOf(anchor, height) - midOf(mover, height);
      gaps.push(`${a.name} and ${b.name} do not overlap enough to hook: the halves of a French cleat nest face to face. ${mover.name} must move ${delta > 0 ? WAY[height][0] : WAY[height][1]} ${Math.abs(delta).toFixed(2)} in along ${height} to line up with ${anchor.name}: ${relationHint(mover, height, delta, byId, anchor)}`);
    }
  }
  // A flat shelf hung on a cleat with nothing under or behind it tips off the cleat: it needs a back or brackets.
  for (const pose of poses) {
    const part = partOf(pose.id);
    if (!part || part.stock.kind === "hardware" || !/\b(?:shelf|ledge)\b/.test(words(part)) || plateAxis(pose) !== "y") continue;
    const mates = linked(pose.id).map((id) => ({ id, part: partOf(id), pose: byId.get(id) }));
    const onCleat = mates.some((mate) => !!mate.part && /cleat/i.test(words(mate.part))) || plan.joints.some((joint) => joint.kind === "hang" && (joint.a === pose.id || joint.b === pose.id));
    if (!onCleat) continue;
    const carried = mates.some((mate) => !!mate.part && !/cleat/i.test(words(mate.part)) && (mate.part.stock.kind === "hardware" ? /bracket|brace|support/i.test(words(mate.part)) : !!mate.pose && plateAxis(mate.pose) !== "y"))
      || plan.relations.some((relation) => relation.kind === "on-top-of" && relation.part === pose.id && !/cleat/i.test(words(partOf(relation.host) ?? part)));
    if (!carried) gaps.push(`${pose.name} hangs only on a cleat: a flat shelf needs a back board (the cleat screws to the back) or brackets under it to carry a load. Add a back or brackets joined to ${pose.name}`);
  }
  // Nothing goes below the floor.
  const lowest = [...poses].sort((p, q) => p.bounds.min.y - q.bounds.min.y)[0];
  if (lowest && lowest.bounds.min.y < -0.05) gaps.push(`${lowest.name} sits ${(-lowest.bounds.min.y).toFixed(2)} in below the floor`);
  // A box's side ends flush with the front and back it is joined to (and a front or back with the sides); running past them is a misplaced or overlong part.
  const sideWord = /\b(?:side|end)\b/;
  const faceWord = /\b(?:front|back)\b/;
  const longAxis = (pose: Pose): "x" | "y" | "z" => (pose.size.width >= pose.size.height && pose.size.width >= pose.size.depth ? "x" : pose.size.height >= pose.size.depth ? "y" : "z");
  const thinAxis = (pose: Pose): "x" | "y" | "z" => (pose.size.width <= pose.size.height && pose.size.width <= pose.size.depth ? "x" : pose.size.height <= pose.size.depth ? "y" : "z");
  const role = (id: string): "side" | "face" | null => {
    const part = partOf(id);
    if (!part || part.stock.kind === "hardware") return null;
    const text = words(part);
    return sideWord.test(text) && !faceWord.test(text) ? "side" : faceWord.test(text) && !sideWord.test(text) ? "face" : null;
  };
  for (const pose of poses) {
    const mine = role(pose.id);
    if (!mine || !untilted(pose)) continue;
    const part = partOf(pose.id)!;
    const axis = longAxis(pose);
    const others = (["x", "y", "z"] as const).filter((item) => item !== axis);
    const ends = linked(part.id).map((id) => byId.get(id)).filter((other): other is Pose => !!other && untilted(other) && role(other.id) === (mine === "side" ? "face" : "side") && thinAxis(other) === axis
      // Side by side across the side's thickness (butted or touching), and sharing its height.
      && others.every((item) => {
        const shared = Math.min(other.bounds.max[item], pose.bounds.max[item]) - Math.max(other.bounds.min[item], pose.bounds.min[item]);
        return shared > 0.5 || (item === thinAxis(pose) && shared >= -0.1);
      }));
    const lo = ends.filter((other) => midOf(other, axis) < midOf(pose, axis));
    const hi = ends.filter((other) => midOf(other, axis) > midOf(pose, axis));
    if (!lo.length || !hi.length) continue;
    const s0 = Math.min(...lo.map((other) => other.bounds.min[axis]));
    const s1 = Math.max(...hi.map((other) => other.bounds.max[axis]));
    const past0 = s0 - pose.bounds.min[axis];
    const past1 = pose.bounds.max[axis] - s1;
    const worst = Math.max(past0, past1);
    if (worst <= 0.125) continue;
    const endName = (past0 >= past1 ? lo : hi)[0].name;
    const pair = `${lo[0].name} and ${hi[0].name}`;
    const size = pose.bounds.max[axis] - pose.bounds.min[axis];
    const need = s1 - s0;
    const spanned = plan.relations.some((relation) => relation.kind === "between" && relation.part === part.id && relation.axis === axis);
    if (size > need + 0.25) {
      if (fixSink && !spanned && !pose.id.includes("~") && Math.abs(part.stock.length - size) < 0.01) fixSink.push({ kind: "length", part: part.id, length: Math.round(need * 1000) / 1000 });
      gaps.push(`${pose.name} runs ${worst.toFixed(2)} in past ${endName} along ${axis}: the box is ${need.toFixed(2)} in there and ${pose.name} is ${size.toFixed(2)} in. Cut ${pose.name} to ${need.toFixed(2)} in so it ends flush with ${pair}`);
    } else {
      const delta = (s0 + s1) / 2 - midOf(pose, axis);
      gaps.push(`${pose.name} runs ${worst.toFixed(2)} in past ${endName} along ${axis}. ${pose.name} must move ${delta > 0 ? WAY[axis][0] : WAY[axis][1]} ${Math.abs(delta).toFixed(2)} in along ${axis} to center on ${pair}: ${relationHint(pose, axis, delta, byId, lo[0])}`);
    }
  }
  const shown = compiled.buy.feasibility?.summary?.match(/~\$([\d,.]+)/);
  if (shown) {
    const sum = compiled.buy.bom.reduce((total, line) => total + (line.estimatedCost ?? 0), 0);
    if (Math.abs(Number(shown[1].replace(/,/g, "")) - sum) > 0.51) gaps.push("the summary price is not the Buy total");
  }
  return gaps;
}
