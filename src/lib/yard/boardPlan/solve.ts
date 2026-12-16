import { boardPlanSchema, type BoardPlan, type Pose, type SolveResult, type Vec3 } from "./schema";

type Axis = "x" | "y" | "z";
type Size = { width: number; height: number; depth: number };

type Work = {
  id: string;
  name: string;
  along: Axis;
  size: Size;
  position: Vec3;
  bound: Record<Axis, boolean>;
  rotation: { axis: Axis; degrees: number };
  miters: { end: "start" | "end"; degrees: number }[];
  taper?: { from: number; to: number };
};

const AXES: Axis[] = ["x", "y", "z"];

function localSize(stock: BoardPlan["parts"][number]["stock"], along: Axis): Size {
  const { thick, face } = stock.actual;
  const length = stock.length;
  if (along === "y") return { width: thick, height: length, depth: face };
  if (along === "z") return { width: face, height: thick, depth: length };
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

function farOf(size: Size, along: Axis): Vec3 {
  if (along === "y") return { x: size.width / 2, y: size.height, z: size.depth / 2 };
  if (along === "z") return { x: size.width / 2, y: size.height / 2, z: size.depth };
  return { x: size.width, y: size.height / 2, z: size.depth / 2 };
}

function offsets(work: Work): Vec3[] {
  const anchor = anchorOf(work.size, work.along);
  const corners: Vec3[] = [];
  for (const x of [0, work.size.width]) {
    for (const y of [0, work.size.height]) {
      for (const z of [0, work.size.depth]) corners.push({ x, y, z });
    }
  }
  return corners.map((corner) => rotate(corner, anchor, work.rotation.axis, work.rotation.degrees));
}

function limits(work: Work): Record<Axis, { min: number; max: number }> {
  const pts = offsets(work);
  const span = (axis: Axis) => {
    const values = pts.map((point) => point[axis]);
    return { min: Math.min(...values), max: Math.max(...values) };
  };
  return { x: span("x"), y: span("y"), z: span("z") };
}

function world(work: Work): { min: Vec3; max: Vec3 } {
  const span = limits(work);
  return {
    min: { x: work.position.x + span.x.min, y: work.position.y + span.y.min, z: work.position.z + span.z.min },
    max: { x: work.position.x + span.x.max, y: work.position.y + span.y.max, z: work.position.z + span.z.max },
  };
}

function bind(work: Work, axis: Axis, value: number, why: string): string | null {
  if (work.bound[axis] && Math.abs(work.position[axis] - value) > 0.05) {
    return `unsatisfiable: ${work.name} ${why} wants ${axis} at ${value.toFixed(2)} and it is already ${work.position[axis].toFixed(2)}`;
  }
  work.position[axis] = value;
  work.bound[axis] = true;
  return null;
}

function ready(work: Work | undefined): work is Work {
  return !!work && work.bound.x && work.bound.y && work.bound.z;
}

const POSITION = new Set(["between", "on-top-of", "flush-with", "attached-to-face", "centered", "offset"]);

/** Place every part from its relations. A contradiction is an exact error, not a nudge. */
export function solveBoard(input: BoardPlan): SolveResult {
  const parsed = boardPlanSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((issue) => `unsatisfiable: ${issue.path.join(".")} ${issue.message}`) };
  const plan = parsed.data;
  const byId = new Map(plan.parts.map((part) => [part.id, part]));
  const works = new Map<string, Work>();
  for (const part of plan.parts) {
    works.set(part.id, {
      id: part.id,
      name: part.name,
      along: part.along,
      size: localSize(part.stock, part.along),
      position: { x: 0, y: 0, z: 0 },
      bound: { x: false, y: false, z: false },
      rotation: { axis: "z", degrees: 0 },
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
      if (work.rotation.degrees !== 0 && (work.rotation.axis !== relation.axis || Math.abs(work.rotation.degrees - relation.degrees) > 0.05)) {
        errors.push(`unsatisfiable: ${work.name} is already tilted ${work.rotation.degrees}° about ${work.rotation.axis}`);
      } else work.rotation = { axis: relation.axis, degrees: relation.degrees };
    } else if (relation.kind === "mitered") work.miters.push({ end: relation.end, degrees: relation.degrees });
    else if (relation.kind === "taper") {
      if (work.taper && (work.taper.from !== relation.from || work.taper.to !== relation.to)) errors.push(`unsatisfiable: ${work.name} already tapers from ${work.taper.from} to ${work.taper.to}`);
      else work.taper = { from: relation.from, to: relation.to };
    }
  }
  if (errors.length) return { ok: false, errors };

  for (const work of works.values()) {
    const placed = plan.relations.some((relation) => relation.part === work.id && POSITION.has(relation.kind));
    if (placed) continue;
    work.position = { x: 0, y: 0, z: 0 };
    work.bound = { x: true, y: true, z: true };
  }

  const pending = plan.relations.filter((relation) => POSITION.has(relation.kind));
  const done = new Set<number>();
  const setsAxis = (relation: (typeof pending)[number], axis: Axis) => {
    if (relation.kind === "offset" || relation.kind === "centered" || relation.kind === "between") return relation.axis === axis;
    if (relation.kind === "on-top-of") return axis === "y";
    if (relation.kind !== "flush-with" && relation.kind !== "attached-to-face") return false;
    const side = relation.face;
    const faceAxis: Axis = side === "left" || side === "right" ? "x" : side === "front" || side === "back" ? "z" : "y";
    return faceAxis === axis;
  };
  for (let pass = 0; pass < pending.length + 2; pass++) {
    for (const work of works.values()) {
      for (const axis of AXES) {
        if (work.bound[axis]) continue;
        const waiting = pending.some((relation, index) => !done.has(index) && relation.part === work.id && setsAxis(relation, axis));
        if (!waiting) {
          work.position[axis] = 0;
          work.bound[axis] = true;
        }
      }
    }
    let moved = false;
    for (let index = 0; index < pending.length; index++) {
      if (done.has(index)) continue;
      const relation = pending[index];
      const work = works.get(relation.part);
      if (!work) continue;
      const span = limits(work);
      let error: string | null = null;
      let applied = false;
      if (relation.kind === "offset") {
        const host = works.get(relation.host);
        if (!ready(host)) continue;
        error = bind(work, relation.axis, host.position[relation.axis] + relation.inches, "offset");
        applied = true;
      } else if (relation.kind === "on-top-of" || relation.kind === "centered" || relation.kind === "flush-with" || relation.kind === "attached-to-face") {
        const host = works.get(relation.host);
        if (!ready(host)) continue;
        const box = world(host);
        if (relation.kind === "on-top-of") error = bind(work, "y", box.max.y - span.y.min, "on-top-of");
        else if (relation.kind === "centered") {
          const mid = (box.min[relation.axis] + box.max[relation.axis]) / 2;
          error = bind(work, relation.axis, mid - (span[relation.axis].min + span[relation.axis].max) / 2, "centered");
        } else {
          const side = relation.face;
          const axis: Axis = side === "left" || side === "right" ? "x" : side === "front" || side === "back" ? "z" : "y";
          const high = side === "right" || side === "front" || side === "top";
          const target = high ? box.max[axis] : box.min[axis];
          error = bind(work, axis, target - (high ? span[axis].max : span[axis].min), relation.kind);
        }
        applied = true;
      } else if (relation.kind === "between") {
        const a = works.get(relation.a);
        const b = works.get(relation.b);
        if (!ready(a) || !ready(b)) continue;
        const boxA = world(a);
        const boxB = world(b);
        const left = boxA.min[relation.axis] <= boxB.min[relation.axis] ? boxA : boxB;
        const right = left === boxA ? boxB : boxA;
        const opening = right.min[relation.axis] - left.max[relation.axis];
        const extent = span[relation.axis].max - span[relation.axis].min;
        if (opening < -0.05 || Math.abs(opening - extent) > 0.1) {
          return { ok: false, errors: [`unsatisfiable: ${work.name} is ${extent.toFixed(2)} in along ${relation.axis} and the opening between ${a.name} and ${b.name} is ${opening.toFixed(2)} in`] };
        }
        error = bind(work, relation.axis, left.max[relation.axis] - span[relation.axis].min, "between");
        applied = true;
      }
      if (error) return { ok: false, errors: [error] };
      if (applied) {
        done.add(index);
        moved = true;
      }
    }
    if (!moved) break;
  }
  const stuck = pending.filter((_, index) => !done.has(index));
  if (stuck.length) {
    return { ok: false, errors: stuck.map((relation) => `unsatisfiable: ${relation.kind} for ${byId.get(relation.part)?.name ?? relation.part} could not be placed`) };
  }
  for (const work of works.values()) {
    for (const axis of AXES) {
      if (!work.bound[axis]) work.position[axis] = 0;
      work.bound[axis] = true;
    }
  }

  const poses: Pose[] = plan.parts.map((part) => {
    const work = works.get(part.id)!;
    const box = world(work);
    const anchor = anchorOf(work.size, work.along);
    const far = farOf(work.size, work.along);
    const topLocal = { x: work.position.x + far.x, y: work.position.y + far.y, z: work.position.z + far.z };
    const anchorWorld = { x: work.position.x + anchor.x, y: work.position.y + anchor.y, z: work.position.z + anchor.z };
    return {
      id: work.id,
      name: work.name,
      position: work.position,
      size: work.size,
      rotation: work.rotation,
      bounds: box,
      foot: anchorWorld,
      top: rotate(topLocal, anchorWorld, work.rotation.axis, work.rotation.degrees),
      miters: work.miters,
      taper: work.taper,
    };
  });
  return { ok: true, plan, poses };
}
