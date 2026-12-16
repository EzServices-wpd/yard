import { boardPlanSchema, type BoardPlan, type Placement, PlanFix, RelationMatch, type Pose, type SolveResult, type Vec3 } from "./schema";

type Axis = "x" | "y" | "z";
type Size = { width: number; height: number; depth: number };

type Turn = { axis: Axis; degrees: number };

type Work = {
  id: string;
  name: string;
  along: Axis;
  size: Size;
  position: Vec3;
  bound: Record<Axis, boolean>;
  boundWhy: Record<Axis, string>;
  placedBy: Partial<Record<Axis, Placement>>;
  rotation: Turn;
  rotations: Turn[];
  miters: { end: "start" | "end"; degrees: number }[];
  taper?: { from: number; to: number };
};

const AXES: Axis[] = ["x", "y", "z"];

export function localSize(stock: BoardPlan["parts"][number]["stock"], along: Axis, orient?: "flat" | "on-edge" | "upright"): Size {
  const { thick, face } = stock.actual;
  const length = stock.length;
  const pose = orient ?? (along === "y" ? "upright" : "flat");
  if (pose === "on-edge") {
    if (along === "z") return { width: thick, height: face, depth: length };
    if (along === "y") return { width: thick, height: length, depth: face };
    return { width: length, height: face, depth: thick };
  }
  if (pose === "upright") {
    if (along === "x") return { width: length, height: face, depth: thick };
    if (along === "z") return { width: thick, height: face, depth: length };
    return { width: thick, height: length, depth: face };
  }
  if (along === "z") return { width: face, height: thick, depth: length };
  // A vertical part laid flat faces front (a frame stile, a wall-hung back): its length still runs up, face across x, thickness front to back.
  if (along === "y") return { width: face, height: length, depth: thick };
  return { width: length, height: thick, depth: face };
}

function rotate(point: Vec3, anchor: Vec3, axis: Axis, degrees: number): Vec3 {
  const rad = (degrees * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const x = point.x - anchor.x;
  const y = point.y - anchor.y;
  const z = point.z - anchor.z;
  if (axis === "z") return { x: anchor.x + x * c - y * s, y: anchor.y + x * s + y * c, z: point.z };
  if (axis === "y") return { x: anchor.x + x * c + z * s, y: point.y, z: anchor.z - x * s + z * c };
  return { x: point.x, y: anchor.y + y * c - z * s, z: anchor.z + y * s + z * c };
}

function anchorOf(size: Size, along: Axis): Vec3 {
  if (along === "y") return { x: size.width / 2, y: 0, z: size.depth / 2 };
  if (along === "z") return { x: size.width / 2, y: size.height / 2, z: 0 };
  return { x: 0, y: size.height / 2, z: size.depth / 2 };
}

/** The corner that stays on the floor when a standing piece tilts. */
function footPivot(size: Size, along: Axis, rotation: { axis: Axis; degrees: number }): Vec3 {
  if (along !== "y" || Math.abs(rotation.degrees) < 0.05 || rotation.axis === "y") return anchorOf(size, along);
  const positive = rotation.degrees > 0;
  if (rotation.axis === "z") return { x: positive ? 0 : size.width, y: 0, z: size.depth / 2 };
  if (rotation.axis === "x") return { x: size.width / 2, y: 0, z: positive ? size.depth : 0 };
  return anchorOf(size, along);
}

function farOf(size: Size, along: Axis): Vec3 {
  if (along === "y") return { x: size.width / 2, y: size.height, z: size.depth / 2 };
  if (along === "z") return { x: size.width / 2, y: size.height / 2, z: size.depth };
  return { x: size.width, y: size.height / 2, z: size.depth / 2 };
}

function worldCorners(work: Work): Vec3[] {
  const pivot = footPivot(work.size, work.along, work.rotations[0] ?? work.rotation);
  const origin = { x: work.position.x + pivot.x, y: work.position.y + pivot.y, z: work.position.z + pivot.z };
  const corners: Vec3[] = [];
  for (const x of [0, work.size.width]) {
    for (const y of [0, work.size.height]) {
      for (const z of [0, work.size.depth]) {
        let point = { x: work.position.x + x, y: work.position.y + y, z: work.position.z + z };
        for (const turn of work.rotations) point = rotate(point, origin, turn.axis, turn.degrees);
        corners.push(point);
      }
    }
  }
  return corners;
}

/** The gap between two boxes, read across every face and edge direction (0 when they touch or overlap). */
function boxGap(a: Vec3[], b: Vec3[]): number {
  const edges = (points: Vec3[]) => [1, 2, 4].map((index) => ({ x: points[index].x - points[0].x, y: points[index].y - points[0].y, z: points[index].z - points[0].z }));
  let gap = 0;
  for (const axis of [...edges(a), ...edges(b)]) {
    const scale = Math.hypot(axis.x, axis.y, axis.z);
    if (scale < 1e-9) continue;
    const project = (points: Vec3[]) => points.map((point) => (point.x * axis.x + point.y * axis.y + point.z * axis.z) / scale);
    const as = project(a);
    const bs = project(b);
    const overlap = Math.min(Math.max(...as), Math.max(...bs)) - Math.max(Math.min(...as), Math.min(...bs));
    if (overlap < 0) gap = Math.max(gap, -overlap);
  }
  return gap;
}

/**
 * How far a tilted part set on top of a host by its lowest corner comes down before its sloped underside meets the
 * host: a roof pitched over a wall touches the wall's top edge, not the point of its own bounding box. 0 if it never meets it.
 */
function tiltedDrop(work: Work, host: Work): number {
  const hostCorners = worldCorners(host);
  const corners = worldCorners(work);
  const lower = (dy: number) => corners.map((point) => ({ x: point.x, y: point.y - dy, z: point.z }));
  const span = world(work).max.y - world(work).min.y;
  if (boxGap(lower(span), hostCorners) > 0.01) return 0;
  let lo = 0;
  let hi = span;
  for (let step = 0; step < 30; step++) {
    const midDy = (lo + hi) / 2;
    if (boxGap(lower(midDy), hostCorners) > 0.01) lo = midDy;
    else hi = midDy;
  }
  return Math.round(hi * 1000) / 1000;
}

function limits(work: Work): Record<Axis, { min: number; max: number }> {
  const pts = worldCorners(work);
  const span = (axis: Axis) => {
    const values = pts.map((point) => point[axis]);
    return { min: Math.min(...values), max: Math.max(...values) };
  };
  return { x: span("x"), y: span("y"), z: span("z") };
}

function world(work: Work): { min: Vec3; max: Vec3 } {
  const span = limits(work);
  return {
    min: { x: span.x.min, y: span.y.min, z: span.z.min },
    max: { x: span.x.max, y: span.y.max, z: span.z.max },
  };
}

const TOLERANCE = 0.1;
/** A part between two others is cut to its opening. A derived length under half or over double the stated one is a wrong layout. */
const DERIVE_MIN_SHARE = 0.5;
const DERIVE_MAX_SHARE = 2;

/**
 * The stretch of a box along axis where it crosses the plane sliceAxis = level. A tilted leg is narrower or wider at
 * one height than its bounding box says. Null when the plane misses the box.
 */
function sliceSpan(work: Work, axis: Axis, sliceAxis: Axis, level: number): { min: number; max: number } | null {
  const corners = worldCorners(work);
  const values: number[] = [];
  for (let i = 0; i < 8; i++) {
    for (const bit of [1, 2, 4]) {
      const j = i ^ bit;
      if (j < i) continue;
      const p = corners[i];
      const q = corners[j];
      const dp = p[sliceAxis] - level;
      const dq = q[sliceAxis] - level;
      if (Math.abs(dp) < 1e-9) values.push(p[axis]);
      if (Math.abs(dq) < 1e-9) values.push(q[axis]);
      if (dp * dq < 0) values.push(p[axis] + ((level - p[sliceAxis]) / (q[sliceAxis] - p[sliceAxis])) * (q[axis] - p[axis]));
    }
  }
  return values.length ? { min: Math.min(...values), max: Math.max(...values) } : null;
}

/**
 * The gap between two hosts along axis over the height the spanning part occupies (its extent on sliceAxis).
 * It is the clear gap at the tightest height, so a part cut to it touches both hosts and passes through neither.
 */
function openingOver(a: Work, b: Work, axis: Axis, sliceAxis: Axis, lo: number, hi: number): { opening: number; leftEdge: number } {
  const boxA = world(a);
  const boxB = world(b);
  const leftHost = boxA.min[axis] + boxA.max[axis] <= boxB.min[axis] + boxB.max[axis] ? a : b;
  const rightHost = leftHost === a ? b : a;
  let leftEdge = -Infinity;
  let rightEdge = Infinity;
  for (const level of [lo, hi]) {
    const clamp = (work: Work) => {
      const box = world(work);
      return Math.min(Math.max(level, box.min[sliceAxis] + 1e-6), box.max[sliceAxis] - 1e-6);
    };
    const left = sliceSpan(leftHost, axis, sliceAxis, clamp(leftHost));
    const right = sliceSpan(rightHost, axis, sliceAxis, clamp(rightHost));
    if (left) leftEdge = Math.max(leftEdge, left.max);
    if (right) rightEdge = Math.min(rightEdge, right.min);
  }
  if (!Number.isFinite(leftEdge) || !Number.isFinite(rightEdge)) {
    const left = world(leftHost);
    const right = world(rightHost);
    return { opening: right.min[axis] - left.max[axis], leftEdge: left.max[axis] };
  }
  return { opening: rightEdge - leftEdge, leftEdge };
}

const fmt = (inches: number | undefined) => (Math.round((inches ?? 0) * 100) / 100).toFixed(2);

/** The relation behind one axis, in the words a plan uses. */
export function describePlacement(placement: Placement): string {
  switch (placement.kind) {
    case "offset": return `its offset from ${placement.host} (${fmt(placement.inches)} in)`;
    case "offset-of": return `the offset of ${placement.host} from it (${fmt(placement.inches)} in)`;
    case "on-top-of": return `its on-top-of ${placement.host}`;
    case "under": return `${placement.host}'s on-top-of it`;
    case "centered": return `its centered on ${placement.host}`;
    case "centered-of": return `${placement.host}'s centered on it`;
    case "between": return `its between ${placement.host}`;
    case "spaced": return `the spaced row of ${placement.host}`;
    case "inherit": return `nothing (it copies ${placement.host}'s)`;
    case "origin": return "nothing (it sits at the origin)";
    default:
      return placement.kind.endsWith("-of")
        ? `${placement.host}'s ${placement.kind.slice(0, -3)} its ${placement.face} face`
        : `its ${placement.kind} ${placement.host}'s ${placement.face} face`;
  }
}

/** Contacts say more about a build than a bare number, so a clash keeps the contact and drops the number. */
const PLACEMENT_RANK: Record<string, number> = { between: 5, "on-top-of": 4, under: 4, "flush-with": 3, "attached-to-face": 3, "flush-with-of": 3, "attached-to-face-of": 3, centered: 2, "centered-of": 2, offset: 1, "offset-of": 1, spaced: 1, inherit: 0, origin: 0 };

function clashAdvice(work: Work, axis: Axis, next?: Placement, prev?: Placement): string {
  if (!next || !prev) return "";
  const rank = (placement: Placement) => PLACEMENT_RANK[placement.kind] ?? 1;
  if (prev.kind === "loop") return `. ${work.name}'s ${axis} is in a loop of relations (it is placed from a part that is placed from it), so it was placed first; drop ${describePlacement(next)}`;
  if (prev.kind === "inherit" || prev.kind === "origin") return `. ${work.name}'s ${axis} was copied from ${prev.host ?? "the origin"} before ${describePlacement(next)} ran; give ${work.name} one relation on ${axis} and place it from a part that is already placed`;
  const drop = rank(next) < rank(prev) ? next : rank(prev) < rank(next) ? prev : next;
  const keep = drop === next ? prev : next;
  return `. Two relations set ${work.name}'s ${axis}: ${describePlacement(next)} and ${describePlacement(prev)}. Drop or change ${describePlacement(drop)}; ${describePlacement(keep)} already sets ${axis}. Never put two relations on one axis`;
}

/** The relation in the plan that set one axis of a part, so a fix can find it. */
function matchOf(id: string, axis: Axis, placement: Placement): RelationMatch | undefined {
  const host = placement.hostId;
  if (!host || id.includes("~") || host.includes("~")) return placement.kind === "between" && !id.includes("~") ? { kind: "between", part: id, axis } : undefined;
  switch (placement.kind) {
    case "offset": return { kind: "offset", part: id, host, axis };
    case "offset-of": return { kind: "offset", part: host, host: id, axis };
    case "centered": return { kind: "centered", part: id, host, axis };
    case "centered-of": return { kind: "centered", part: host, host: id, axis };
    case "on-top-of": return { kind: "on-top-of", part: id, host };
    case "under": return { kind: "on-top-of", part: host, host: id };
    case "flush-with": case "attached-to-face": return { kind: placement.kind, part: id, host, face: placement.face };
    case "flush-with-of": case "attached-to-face-of": return { kind: placement.kind.slice(0, -3) as RelationMatch["kind"], part: host, host: id, face: placement.face };
    default: return undefined;
  }
}

/** The relation a clash message says to drop, as a fix the code can make. Keyed by the clash message. */
const clashFixes = new Map<string, PlanFix>();

function clashFix(work: Work, axis: Axis, next?: Placement, prev?: Placement): PlanFix | undefined {
  if (next && prev?.kind === "loop") {
    const match = matchOf(work.id, axis, next);
    return match ? { kind: "drop", match } : undefined;
  }
  if (!next || !prev || prev.kind === "inherit" || prev.kind === "origin") return undefined;
  const rank = (placement: Placement) => PLACEMENT_RANK[placement.kind] ?? 1;
  const drop = rank(next) < rank(prev) ? next : rank(prev) < rank(next) ? prev : next;
  const match = matchOf(work.id, axis, drop);
  return match ? { kind: "drop", match } : undefined;
}

function bind(work: Work, axis: Axis, value: number, why: string, clashes: string[], placement?: Placement): string | null {
  if (work.bound[axis] && Math.abs(work.position[axis] - value) > TOLERANCE) {
    const message = `unsatisfiable: ${work.name} ${why} wants ${axis} at ${value.toFixed(2)} and ${work.boundWhy[axis]} wants ${axis} at ${work.position[axis].toFixed(2)}${clashAdvice(work, axis, placement, work.placedBy[axis])}`;
    const fix = clashFix(work, axis, placement, work.placedBy[axis]);
    if (fix) clashFixes.set(message, fix);
    clashes.push(message);
    return null;
  }
  work.position[axis] = value;
  work.bound[axis] = true;
  work.boundWhy[axis] = why;
  if (placement) work.placedBy[axis] = placement;
  return null;
}

function readyAxis(work: Work | undefined, axis: Axis): boolean {
  return !!work && work.bound[axis];
}

const POSITION = new Set(["between", "on-top-of", "flush-with", "attached-to-face", "centered", "offset", "spaced"]);

function workFrom(part: BoardPlan["parts"][number], id = part.id, name = part.name): Work {
  return {
    id,
    name,
    along: part.along,
    size: localSize(part.stock, part.along, part.orient),
    position: { x: 0, y: 0, z: 0 },
    bound: { x: false, y: false, z: false },
    boundWhy: { x: "", y: "", z: "" },
    placedBy: {},
    rotation: { axis: "z", degrees: 0 },
    rotations: [],
    miters: [],
  };
}

function poseFrom(work: Work): Pose {
  if (work.rotations.length) {
    const low = Math.min(...worldCorners(work).map((corner) => corner.y));
    const dip = work.position.y - low;
    if (dip > 0.001) work.position.y += dip;
  }
  const corners = worldCorners(work);
  const pivot = footPivot(work.size, work.along, work.rotations[0] ?? work.rotation);
  const anchorWorld = { x: work.position.x + pivot.x, y: work.position.y + pivot.y, z: work.position.z + pivot.z };
  const far = farOf(work.size, work.along);
  let top = { x: work.position.x + far.x, y: work.position.y + far.y, z: work.position.z + far.z };
  for (const turn of work.rotations) top = rotate(top, anchorWorld, turn.axis, turn.degrees);
  return {
    id: work.id,
    name: work.name,
    position: work.position,
    size: work.size,
    rotation: work.rotations[0] ?? { axis: "z", degrees: 0 },
    rotations: work.rotations,
    bounds: world(work),
    corners,
    foot: anchorWorld,
    top,
    miters: work.miters,
    taper: work.taper,
    placedBy: { ...work.placedBy },
  };
}

function axisSpan(part: BoardPlan["parts"][number], axis: Axis): number {
  const size = localSize(part.stock, part.along, part.orient);
  return axis === "x" ? size.width : axis === "y" ? size.height : size.depth;
}

/** center is the distance between centers. The solver's opening is the clear gap, so convert before placing. */
function applyMeasure(plan: BoardPlan): BoardPlan {
  const parts = plan.parts.map((part) => ({ ...part, stock: { ...part.stock, actual: { ...part.stock.actual } } }));
  for (const rel of plan.relations) {
    if (rel.kind !== "between" || rel.measure !== "center") continue;
    const part = parts.find((item) => item.id === rel.part);
    const a = parts.find((item) => item.id === rel.a);
    const b = parts.find((item) => item.id === rel.b);
    if (!part || !a || !b) continue;
    const clear = part.stock.length - (axisSpan(a, rel.axis) + axisSpan(b, rel.axis)) / 2;
    part.stock = { ...part.stock, length: Math.round(Math.max(0.1, clear) * 1000) / 1000 };
  }
  return { ...plan, parts };
}

/** Which axis the stock length runs along when the part is not tilted, found by growing the length. */
function lengthAxis(stock: BoardPlan["parts"][number]["stock"], along: Axis, orient?: "flat" | "on-edge" | "upright"): Axis {
  const a = localSize(stock, along, orient);
  const b = localSize({ ...stock, length: stock.length + 1 }, along, orient);
  return b.width !== a.width ? "x" : b.height !== a.height ? "y" : "z";
}

/**
 * The length of a part between two others. It is the opening, whatever the plan stated: a person cuts the stretcher to
 * fit. The stated length is a hint, and a part that is fixed stock keeps it. A derived length under half or over
 * double the hint, or no opening at all, is a wrong layout and fails with both numbers.
 */
export function deriveBetween(input: { extent: number; opening: number; centerExtent: number; explicit: boolean; fixed: boolean }): { fit: "exact" | "derived" | "fail"; length: number; why?: string; note?: string } {
  const { extent, opening, centerExtent, explicit, fixed } = input;
  if (Math.abs(opening - extent) <= TOLERANCE + 1e-6) return { fit: "exact", length: extent };
  if (fixed) return { fit: "fail", length: extent, why: "its length is fixed" };
  if (opening < 0.1) return { fit: "fail", length: extent, why: "there is no opening" };
  const hints = explicit || centerExtent <= 0 ? [extent] : [extent, centerExtent];
  if (!hints.some((hint) => opening >= hint * DERIVE_MIN_SHARE && opening <= hint * DERIVE_MAX_SHARE)) {
    return { fit: "fail", length: extent, why: opening < Math.min(...hints) ? "a part cut to that opening would be under half the stated length" : "a part cut to that opening would be over double the stated length" };
  }
  return { fit: "derived", length: opening, note: `cut to the ${opening.toFixed(2)} in opening, not the stated ${extent.toFixed(2)} in` };
}

/** Only hardware, or a bought part the plan explains, keeps its stated length. Boards, sheet and dowel are cut to fit. */
export function isFixedStock(part: BoardPlan["parts"][number]): boolean {
  return part.stock.kind === "hardware" || (part.fixed === true && !!part.fixedWhy?.trim());
}

/**
 * A fixed part between two hosts that the plan placed with an offset: move that host so the opening is the part's
 * length. Any other offset from the same host with the same stated distance moves with it, so a box stays square.
 * Tilted hosts are left alone; the solver then reports the two numbers.
 */
function fitFixedSpans(plan: BoardPlan, notes: string[]): BoardPlan {
  const relations = plan.relations.map((relation) => ({ ...relation }));
  const tilted = new Set(relations.filter((relation) => relation.kind === "angled").map((relation) => relation.part));
  for (const between of relations) {
    if (between.kind !== "between") continue;
    const spec = plan.parts.find((part) => part.id === between.part);
    const a = plan.parts.find((part) => part.id === between.a);
    const b = plan.parts.find((part) => part.id === between.b);
    if (!spec || !a || !b || tilted.has(a.id) || tilted.has(b.id) || tilted.has(spec.id)) continue;
    if (!isFixedStock(spec)) continue;
    // A part whose length does not run across this opening is not spanning it; there is nothing to fit.
    if (lengthAxis(spec.stock, spec.along, spec.orient) !== between.axis) continue;
    const length = axisSpan(spec, between.axis);
    const move = relations.find((relation) => relation.kind === "offset" && relation.axis === between.axis && ((relation.part === a.id && relation.host === b.id) || (relation.part === b.id && relation.host === a.id)));
    if (!move || move.kind !== "offset") continue;
    const mover = move.part === a.id ? a : b;
    const anchor = move.part === a.id ? b : a;
    const sign = move.inches >= 0 ? 1 : -1;
    const next = sign * (length + axisSpan(sign > 0 ? anchor : mover, between.axis));
    if (Math.abs(next - move.inches) < 0.05) continue;
    const was = move.inches;
    for (const relation of relations) {
      if (relation.kind === "offset" && relation.axis === between.axis && relation.host === move.host && Math.abs(relation.inches - was) < 1e-6) relation.inches = next;
    }
    notes.push(`${mover.name} moved from ${Math.abs(was).toFixed(2)} to ${Math.abs(next).toFixed(2)} in from ${anchor.name} so the fixed ${spec.name} (${length.toFixed(2)} in) fits between them`);
  }
  return { ...plan, relations };
}

/**
 * Why a between part has no room: the hosts are closer than their own width. Name the offset that put them there and
 * give the value that leaves room for the part.
 */
function closerThanWidth(plan: BoardPlan, partName: string, stated: number, a: Work, b: Work, spanA: number, spanB: number, axis: Axis, opening: number): string {
  const move = plan.relations.find((relation) => relation.kind === "offset" && relation.axis === axis
    && ((relation.part === a.id && relation.host === b.id) || (relation.part === b.id && relation.host === a.id)));
  const need = (inches: number, anchorSpan: number) => (Math.sign(inches) || 1) * (stated + anchorSpan);
  if (move && move.kind === "offset") {
    const mover = move.part === a.id ? a : b;
    const anchor = move.part === a.id ? b : a;
    const anchorSpan = move.inches >= 0 ? (anchor === a ? spanA : spanB) : (mover === a ? spanA : spanB);
    return `the hosts overlap: ${mover.name} is offset ${move.inches.toFixed(2)} in along ${axis} from ${anchor.name}, but they are ${spanA.toFixed(2)} and ${spanB.toFixed(2)} in wide. Set that offset to ${need(move.inches, anchorSpan).toFixed(2)} in so there is room for the ${stated.toFixed(2)} in ${partName}`;
  }
  return `the hosts are closer than their width (${opening.toFixed(2)} in clear). Place ${a.name} and ${b.name} at least ${(stated + Math.max(spanA, spanB)).toFixed(2)} in apart along ${axis} so there is room for the ${stated.toFixed(2)} in ${partName}`;
}

function shiftCopies(plan: BoardPlan, poses: Pose[]): { plan: BoardPlan; poses: Pose[] } {
  const parts = [...plan.parts];
  const joints = [...plan.joints];
  const next = [...poses];
  for (const rel of plan.relations) {
    if (rel.kind !== "spaced") continue;
    const srcPose = next.find((pose) => pose.id === rel.part);
    const srcPart = parts.find((part) => part.id === rel.part);
    if (!srcPose || !srcPart) continue;
    const extent = rel.axis === "x" ? srcPose.size.width : rel.axis === "y" ? srcPose.size.height : srcPose.size.depth;
    const origin = rel.start ?? srcPose.position[rel.axis];
    const step = rel.end != null
      ? (rel.count <= 1 ? 0 : (rel.measure === "center" ? (rel.end - origin) : (rel.end - origin - extent)) / Math.max(1, rel.count - 1))
      : rel.measure === "center" ? (rel.gap ?? extent) : extent + (rel.gap ?? 0);
    if (rel.start != null && Math.abs(srcPose.position[rel.axis] - origin) > 0.001) {
      const moved = workFrom(srcPart, srcPart.id, srcPart.name);
      moved.position = { ...srcPose.position, [rel.axis]: origin };
      moved.bound = { x: true, y: true, z: true };
      moved.rotations = srcPose.rotations.map((turn) => ({ ...turn }));
      moved.rotation = moved.rotations[0] ?? { axis: "z", degrees: 0 };
      moved.miters = srcPose.miters.map((miter) => ({ ...miter }));
      moved.taper = srcPose.taper ? { ...srcPose.taper } : undefined;
      const at = next.findIndex((pose) => pose.id === srcPose.id);
      if (at >= 0) next[at] = poseFrom(moved);
    }
    const placed = next.find((pose) => pose.id === srcPart.id) ?? srcPose;
    for (let i = 1; i < rel.count; i++) {
      const id = `${srcPart.id}~${i + 1}`;
      if (parts.some((part) => part.id === id)) continue;
      const position = { ...placed.position, [rel.axis]: origin + i * step };
      parts.push({ ...srcPart, id, name: `${srcPart.name} ${i + 1}` });
      // A copy is fastened the same way as the part it copies, so it gets every joint written for the source.
      for (const joint of plan.joints) {
        if (joint.a === srcPart.id) joints.push({ ...joint, a: id });
        else if (joint.b === srcPart.id) joints.push({ ...joint, b: id });
      }
      const work = workFrom(srcPart, id, `${srcPart.name} ${i + 1}`);
      work.position = position;
      work.bound = { x: true, y: true, z: true };
      work.rotations = srcPose.rotations.map((turn) => ({ ...turn }));
      work.rotation = work.rotations[0] ?? { axis: "z", degrees: 0 };
      work.miters = srcPose.miters.map((miter) => ({ ...miter }));
      work.taper = srcPose.taper ? { ...srcPose.taper } : undefined;
      work.placedBy = { ...(srcPose.placedBy ?? {}), [rel.axis]: { kind: "spaced", host: srcPart.name, hostId: srcPart.id } };
      next.push(poseFrom(work));
    }
  }
  return { plan: { ...plan, parts, joints }, poses: next };
}

const thinAxisOf = (size: Size): Axis => (size.width <= size.height && size.width <= size.depth ? "x" : size.height <= size.depth ? "y" : "z");
const longAxisOf = (size: Size): Axis => (size.width >= size.height && size.width >= size.depth ? "x" : size.height >= size.depth ? "y" : "z");

/**
 * A mitered frame lies in one plane. Its members are the mitered parts joined to other mitered parts; the plane is the
 * one their long axes span (or, when they all run one way, the thin side most of them share). Every member is turned,
 * if it must be, so its thin side is the plane's normal, whatever relations the model wrote.
 */
function alignFrames(plan: BoardPlan, notes: string[]): BoardPlan {
  const mitered = new Set(plan.relations.filter((relation) => relation.kind === "mitered").map((relation) => relation.part));
  const tilted = new Set(plan.relations.filter((relation) => relation.kind === "angled" && Math.abs(relation.degrees) > 0.1).map((relation) => relation.part));
  const byId = new Map(plan.parts.map((part) => [part.id, part]));
  const links = new Map<string, Set<string>>();
  for (const joint of plan.joints) {
    if (!mitered.has(joint.a) || !mitered.has(joint.b) || joint.a === joint.b) continue;
    links.set(joint.a, new Set([...(links.get(joint.a) ?? []), joint.b]));
    links.set(joint.b, new Set([...(links.get(joint.b) ?? []), joint.a]));
  }
  // A mitered rail set between two mitered stiles is joined to them even when no joint says so.
  for (const relation of plan.relations) {
    if (relation.kind !== "between" || !mitered.has(relation.part)) continue;
    for (const other of [relation.a, relation.b]) {
      if (!mitered.has(other)) continue;
      links.set(relation.part, new Set([...(links.get(relation.part) ?? []), other]));
      links.set(other, new Set([...(links.get(other) ?? []), relation.part]));
    }
  }
  if (!links.size) return plan;
  const turned = new Map<string, "flat" | "on-edge" | "upright">();
  const seen = new Set<string>();
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const group: string[] = [];
    const queue = [start];
    while (queue.length) {
      const id = queue.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      group.push(id);
      for (const next of links.get(id) ?? []) queue.push(next);
    }
    const members = group.map((id) => byId.get(id)).filter((part): part is BoardPlan["parts"][number] => !!part && part.stock.kind !== "hardware" && !tilted.has(part.id));
    if (members.length < 2) continue;
    const sizes = members.map((part) => localSize(part.stock, part.along, part.orient));
    const longs = new Set(sizes.map(longAxisOf));
    let normal: Axis;
    if (longs.size === 2) normal = AXES.find((axis) => !longs.has(axis))!;
    else {
      const count = new Map<Axis, number>();
      for (const size of sizes) count.set(thinAxisOf(size), (count.get(thinAxisOf(size)) ?? 0) + 1);
      normal = [...count.entries()].sort((p, q) => q[1] - p[1])[0][0];
    }
    const anchor = members.find((part, index) => thinAxisOf(sizes[index]) === normal);
    // No member lies in that plane yet: mitered panels standing at a box's corners, not a flat frame.
    if (!anchor) continue;
    members.forEach((part, index) => {
      const size = sizes[index];
      if (thinAxisOf(size) === normal) return;
      for (const orient of ["flat", "on-edge", "upright"] as const) {
        const next = localSize(part.stock, part.along, orient);
        if (thinAxisOf(next) === normal && longAxisOf(next) === longAxisOf(size)) {
          turned.set(part.id, orient);
          notes.push(`${part.name}: turned to lie in the frame's plane${anchor ? ` with ${anchor.name}` : ""}`);
          return;
        }
      }
    });
  }
  if (!turned.size) return plan;
  return { ...plan, parts: plan.parts.map((part) => (turned.has(part.id) ? { ...part, orient: turned.get(part.id)! } : part)) };
}

/** Dressed thickness of nominal lumber named as two whole numbers (1x16 is 0.75, 2x6 is 1.5, 4x4 is 3.5), or null. */
export function dressedThickness(nominal: string | undefined): number | null {
  const key = (nominal ?? "").toLowerCase().replace(/\s+/g, "").replace(/×/g, "x");
  const pair = key.match(/^(\d+)x(\d+)$/);
  if (!pair) return null;
  const n = Math.min(Number(pair[1]), Number(pair[2]));
  const table: Record<number, number> = { 1: 0.75, 2: 1.5, 3: 2.5, 4: 3.5, 6: 5.5, 8: 7.25 };
  return table[n] ?? null;
}

/** A board's stated thickness follows its nominal size (a 2x is 1.5 in); a glued lamination of several is kept. */
function fitThickness(plan: BoardPlan, notes: string[]): BoardPlan {
  let changed = false;
  const parts = plan.parts.map((part) => {
    if (part.stock.kind !== "board") return part;
    const dressed = dressedThickness(part.stock.nominal);
    const stated = part.stock.actual.thick;
    if (dressed == null || Math.abs(stated - dressed) <= 0.06) return part;
    const layers = Math.round(stated / dressed);
    const glued = plan.joints.some((joint) => joint.kind === "glue" && (joint.a === part.id || joint.b === part.id));
    if (glued && layers >= 2 && Math.abs(stated / dressed - layers) < 0.08) return part;
    changed = true;
    notes.push(`${part.name}: ${part.stock.nominal} is ${dressed} in thick, not the stated ${stated} in; drawn at ${dressed} in`);
    return { ...part, stock: { ...part.stock, actual: { ...part.stock.actual, thick: dressed } } };
  });
  return changed ? { ...plan, parts } : plan;
}

/** Place every part from its relations. A contradiction is an exact error, not a nudge. */
/** A French cleat is a board ripped with a 45° bevel along its length, not a board tilted 45°: the tilt is dropped. */
function ripCleats(plan: BoardPlan, notes: string[]): BoardPlan {
  const ripped = new Set<string>();
  const relations = plan.relations.filter((relation) => {
    if (relation.kind !== "angled") return true;
    const part = plan.parts.find((item) => item.id === relation.part);
    if (!part || part.stock.kind === "hardware" || !/cleat/i.test(`${part.name} ${part.role}`)) return true;
    const turn = Math.abs(relation.degrees) % 180;
    const bevel = (turn >= 30 && turn <= 60) || (turn >= 120 && turn <= 150);
    // About its length it was drawn as a bevel; about any other axis it is a cleat set crooked. Either way the half lies flat against the wall.
    if (!bevel) return true;
    ripped.add(part.id);
    return false;
  });
  if (!ripped.size) return plan;
  for (const part of plan.parts) if (ripped.has(part.id)) notes.push(`${part.name}: ripped at 45° along its length, not tilted; the two halves hang parallel`);
  return { ...plan, relations };
}

/** Wall-hung builds keep their height; everything else stands with its lowest point on the floor. */
export function isWallHung(plan: BoardPlan): boolean {
  return plan.joints.some((joint) => joint.kind === "hang")
    || plan.parts.some((part) => /cleat|keyhole|wall[-\s]?(?:mount|plane|hung)/i.test(`${part.name} ${part.role}`))
    || plan.features.some((feature) => /wall[-\s]?(?:mount|hung)|on the wall|french cleat|keyhole/i.test(feature.phrase));
}

function liftPose(pose: Pose, dy: number): Pose {
  const up = (point: Vec3): Vec3 => ({ x: point.x, y: point.y + dy, z: point.z });
  return { ...pose, position: up(pose.position), bounds: { min: up(pose.bounds.min), max: up(pose.bounds.max) }, corners: pose.corners.map(up), foot: up(pose.foot), top: up(pose.top) };
}

export function solveBoard(input: BoardPlan): SolveResult {
  clashFixes.clear();
  const parsed = boardPlanSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((issue) => `unsatisfiable: ${issue.path.join(".")} ${issue.message}`) };
  const notes: string[] = [];
  const plan = fitFixedSpans(alignFrames(ripCleats(fitThickness(applyMeasure(parsed.data), notes), notes), notes), notes);
  const clashes: string[] = [];
  const resized = new Map<string, number>();
  const byId = new Map(plan.parts.map((part) => [part.id, part]));
  const works = new Map<string, Work>();
  for (const part of plan.parts) {
    works.set(part.id, {
      id: part.id,
      name: part.name,
      along: part.along,
      size: localSize(part.stock, part.along, part.orient),
      position: { x: 0, y: 0, z: 0 },
      bound: { x: false, y: false, z: false },
      boundWhy: { x: "", y: "", z: "" },
      placedBy: {},
      rotation: { axis: "z", degrees: 0 },
      rotations: [],
      miters: [],
    });
  }
  const errors: string[] = [];
  const need = (id: string) => {
    const part = byId.get(id);
    if (!part) errors.push(`unsatisfiable: a relation names ${id} and that part is not in the plan`);
    return part;
  };
  for (const relation of plan.relations) {
    if (!need(relation.part)) continue;
    if ("host" in relation && !need(relation.host)) continue;
    if ("a" in relation && (!need(relation.a) || !need(relation.b))) continue;
    const work = works.get(relation.part);
    if (!work) continue;
    if (relation.kind === "angled") {
      const same = work.rotations.find((turn) => turn.axis === relation.axis);
      if (same && Math.abs(same.degrees - relation.degrees) > TOLERANCE) {
        errors.push(`unsatisfiable: ${work.name} is already tilted ${same.degrees}° about ${same.axis}`);
      } else if (!same && work.rotations.length >= 2) {
        errors.push(`unsatisfiable: ${work.name} already has two tilts`);
      } else if (!same) {
        work.rotations.push({ axis: relation.axis, degrees: relation.degrees });
        work.rotation = work.rotations[0];
      }
    } else if (relation.kind === "mitered") work.miters.push({ end: relation.end, degrees: relation.degrees });
    else if (relation.kind === "taper") {
      if (work.taper && (work.taper.from !== relation.from || work.taper.to !== relation.to)) errors.push(`unsatisfiable: ${work.name} already tapers from ${work.taper.from} to ${work.taper.to}`);
      else work.taper = { from: relation.from, to: relation.to };
    }
  }
  if (errors.length) return { ok: false, errors };

  // A part no relation places goes beside the parts it is joined to, once they are placed; the origin is only for a root.
  const neighboursOf = (id: string) => plan.joints.flatMap((joint) => (joint.a === id ? [joint.b] : joint.b === id ? [joint.a] : [])).filter((other) => other !== id && works.has(other) && byId.get(other)?.stock.kind !== "hardware");
  const hostsSomething = (id: string) => plan.relations.some((relation) => POSITION.has(relation.kind) && relation.part !== id && (("host" in relation && relation.host === id) || ("a" in relation && (relation.a === id || relation.b === id))));
  const floating = new Set<string>();
  const loose: string[] = [];
  let rooted = false;
  for (const work of works.values()) {
    const placed = plan.relations.some((relation) => relation.part === work.id && POSITION.has(relation.kind));
    if (placed) continue;
    const part = byId.get(work.id)!;
    const neighbours = neighboursOf(work.id);
    if (part.stock.kind !== "hardware" && !hostsSomething(work.id) && rooted) {
      if (neighbours.length) { floating.add(work.id); continue; }
      loose.push(work.name);
    }
    if (part.stock.kind !== "hardware") rooted = true;
    for (const axis of AXES) {
      if (work.bound[axis]) continue;
      work.position[axis] = 0;
      work.bound[axis] = true;
    }
  }
  if (loose.length) return { ok: false, errors: loose.map((name) => `unsatisfiable: ${name} is placed by no relation and joined to no part, so nothing says where it goes. Give ${name} a relation (on-top-of, attached-to-face or an offset) to the part it belongs on, and a joint`) };
  /** Places an axis of a part from a placed joined neighbour, or at the origin when no part is placed on that axis yet. */
  const placeFromNeighbour = (work: Work, axis: Axis, loop = false): boolean => {
    if (work.bound[axis]) return false;
    const near = neighboursOf(work.id).map((id) => works.get(id)!).find((other) => other.bound[axis]);
    if (near) {
      bind(work, axis, near.position[axis], loop ? "loop" : "inherit", clashes, loop ? { kind: "loop", host: near.name, hostId: near.id } : { kind: "inherit", host: near.name, hostId: near.id });
      return true;
    }
    if ([...works.values()].some((other) => other.bound[axis])) return false;
    work.position[axis] = 0;
    work.bound[axis] = true;
    work.boundWhy[axis] = loop ? "loop" : "origin";
    work.placedBy[axis] = { kind: loop ? "loop" : "origin" };
    return true;
  };
  const placeFloating = (): boolean => {
    let any = false;
    for (const id of floating) {
      const work = works.get(id)!;
      for (const axis of AXES) if (placeFromNeighbour(work, axis)) any = true;
      if (AXES.every((axis) => work.bound[axis])) floating.delete(id);
    }
    return any;
  };

  const seen = new Set<string>();
  const pending = plan.relations.filter((relation) => POSITION.has(relation.kind) && relation.kind !== "spaced").filter((relation) => {
    const key = JSON.stringify(relation);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const stacked = new Set(pending.filter((relation) => relation.kind === "on-top-of").map((relation) => [relation.part, relation.host].sort().join("|")));
  const done = new Set<number>();
  // A seat, lid or top that rests on several supports is centered over all of them, not over the one it names.
  const restsOn = new Map<string, Set<string>>();
  for (const relation of pending) if (relation.kind === "on-top-of") restsOn.set(relation.part, new Set([...(restsOn.get(relation.part) ?? []), relation.host]));
  const dependsOn = (id: string, on: string) => pending.some((relation) => relation.part === id && (("host" in relation && relation.host === on) || ("a" in relation && (relation.a === on || relation.b === on))));
  const jointNeighbours = (id: string) => plan.joints.flatMap((joint) => (joint.a === id ? [joint.b] : joint.b === id ? [joint.a] : [])).filter((other) => other !== id && byId.get(other)?.stock.kind !== "hardware" && works.has(other));
  const centerGroup = (partId: string, host: Work, axis: Axis): { min: number; max: number } | "wait" | null => {
    const hosts = restsOn.get(partId);
    if (!hosts) return null;
    if (!host.bound.y) return eager ? null : "wait";
    const level = world(host).max.y;
    const members = new Map<string, Work>();
    let waiting = false;
    const consider = (id: string) => {
      if (id === partId || members.has(id) || (id !== host.id && dependsOn(id, partId))) return;
      const work = works.get(id);
      if (!work) return;
      if (!work.bound.y || !work.bound[axis]) { waiting = true; return; }
      if (Math.abs(world(work).max.y - level) > 0.5) return;
      members.set(id, work);
    };
    for (const id of [host.id, ...hosts, ...jointNeighbours(partId)]) consider(id);
    if (members.size < 2 && !jointNeighbours(partId).some((id) => id !== host.id)) return null;
    for (const id of [...members.keys()]) for (const next of jointNeighbours(id)) consider(next);
    if (waiting && !eager) return "wait";
    if (members.size < 2) return null;
    const boxes = [...members.values()].map((work) => world(work));
    return { min: Math.min(...boxes.map((box) => box.min[axis])), max: Math.max(...boxes.map((box) => box.max[axis])) };
  };
  const setsAxis = (relation: (typeof pending)[number], axis: Axis) => {
    if (relation.kind === "offset" || relation.kind === "centered" || relation.kind === "between") return relation.axis === axis;
    if (relation.kind === "on-top-of") return axis === "y";
    if (relation.kind !== "flush-with" && relation.kind !== "attached-to-face") return false;
    const side = relation.face;
    const faceAxis: Axis = side === "left" || side === "right" ? "x" : side === "front" || side === "back" ? "z" : "y";
    return faceAxis === axis;
  };
  // A part resting on several supports, with nothing setting x or z, is centered over them instead of copying the first one's corner.
  const soft = new Set<object>();
  for (const part of plan.parts) {
    const hosts = restsOn.get(part.id);
    if (!hosts) continue;
    if (pending.some((rel) => ("host" in rel && rel.host === part.id) || ("a" in rel && (rel.a === part.id || rel.b === part.id)))) continue;
    const others = jointNeighbours(part.id).filter((id) => !hosts.has(id) && !dependsOn(id, part.id));
    if (hosts.size < 2 && !others.length) continue;
    const first = [...hosts][0];
    for (const axis of ["x", "z"] as Axis[]) {
      if (pending.some((rel) => rel.part === part.id && rel.kind !== "on-top-of" && setsAxis(rel, axis))) continue;
      // A spaced row places its copies along that axis from the first one; centering the first would push the row off the supports.
      if (plan.relations.some((rel) => rel.kind === "spaced" && rel.part === part.id && rel.axis === axis)) continue;
      const rel = { kind: "centered" as const, part: part.id, host: first, axis };
      soft.add(rel);
      pending.push(rel);
    }
  }
  const inheritAxes = (work: Work, host: Work, except: Axis) => {
    for (const axis of AXES) {
      if (axis === except || work.bound[axis]) continue;
      const waiting = pending.some((rel, index) => !done.has(index) && rel.part === work.id && setsAxis(rel, axis));
      if (waiting || !host.bound[axis]) continue;
      bind(work, axis, host.position[axis], "inherit", clashes, { kind: "inherit", host: host.name, hostId: host.id });
    }
  };
  const pullFromHosts = () => {
    for (const relation of pending) {
      if (relation.kind !== "offset" && relation.kind !== "centered" && relation.kind !== "on-top-of" && relation.kind !== "flush-with" && relation.kind !== "attached-to-face") continue;
      const work = works.get(relation.part);
      const host = works.get(relation.host);
      if (!work || !host) continue;
      const except: Axis = relation.kind === "on-top-of" ? "y" : relation.kind === "offset" || relation.kind === "centered" ? relation.axis : (relation.face === "left" || relation.face === "right" ? "x" : relation.face === "front" || relation.face === "back" ? "z" : "y");
      inheritAxes(work, host, except);
    }
  };
  let eager = false;
  for (let pass = 0; pass < pending.length * 4 + 4; pass++) {
    let waitingBetween = false;
    pullFromHosts();
    for (const relation of pending) {
      if (relation.kind !== "offset" && relation.kind !== "centered" && relation.kind !== "on-top-of" && relation.kind !== "flush-with" && relation.kind !== "attached-to-face") continue;
      const work = works.get(relation.part);
      const host = works.get(relation.host);
      if (!work || !host) continue;
      const except: Axis = relation.kind === "on-top-of" ? "y" : relation.kind === "offset" || relation.kind === "centered" ? relation.axis : (relation.face === "left" || relation.face === "right" ? "x" : relation.face === "front" || relation.face === "back" ? "z" : "y");
      inheritAxes(work, host, except);
    }
    let moved = false;
    for (let index = 0; index < pending.length; index++) {
      if (done.has(index)) continue;
      const relation = pending[index];
      const work = works.get(relation.part);
      if (!work) continue;
      let error: string | null = null;
      let applied = false;
      if (relation.kind === "offset") {
        const host = works.get(relation.host);
        if (host && readyAxis(host, relation.axis)) {
          error = bind(work, relation.axis, host.position[relation.axis] + relation.inches, "offset", clashes, { kind: "offset", host: host.name, hostId: host.id, inches: relation.inches });
          inheritAxes(work, host, relation.axis);
        } else if (work.bound[relation.axis] && host && !host.bound[relation.axis]) error = bind(host, relation.axis, work.position[relation.axis] - relation.inches, "offset", clashes, { kind: "offset-of", host: work.name, hostId: work.id, inches: relation.inches });
        else continue;
        applied = true;
      } else if (relation.kind === "on-top-of" || relation.kind === "centered" || relation.kind === "flush-with" || relation.kind === "attached-to-face") {
        const host = works.get(relation.host);
        if (relation.kind !== "on-top-of" && relation.kind !== "centered" && stacked.has([relation.part, relation.host].sort().join("|"))) {
          const side = relation.face;
          const faceAxis: Axis = side === "left" || side === "right" ? "x" : side === "front" || side === "back" ? "z" : "y";
          if (faceAxis === "y") { done.add(index); moved = true; continue; }
        }
        if (!host) continue;
        const need = relation.kind === "on-top-of" ? "y" as Axis : relation.kind === "centered" ? relation.axis : (relation.face === "left" || relation.face === "right" ? "x" : relation.face === "front" || relation.face === "back" ? "z" : "y");
        if (!readyAxis(host, need) && !(work.bound[need] && !host.bound[need])) continue;
        const box = world(host);
        const partBox = world(work);
        if (relation.kind === "on-top-of") {
          const rel = partBox.min.y - work.position.y;
          if (readyAxis(host, "y")) {
            error = bind(work, "y", box.max.y - rel, "on-top-of", clashes, { kind: "on-top-of", host: host.name, hostId: host.id });
            inheritAxes(work, host, "y");
          } else error = bind(host, "y", partBox.min.y - (box.max.y - host.position.y), "on-top-of", clashes, { kind: "under", host: work.name, hostId: work.id });
        } else if (relation.kind === "centered") {
          const rel = (partBox.min[relation.axis] + partBox.max[relation.axis]) / 2 - work.position[relation.axis];
          let mid = (box.min[relation.axis] + box.max[relation.axis]) / 2;
          if (readyAxis(host, relation.axis)) {
            const group = centerGroup(work.id, host, relation.axis);
            if (group === "wait") { waitingBetween = true; continue; }
            if (group) mid = (group.min + group.max) / 2;
            if (!group && soft.has(relation)) error = bind(work, relation.axis, host.position[relation.axis], "inherit", clashes, { kind: "inherit", host: host.name, hostId: host.id });
            else error = bind(work, relation.axis, mid - rel, "centered", clashes, { kind: "centered", host: group ? `the parts under it (${host.name} and the rest)` : host.name, hostId: host.id });
            inheritAxes(work, host, relation.axis);
          } else error = bind(host, relation.axis, (partBox.min[relation.axis] + partBox.max[relation.axis]) / 2 - ((box.min[relation.axis] + box.max[relation.axis]) / 2 - host.position[relation.axis]), "centered", clashes, { kind: "centered-of", host: work.name, hostId: work.id });
        } else {
          const side = relation.face;
          const axis: Axis = side === "left" || side === "right" ? "x" : side === "front" || side === "back" ? "z" : "y";
          const high = side === "right" || side === "front" || side === "top";
          // flush-with lines the part's edge up with the host's face, inside it. attached-to-face sets the part
          // against that face from outside: its opposite edge touches the face, so it does not sink into the host.
          const partHigh = relation.kind === "attached-to-face" ? !high : high;
          const edge = partHigh ? partBox.max[axis] : partBox.min[axis];
          const rel = edge - work.position[axis];
          const target = high ? box.max[axis] : box.min[axis];
          if (readyAxis(host, axis)) {
            error = bind(work, axis, target - rel, relation.kind, clashes, { kind: relation.kind, host: host.name, hostId: host.id, face: relation.face });
            inheritAxes(work, host, axis);
          } else error = bind(host, axis, edge - (target - host.position[axis]), relation.kind, clashes, { kind: `${relation.kind}-of`, host: work.name, hostId: work.id, face: relation.face });
        }
        applied = true;
      } else if (relation.kind === "between") {
        const axis = relation.axis;
        const a = works.get(relation.a);
        const b = works.get(relation.b);
        if (!a || !b || !readyAxis(a, axis) || !readyAxis(b, axis)) continue;
        // The opening is read at the height the part sits, so the height has to be known first.
        const slice: Axis = axis === "y" ? "z" : "y";
        const sliceReady = readyAxis(work, slice) && readyAxis(a, slice) && readyAxis(b, slice);
        if (!sliceReady && !eager) { waitingBetween = true; continue; }
        const partBox = world(work);
        const extent = partBox.max[axis] - partBox.min[axis];
        const found = sliceReady
          ? openingOver(a, b, axis, slice, partBox.min[slice], partBox.max[slice])
          : (() => {
              const boxA = world(a);
              const boxB = world(b);
              const first = boxA.min[axis] <= boxB.min[axis] ? boxA : boxB;
              const second = first === boxA ? boxB : boxA;
              return { opening: second.min[axis] - first.max[axis], leftEdge: first.max[axis] };
            })();
        const spanOf = (host: Work) => { const box = world(host); return box.max[axis] - box.min[axis]; };
        const spec = byId.get(work.id)!;
        const extentFor = (length: number) => {
          const box = world({ ...work, size: localSize({ ...spec.stock, length }, work.along, spec.orient) });
          return box.max[axis] - box.min[axis];
        };
        // How much the span across the opening changes per inch of length: 1 for a rail, less for a tilted brace, 0 for a part laid the other way.
        const slope = extentFor(spec.stock.length + 1) - extentFor(spec.stock.length);
        const fixed = isFixedStock(spec);
        if (spec.fixed === true && !fixed) notes.push(`${work.name}: fixed was ignored, it is cut stock; the opening sets its length`);
        const hosts = `the opening between ${a.name} and ${b.name}`;
        if (Math.abs(slope) < 0.1) {
          if (Math.abs(found.opening - extent) <= TOLERANCE + 1e-6) { /* its width or thickness happens to fill it */ }
          else return { ok: false, errors: [`unsatisfiable: ${work.name} is ${extent.toFixed(2)} in along ${axis} and ${hosts} is ${found.opening.toFixed(2)} in; its length does not run across that opening, so changing it cannot fill it. Set along and orient so the length runs along ${axis}`] };
        }
        const fit = Math.abs(slope) < 0.1
          ? { fit: "exact" as const, length: extent }
          : deriveBetween({
              extent,
              opening: found.opening,
              centerExtent: extent - (spanOf(a) + spanOf(b)) / 2,
              explicit: relation.measure === "clear" || relation.measure === "center",
              fixed,
            });
        if (fit.fit === "fail") {
          const why = found.opening < 0.1
            ? closerThanWidth(plan, work.name, extent, a, b, spanOf(a), spanOf(b), axis, found.opening)
            : fixed
              ? `${work.name} is fixed stock at ${extent.toFixed(2)} in; space the hosts so the opening is ${extent.toFixed(2)} in`
              : fit.why;
          return { ok: false, errors: [`unsatisfiable: ${work.name} is ${extent.toFixed(2)} in along ${axis} and ${hosts} is ${found.opening.toFixed(2)} in${why ? `; ${why}` : ""}`] };
        }
        if (fit.fit === "derived") {
          // A tilted part covers less of the opening per inch, and its height changes with its length, so settle the length in a few passes.
          let length = spec.stock.length;
          let opening = found.opening;
          let leftEdge = found.leftEdge;
          for (let pass = 0; pass < 4; pass++) {
            const next = Math.max(0.25, length + (opening - extentFor(length)) / slope);
            const moved = Math.abs(next - length);
            length = next;
            work.size = localSize({ ...spec.stock, length }, work.along, spec.orient);
            if (!sliceReady || moved < 0.02) break;
            const again = world(work);
            const re = openingOver(a, b, axis, slice, again.min[slice], again.max[slice]);
            opening = re.opening;
            leftEdge = re.leftEdge;
          }
          length = Math.round(length * 1000) / 1000;
          found.leftEdge = leftEdge;
          resized.set(work.id, length);
          work.size = localSize({ ...spec.stock, length }, work.along, spec.orient);
          notes.push(`${work.name}: ${fit.note}${work.rotations.length ? "; length set along its tilt to bridge the opening at its height" : ""}`);
        }
        // Mitered frame pieces meet at the corners: a mitered rail set between mitered stiles runs out to their outside faces.
        if (!work.rotations.length && Math.abs(slope - 1) < 0.01 && work.miters.length >= 2 && a.miters.length && b.miters.length) {
          const low = world(a).min[axis] <= world(b).min[axis] ? a : b;
          const length = Math.round(((resized.get(work.id) ?? spec.stock.length) + spanOf(a) + spanOf(b)) * 1000) / 1000;
          resized.set(work.id, length);
          work.size = localSize({ ...spec.stock, length }, work.along, spec.orient);
          found.leftEdge -= spanOf(low);
          notes.push(`${work.name}: mitered, so it runs to the outside corners (${length} in long point)`);
        }
        const fitted = world(work);
        error = bind(work, axis, found.leftEdge - (fitted.min[axis] - work.position[axis]), "between", clashes, { kind: "between", host: `${a.name} and ${b.name}` });
        applied = true;
      }
      if (error) return { ok: false, errors: [error] };
      if (applied) {
        done.add(index);
        moved = true;
      }
    }
    if (!moved && waitingBetween && !eager) {
      // Nothing else moved: measure the waiting spans with the parts as bound so far.
      eager = true;
      continue;
    }
    if (!moved) {
      pullFromHosts();
      if (placeFloating()) continue;
      const waiting = pending.filter((_, index) => !done.has(index));
      if (!waiting.length) break;
      // Unplaced parts the waiting relations hang on: their hosts first, then the parts themselves.
      const candidates = [...new Set([
        ...waiting.flatMap((rel) => ("host" in rel ? [rel.host] : "a" in rel ? [rel.a, rel.b] : [])),
        ...waiting.map((rel) => rel.part),
      ])].map((id) => works.get(id)).filter((work): work is Work => !!work && AXES.some((axis) => !work.bound[axis]));
      const free = (work: Work, axis: Axis) => !work.bound[axis] && !pending.some((rel, index) => !done.has(index) && rel.part === work.id && setsAxis(rel, axis));
      let placedOne = false;
      for (const work of candidates) {
        for (const axis of AXES) if (free(work, axis) && placeFromNeighbour(work, axis)) placedOne = true;
        if (placedOne) break;
      }
      // A loop of relations (a leg placed from the top that rests on it): place one member and let the loop's other relation show the clash.
      if (!placedOne) {
        for (const work of candidates) {
          const axis = AXES.find((item) => !work.bound[item]);
          if (axis && placeFromNeighbour(work, axis, true)) { placedOne = true; break; }
        }
      }
      if (!placedOne) break;
    }
  }
  placeFloating();
  // A tilted part resting on its hosts comes down until its sloped face meets the first of them; nothing stacked on it is moved, so only a part nothing rests on.
  for (const work of works.values()) {
    if (!work.rotations.some((turn) => Math.abs(turn.degrees) > 0.1) || work.placedBy.y?.kind !== "on-top-of") continue;
    if ([...works.values()].some((other) => other !== work && Object.values(other.placedBy).some((placement) => placement?.hostId === work.id))) continue;
    const hosts = pending.filter((relation) => relation.kind === "on-top-of" && relation.part === work.id).map((relation) => works.get((relation as { host: string }).host)).filter((host): host is Work => !!host && AXES.every((axis) => host.bound[axis]));
    const drops = hosts.map((host) => tiltedDrop(work, host)).filter((drop) => drop > 0.01);
    if (!drops.length) continue;
    const drop = Math.min(...drops);
    // poseFrom sets a tilted part's lowest corner at its position, so the new lowest corner is the position.
    work.position.y = world(work).min.y - drop;
    notes.push(`${work.name}: lowered ${drop.toFixed(2)} in so its sloped face rests on what holds it up, not its lowest corner`);
  }
  if (clashes.length) return { ok: false, errors: [clashes[0]], ...(clashFixes.has(clashes[0]) ? { fixes: [clashFixes.get(clashes[0])!] } : {}) };
  if (floating.size) {
    return { ok: false, errors: [...floating].map((id) => {
      const work = works.get(id)!;
      const missing = AXES.filter((axis) => !work.bound[axis]);
      return `unsatisfiable: ${work.name} is placed by no relation along ${missing.join(" or ")}, and none of the parts it is joined to (${neighboursOf(id).map((other) => works.get(other)!.name).join(", ")}) is placed there. Give ${work.name} a relation to a placed part`;
    }) };
  }
  // A soft centering that never found its group copies its host, as it would have without it.
  pending.forEach((relation, index) => {
    if (done.has(index) || !soft.has(relation) || relation.kind !== "centered") return;
    const work = works.get(relation.part);
    const host = works.get(relation.host);
    if (!work || !host || !host.bound[relation.axis]) return;
    if (!work.bound[relation.axis]) bind(work, relation.axis, host.position[relation.axis], "inherit", clashes, { kind: "inherit", host: host.name, hostId: host.id });
    done.add(index);
  });
  const stuck = pending.filter((_, index) => !done.has(index));
  if (stuck.length) {
    return { ok: false, errors: stuck.map((relation) => {
      const host = "host" in relation ? works.get(relation.host) : undefined;
      const missing = host ? AXES.filter((axis) => !host.bound[axis]) : [];
      const why = host && missing.length ? `: ${host.name} has no ${missing.join(" or ")} of its own. Place ${host.name} from a part that is placed, or place ${byId.get(relation.part)?.name ?? relation.part} from another host` : `: nothing it depends on was placed. Place it from a part that is placed`;
      return `unsatisfiable: ${relation.kind} for ${byId.get(relation.part)?.name ?? relation.part} could not be placed${why}`;
    }) };
  }
  for (const relation of pending) {
    if (relation.kind !== "offset" && relation.kind !== "centered" && relation.kind !== "on-top-of" && relation.kind !== "flush-with" && relation.kind !== "attached-to-face") continue;
    const work = works.get(relation.part);
    const host = works.get(relation.host);
    if (!work || !host) continue;
    const except: Axis = relation.kind === "on-top-of" ? "y" : relation.kind === "offset" || relation.kind === "centered" ? relation.axis : (relation.face === "left" || relation.face === "right" ? "x" : relation.face === "front" || relation.face === "back" ? "z" : "y");
    inheritAxes(work, host, except);
  }
  for (const work of works.values()) {
    for (const axis of AXES) {
      if (!work.bound[axis]) work.position[axis] = 0;
      work.bound[axis] = true;
    }
  }

  if (clashes.length) return { ok: false, errors: [clashes[0]], ...(clashFixes.has(clashes[0]) ? { fixes: [clashFixes.get(clashes[0])!] } : {}) };
  const poses = plan.parts.map((part) => poseFrom(works.get(part.id)!));
  const fitted = resized.size ? { ...plan, parts: plan.parts.map((part) => (resized.has(part.id) ? { ...part, stock: { ...part.stock, length: resized.get(part.id)! } } : part)) } : plan;
  const copied = shiftCopies(fitted, poses);
  // The lowest point sits on the floor; a wall-hung build is only lifted out of the floor.
  const low = Math.min(...copied.poses.map((pose) => pose.bounds.min.y));
  const lift = !Number.isFinite(low) ? 0 : isWallHung(plan) ? Math.max(0, -low) : -low;
  const placed = Math.abs(lift) > 0.005 ? copied.poses.map((pose) => liftPose(pose, lift)) : copied.poses;
  return { ok: true, plan: copied.plan, poses: placed, ...(notes.length ? { notes } : {}) };
}
