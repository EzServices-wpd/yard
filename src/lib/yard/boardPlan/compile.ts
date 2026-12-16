import { getCatalogItem } from "../catalog";
import { nestBoardCount, nestSheetCount } from "../aiSpec/compile";
import { boardPriceUsd } from "../pricedStock";
import { spanFindings } from "../spanCheck";
import { orderStepsBySupport } from "../supportOrder";
import type { AssemblyStep, BomLine, BuildPlan, CutLine, Panel, PanelType, YardProject } from "../types";
import type { BoardPlan, Pose, Vec3 } from "./schema";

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

function cutNote(pose: Pose): string {
  const notes: string[] = [];
  for (const turn of pose.rotations) {
    if (Math.abs(turn.degrees) > 0.1) notes.push(`Set this piece at ${turn.degrees}° about the ${turn.axis} axis.`);
  }
  for (const miter of pose.miters) notes.push(`Miter the ${miter.end} ${miter.degrees}° off square.`);
  if (pose.taper) notes.push(`Taper from ${pose.taper.from} in to ${pose.taper.to} in along the length.`);
  return notes.join(" ");
}

function blankLength(plan: BoardPlan, pose: Pose): number {
  const part = plan.parts.find((item) => item.id === pose.id);
  if (!part) return 0;
  let length = part.stock.length;
  const thick = part.stock.actual.thick;
  for (const miter of pose.miters) length += thick * Math.tan((miter.degrees * Math.PI) / 180);
  return Math.round(length * 1000) / 1000;
}

function sheetStock(thick: number, label: string): { id?: string; price?: number; name: string } {
  const id = label === "4×8"
    ? (thick <= 0.3 ? "plywood-1-4-4x8" : thick <= 0.6 ? "plywood-1-2-4x8" : "plywood-3-4-4x8")
    : label === "2×4"
      ? (thick <= 0.3 ? "plywood-1-4-2x4" : thick <= 0.6 ? "plywood-1-2-2x4" : "plywood-3-4-2x4")
      : undefined;
  const item = id ? getCatalogItem(id) : undefined;
  if (item) return { id, price: boardPriceUsd(item) ?? undefined, name: item.name };
  const full = getCatalogItem(thick <= 0.3 ? "plywood-1-4-4x8" : thick <= 0.6 ? "plywood-1-2-4x8" : "plywood-3-4-4x8");
  return { name: `${thick} in plywood 4×4`, price: full?.unitCostUsd != null ? Math.round(full.unitCostUsd * 0.5 * 100) / 100 : undefined };
}

function stockLabel(plan: BoardPlan, pose: Pose): string {
  const part = plan.parts.find((item) => item.id === pose.id);
  if (!part) return pose.name;
  if (part.stock.price.source === "listing") return getCatalogItem(part.stock.price.catalogId)?.name ?? part.stock.price.catalogId;
  const bits = [part.stock.species, part.stock.nominal].filter(Boolean).join(" ");
  return bits || pose.name;
}

export function compileBoard(plan: BoardPlan, poses: Pose[]): CompiledBoard {
  const panels: Panel[] = poses.map((pose) => {
    const part = plan.parts.find((item) => item.id === pose.id)!;
    const listing = part.stock.price.source === "listing" ? part.stock.price.catalogId : "lumber-1x4-8";
    const note = cutNote(pose);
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
      ...(part.ops?.some((op) => op.kind === "cutout" || op.kind === "hole" || op.kind === "notch" || op.kind === "dado")
        ? { cutouts: part.ops.filter((op) => op.kind !== "taper").map((op, index) => ({ id: `${pose.id}-${op.kind}-${index}`, x: 0, y: 0, width: Math.min(pose.size.width, 4), height: Math.min(pose.size.height, 4), label: op.kind })) }
        : {}),
      ...(note ? { cutNote: note } : {}),
      blank: {
        lengthIn: blankLength(plan, pose),
        widthIn: part.stock.kind === "dowel" ? part.stock.actual.thick : part.stock.actual.face,
        thicknessIn: part.stock.actual.thick,
      },
    };
  });
  const max = (axis: keyof Vec3) => Math.max(0, ...panels.map((panel) => panel.position[axis] + panel.size[axis === "x" ? "width" : axis === "y" ? "height" : "depth"]));
  const project: YardProject = {
    id: `board-${plan.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    name: plan.name,
    prompt: "",
    kind: "custom",
    overall: { width: Math.max(1, max("x")), height: Math.max(1, max("y")), depth: Math.max(1, max("z")) },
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
    const note = cutNote(pose);
    return {
      id: `${part.stock.price.source === "listing" ? part.stock.price.catalogId : "estimate"}|${pose.id}`,
      name: pose.name,
      quantity: 1,
      lengthIn: blankLength(plan, pose),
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
    const key = listing ?? `estimate:${part.stock.species ?? ""}:${part.stock.nominal ?? ""}:${part.stock.actual.thick}:${part.stock.actual.face}`;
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
    const pieces = rows.map((pose) => {
      const owner = plan.parts.find((item) => item.id === pose.id)!;
      return [blankLength(plan, pose), owner.stock.actual.face] as [number, number];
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
    const cuts = row.poses.map((pose) => blankLength(plan, pose));
    const stockLengths = [72, 96, 120, 144];
    const longest = Math.max(...cuts);
    const board = row.listing
      ? (getCatalogItem(row.listing)?.dims.length ?? 96)
      : (stockLengths.find((length) => length + 0.01 >= longest) ?? 144);
    const qty = Math.max(1, nestBoardCount(cuts, board));
    const item = row.listing ? getCatalogItem(row.listing) : undefined;
    const feet = Math.round(board / 12);
    const nominal = part.stock.nominal ?? "board";
    const titled = [part.stock.species, `${nominal} × ${feet} ft`].filter(Boolean).join(" ");
    const catalogName = item?.name ?? titled;
    const name = row.listing
      ? (part.stock.species && !catalogName.toLowerCase().includes(part.stock.species.toLowerCase()) ? `${part.stock.species} ${catalogName}` : catalogName)
      : `${titled} — Estimated price`;
    const cost = row.listing ? boardPriceUsd(item) : row.usd;
    bom.push({
      name,
      quantity: qty,
      unit: qty === 1 ? "board" : "boards",
      ...(row.listing ? { catalogId: row.listing, searchQuery: item?.searchQuery } : {}),
      estimatedCost: cost != null ? Math.round(cost * qty * 100) / 100 : undefined,
      notes: [row.listing ? "" : "Estimated price", row.poses.map((pose) => pose.name).join(", ")].filter(Boolean).join(" · "),
    });
  }
  for (const pose of poses) {
    const part = plan.parts.find((item) => item.id === pose.id);
    if (!part || part.stock.kind !== "hardware") continue;
    const name = part.stock.price.source === "estimate" ? `${part.name} — Estimated price` : (getCatalogItem(part.stock.price.catalogId)?.name ?? part.name);
    const cost = part.stock.price.source === "estimate" ? part.stock.price.usd : getCatalogItem(part.stock.price.catalogId)?.unitCostUsd;
    bom.push({
      name,
      quantity: 1,
      unit: "each",
      estimatedCost: cost,
      ...(part.stock.price.source === "listing" ? { catalogId: part.stock.price.catalogId } : { notes: "Estimated price" }),
    });
  }
  const screwJoints = plan.joints.filter((joint) => joint.kind === "screw" || joint.kind === "pocket");
  if (screwJoints.length) {
    const qty = screwJoints.length * 2;
    bom.push({ name: "#8 wood screws — Estimated price", quantity: qty, unit: "each", estimatedCost: Math.round(qty * 0.1 * 100) / 100, notes: "Estimated price" });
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
  const ordered = orderStepsBySupport(project, steps).map((step, index) => ({ ...step, step: index + 1 }));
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

function penetration(a: Pose, b: Pose): number {
  const axisOf = (pose: Pose, index: number): Vec3 => {
    const origin = pose.corners[0];
    const tip = pose.corners[index] ?? origin;
    return { x: tip.x - origin.x, y: tip.y - origin.y, z: tip.z - origin.z };
  };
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

function joined(plan: BoardPlan, a: string, b: string): boolean {
  return plan.joints.some((joint) => (joint.a === a && joint.b === b) || (joint.a === b && joint.b === a));
}

/** Every part is jointed, nothing passes through, every feature is mapped, and the Buy is the stock record. */
export function checkBoard(plan: BoardPlan, poses: Pose[], compiled: CompiledBoard): string[] {
  const gaps: string[] = [];
  const byId = new Map(poses.map((pose) => [pose.id, pose]));
  for (let i = 0; i < poses.length; i++) {
    for (let j = i + 1; j < poses.length; j++) {
      const a = poses[i];
      const b = poses[j];
      const depth = penetration(a, b);
      if (depth <= 0.1) continue;
      const miterShare = joined(plan, a.id, b.id) && (a.miters.length > 0 || b.miters.length > 0);
      if (miterShare) continue;
      const tag = (pose: Pose) => poses.some((other) => other.id !== pose.id && other.name === pose.name) ? `${pose.name} (${pose.id})` : pose.name;
      if (!joined(plan, a.id, b.id)) {
        gaps.push(`overlap: ${tag(a)} passes through ${tag(b)}`);
        continue;
      }
      const host = (a.bounds.max.y - a.bounds.min.y) >= (b.bounds.max.y - b.bounds.min.y) ? a : b;
      const other = host === a ? b : a;
      const hostSize = Math.min(host.size.width, host.size.height, host.size.depth);
      const limit = Math.min(0.5, hostSize / 2);
      if (depth > limit + 0.001) gaps.push(`overlap: ${tag(other)} embeds ${depth.toFixed(2)} in into ${tag(host)}`);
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
  const floor = poses.filter((pose) => pose.bounds.min.y <= 0.1);
  if (floor.length && !plan.joints.some((joint) => joint.kind === "hang")) {
    const x0 = Math.min(...floor.map((pose) => pose.bounds.min.x));
    const x1 = Math.max(...floor.map((pose) => pose.bounds.max.x));
    const z0 = Math.min(...floor.map((pose) => pose.bounds.min.z));
    const z1 = Math.max(...floor.map((pose) => pose.bounds.max.z));
    const base = Math.min(x1 - x0, z1 - z0);
    const height = Math.max(...poses.map((pose) => pose.bounds.max.y));
    if (base + 0.5 < height * 0.5) gaps.push("the frame will tip unless it is held");
  }
  const words = (part: BoardPlan["parts"][number]) => `${part.role} ${part.name}`.toLowerCase();
  const mayStand = /leg|post|foot|base|rocker|runner|wall|cleat|side|box|rail|apron|stretcher|beam/;
  for (const pose of poses) {
    const part = plan.parts.find((item) => item.id === pose.id);
    if (!part || pose.bounds.min.y > 0.1 || mayStand.test(words(part))) continue;
    if (/bracket|shelf|lid|peg|hook|top|door/.test(words(part))) gaps.push(`${part.name} rests on the floor`);
  }
  const wallMade = /french cleat|keyhole|cleat strip|wall anchor|lag screw|\bcleat\b/i;
  const wallTrigger = plan.parts.some((part) => /\bwall\b/.test(words(part)))
    || plan.joints.some((joint) => joint.kind === "hang")
    || plan.features.some((feature) => /wall[-\s]?mount|wall[-\s]?hung|\bhang\b|french cleat/i.test(feature.phrase));
  if (wallTrigger) {
    const gear = plan.parts.filter((part) => wallMade.test(`${part.name} ${part.role}`));
    const joinedGear = gear.some((part) => plan.joints.some((joint) => joint.a === part.id || joint.b === part.id));
    const bought = compiled.buy.bom.some((line) => wallMade.test(`${line.name} ${line.notes ?? ""}`));
    if (!joinedGear || !bought) gaps.push("this build hangs on the wall and needs wall hardware joined to the build and listed in the Buy");
  }
  const gapOn = (a: Pose, b: Pose, axis: "x" | "y" | "z") => {
    if (a.bounds.max[axis] < b.bounds.min[axis]) return b.bounds.min[axis] - a.bounds.max[axis];
    if (b.bounds.max[axis] < a.bounds.min[axis]) return a.bounds.min[axis] - b.bounds.max[axis];
    return 0;
  };
  for (const joint of plan.joints) {
    const a = byId.get(joint.a);
    const b = byId.get(joint.b);
    if (!a || !b) continue;
    const apart = (["x", "y", "z"] as const).some((axis) => gapOn(a, b, axis) > 0.25);
    if (apart) gaps.push(`${a.name} and ${b.name} are joined but they do not touch`);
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
      gaps.push(`${pose.name} sits outside the parts that support it`);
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
    const claimed = feature.phrase.match(/entrance|cut-?out|hole|notch|dado|taper/i)?.[0]?.toLowerCase().replace("-", "");
    if (!claimed) continue;
    const ops = plan.parts.flatMap((part) => part.ops ?? []);
    const taper = plan.relations.some((relation) => relation.kind === "taper") || ops.some((op) => op.kind === "taper");
    const cut = ops.some((op) => op.kind === "cutout" || op.kind === "hole");
    const ok = claimed === "taper" ? taper : claimed === "notch" || claimed === "dado" ? ops.some((op) => op.kind === claimed) : cut;
    if (!ok) gaps.push(`the plan claims ${feature.phrase} and no part has that cut`);
  }
  const dressed: Record<string, number> = {
    "1x2": 1.5, "1x3": 2.5, "1x4": 3.5, "1x6": 5.5, "1x8": 7.25, "1x10": 9.25, "1x12": 11.25,
    "2x2": 1.5, "2x4": 3.5, "2x6": 5.5, "2x8": 7.25, "2x10": 9.25, "2x12": 11.25, "4x4": 3.5,
  };
  for (const part of plan.parts) {
    if (part.stock.kind !== "board") continue;
    const nominal = (part.stock.nominal ?? "").toLowerCase().replace(/\s+/g, "").replace("×", "x");
    const limit = dressed[nominal];
    if (!limit || part.stock.actual.face <= limit + 0.15) continue;
    gaps.push(`${part.name} is wider than one ${part.stock.nominal}; it needs an edge-glued panel or sheet goods`);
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
  const shown = compiled.buy.feasibility?.summary?.match(/~\$([\d,.]+)/);
  if (shown) {
    const sum = compiled.buy.bom.reduce((total, line) => total + (line.estimatedCost ?? 0), 0);
    if (Math.abs(Number(shown[1].replace(/,/g, "")) - sum) > 0.51) gaps.push("the summary price is not the Buy total");
  }
  return gaps;
}
