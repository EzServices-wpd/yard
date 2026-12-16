import type { BoardPlan } from "./schema";

/**
 * The model often writes type/a/b/edge/dx. This maps those aliases onto the schema
 * before zod runs. It does not invent a relation the words did not name.
 */

const KIND: Record<string, string> = {
  between: "between",
  "on-top-of": "on-top-of",
  ontopof: "on-top-of",
  on_top_of: "on-top-of",
  "flush-with": "flush-with",
  flush: "flush-with",
  "attached-to-face": "attached-to-face",
  attached: "attached-to-face",
  centered: "centered",
  centre: "centered",
  offset: "offset",
  angled: "angled",
  angle: "angled",
  mitered: "mitered",
  miter: "mitered",
  mitre: "mitered",
  taper: "taper",
  tapered: "taper",
  spaced: "spaced",
  space: "spaced",
  array: "spaced",
  screw: "screw",
  glue: "glue",
  pocket: "pocket",
  dowel: "dowel",
  hinge: "hinge",
  hang: "hang",
};

const AXIS: Record<string, string> = {
  x: "x",
  y: "y",
  z: "z",
  width: "x",
  horizontal: "x",
  depth: "z",
  height: "y",
  up: "y",
  vertical: "y",
};

function axisWord(value: unknown): unknown {
  if (typeof value !== "string") return value;
  return AXIS[value.toLowerCase()] ?? value;
}

/** Words for a shaping cut, read onto op kind "shape" with its profile. */
const SHAPE: Record<string, "curve" | "round" | "arch" | "scallop"> = {
  curve: "curve", curved: "curve", curves: "curve", arc: "curve", arced: "curve", rocker: "curve", bandsaw: "curve",
  round: "round", rounded: "round", radius: "round", roundover: "round", "round-over": "round", fillet: "round",
  arch: "arch", arched: "arch", arches: "arch",
  scallop: "scallop", scalloped: "scallop", scallops: "scallop",
};

function shapeOp(raw: unknown): unknown {
  const record = asRecord(raw);
  if (!record) return raw;
  const kind = String(record.kind ?? record.type ?? "").toLowerCase();
  const word = String(record.profile ?? record.shape ?? "").toLowerCase();
  if (SHAPE[kind]) return { ...record, kind: "shape", profile: SHAPE[word] ?? SHAPE[kind] };
  if (kind === "shape" || kind === "shaped" || kind === "profile") return { ...record, kind: "shape", ...(SHAPE[word] ? { profile: SHAPE[word] } : {}) };
  return raw;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function relation(raw: Record<string, unknown>): Record<string, unknown>[] {
  const kind = KIND[String(raw.kind ?? raw.type ?? "").toLowerCase()] ?? raw.kind ?? raw.type;
  const face = raw.face ?? raw.edge;
  const base: Record<string, unknown> = { ...raw, kind };
  delete base.type;
  delete base.edge;
  if (face !== undefined) base.face = face;
  if (base.axis !== undefined) base.axis = axisWord(base.axis);
  if (base.measure === "centre" || base.measure === "centers" || base.measure === "centre-to-centre") base.measure = "center";
  if (kind === "between" && base.part === undefined && base.c !== undefined) {
    base.part = base.a;
    base.a = base.b;
    base.b = base.c;
    delete base.c;
  } else if (base.part === undefined && base.a !== undefined && kind !== "between") {
    base.part = base.a;
    if (base.host === undefined && base.b !== undefined) base.host = base.b;
  }
  const deltas = [
    ["x", raw.dx],
    ["y", raw.dy],
    ["z", raw.dz],
  ].filter((entry) => typeof entry[1] === "number" && entry[1] !== 0) as [string, number][];
  if (deltas.length && (kind === "offset" || raw.dx !== undefined || raw.dy !== undefined || raw.dz !== undefined)) {
    const part = base.part ?? base.a;
    const host = base.host ?? base.b;
    return deltas.map(([axis, inches]) => ({ kind: "offset", part, host, axis, inches }));
  }
  delete base.dx;
  delete base.dy;
  delete base.dz;
  delete base.c;
  return [base];
}

/** Map a model reply onto the board-plan fields. Unknown kinds are left for the schema to reject. */
export function normalizeBoardPlan(input: unknown): unknown {
  const root = asRecord(input);
  if (!root) return input;
  const relations = Array.isArray(root.relations) ? root.relations.flatMap((item) => {
    const record = asRecord(item);
    return record ? relation(record) : [item];
  }) : root.relations;
  const joints = Array.isArray(root.joints) ? root.joints.map((item) => {
    const record = asRecord(item);
    if (!record) return item;
    const kind = KIND[String(record.kind ?? record.type ?? "").toLowerCase()] ?? record.kind ?? record.type;
    return { ...record, kind };
  }) : root.joints;
  const parts = Array.isArray(root.parts) ? root.parts.map((item) => {
    const record = asRecord(item);
    if (!record) return item;
    const { repeat: _drop, ...rest } = record;
    const ops = Array.isArray(rest.ops) ? rest.ops.map(shapeOp) : rest.ops;
    return ops === undefined ? rest : { ...rest, ops };
  }) : root.parts;
  const extra: Record<string, unknown>[] = [];
  if (Array.isArray(root.parts)) {
    for (const item of root.parts) {
      const record = asRecord(item);
      const repeat = record ? asRecord(record.repeat) : null;
      if (!record || !repeat) continue;
      extra.push({
        kind: "spaced",
        part: record.id,
        axis: axisWord(repeat.axis),
        count: repeat.count,
        gap: repeat.gap,
        ...(repeat.span !== undefined ? { start: 0, end: repeat.span } : {}),
      });
    }
  }
  return { ...root, parts, relations: [...(Array.isArray(relations) ? relations : []), ...extra], joints };
}

type Issue = { path: PropertyKey[]; message: string };

function dig(value: unknown, path: PropertyKey[]): unknown {
  let cur = value;
  for (const key of path) {
    if (!cur || typeof cur !== "object") return undefined;
    cur = (cur as Record<PropertyKey, unknown>)[key];
  }
  return cur;
}

/** At most 10 distinct schema errors, each with the fragment that failed. */
export function schemaFaults(issues: Issue[], raw: unknown): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const issue of issues) {
    const path = issue.path.map(String).join(".");
    const fragment = dig(raw, issue.path);
    const shown = fragment === undefined ? "" : ` ${JSON.stringify(fragment).slice(0, 160)}`;
    const line = `${path || "plan"} ${issue.message}${shown}`;
    if (seen.has(line)) continue;
    seen.add(line);
    out.push(line);
    if (out.length >= 10) break;
  }
  return out;
}

const board = (id: string, name: string, role: string, along: "x" | "y" | "z", length: number, thick: number, face: number) => ({
  id,
  name,
  role,
  along,
  stock: {
    kind: "board" as const,
    nominal: thick > 1 ? "2x2" : "1x4",
    actual: { thick, face },
    length,
    price: { source: "estimate" as const, usd: 4 },
  },
});

/** One complete plan: legs, aprons, a top, and one splayed leg. y is up, x is width, z is depth. */
export const WORKED_TABLE: BoardPlan = {
  name: "Side table",
  parts: [
    board("leg", "Leg", "leg", "y", 16, 1.5, 1.5),
    board("legB", "Leg B", "leg", "y", 16, 1.5, 1.5),
    { ...board("apron", "Apron", "apron", "x", 18.5, 0.75, 3.5), orient: "on-edge" as const },
    board("top", "Top", "top", "x", 22, 0.75, 16),
    board("brace", "Brace", "leg", "y", 16, 1.5, 1.5),
  ],
  relations: [
    { kind: "offset", part: "legB", host: "leg", axis: "x", inches: 20 },
    { kind: "offset", part: "apron", host: "leg", axis: "y", inches: 12.5 },
    { kind: "between", part: "apron", a: "leg", b: "legB", axis: "x" },
    { kind: "on-top-of", part: "top", host: "apron" },
    { kind: "angled", part: "brace", axis: "z", degrees: 8 },
    { kind: "offset", part: "brace", host: "leg", axis: "x", inches: 24 },
  ],
  joints: [
    { a: "apron", b: "leg", kind: "screw" },
    { a: "top", b: "apron", kind: "screw" },
  ],
  features: [{ phrase: "a top", partIds: ["top"], buyNames: [], stepTitles: [] }],
};
