import { z } from "zod";

/**
 * A board-level plan. The solver and the rulebook read this object only.
 * They do not read the sentence the person typed.
 */
export const stockSchema = z.object({
  kind: z.enum(["board", "sheet", "dowel", "hardware"]),
  species: z.string().min(1).optional(),
  nominal: z.string().min(1).optional(),
  actual: z.object({
    thick: z.number().positive(),
    face: z.number().positive(),
  }),
  length: z.number().positive(),
  price: z.discriminatedUnion("source", [
    z.object({ source: z.literal("listing"), catalogId: z.string().min(1) }),
    z.object({ source: z.literal("estimate"), usd: z.number().positive() }),
  ]),
});

export const partSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.string().min(1),
  /** Which local axis the stock length runs along, before any tilt. y is up, x is width, z is depth. */
  along: z.enum(["x", "y", "z"]),
  /** true keeps the stated length when the part sits between two others; otherwise the solver cuts it to the opening. */
  fixed: z.boolean().optional(),
  /** Why the length cannot be cut: a bought part. Without it, fixed is ignored on cut stock. */
  fixedWhy: z.string().optional(),
  /** flat: thin side up. on-edge: the wide face is vertical. upright: the length stands up. */
  orient: z.enum(["flat", "on-edge", "upright"]).optional(),
  stock: stockSchema,
  /** Copies of this part. count and a gap, or a span, along one axis. */
  repeat: z.object({
    count: z.number().int().min(2).max(48),
    axis: z.enum(["x", "y", "z"]),
    gap: z.number().nonnegative().optional(),
    span: z.number().positive().optional(),
  }).optional(),
  /** A cut the part actually has. A feature that claims one of these must point at an op. */
  ops: z.array(z.object({
    kind: z.enum(["cutout", "hole", "notch", "dado", "taper", "shape"]),
    /** A shaping cut: the curve of a rocker, a rounded corner, an arch, a scalloped edge. */
    profile: z.enum(["curve", "round", "arch", "scallop"]).optional(),
    /** How far the curve rises from a straight edge, in inches. */
    rise: z.number().positive().optional(),
  })).optional(),
});

const axis = z.enum(["x", "y", "z"]);
const face = z.enum(["left", "right", "front", "back", "top", "bottom"]);
const measure = z.enum(["clear", "center"]).optional();

export const relationSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("between"), part: z.string(), a: z.string(), b: z.string(), axis, measure }),
  z.object({ kind: z.literal("on-top-of"), part: z.string(), host: z.string() }),
  z.object({ kind: z.literal("flush-with"), part: z.string(), host: z.string(), face }),
  z.object({ kind: z.literal("attached-to-face"), part: z.string(), host: z.string(), face }),
  z.object({ kind: z.literal("centered"), part: z.string(), host: z.string(), axis }),
  z.object({ kind: z.literal("offset"), part: z.string(), host: z.string(), axis, inches: z.number() }),
  z.object({ kind: z.literal("angled"), part: z.string(), axis, degrees: z.number() }),
  z.object({ kind: z.literal("mitered"), part: z.string(), end: z.enum(["start", "end"]), degrees: z.number().positive() }),
  z.object({ kind: z.literal("taper"), part: z.string(), from: z.number().positive(), to: z.number().positive() }),
  z.object({
    kind: z.literal("spaced"),
    part: z.string(),
    axis,
    count: z.number().int().min(1).max(48),
    start: z.number().optional(),
    end: z.number().optional(),
    gap: z.number().optional(),
    measure,
  }),
]);

export const jointSchema = z.object({
  a: z.string().min(1),
  b: z.string().min(1),
  kind: z.enum(["screw", "glue", "pocket", "dowel", "hinge", "hang"]),
});

export const featureSchema = z.object({
  phrase: z.string().min(1),
  partIds: z.array(z.string()).default([]),
  buyNames: z.array(z.string()).default([]),
  stepTitles: z.array(z.string()).default([]),
});

export const boardPlanSchema = z.object({
  name: z.string().min(1),
  parts: z.array(partSchema).min(1),
  relations: z.array(relationSchema).default([]),
  joints: z.array(jointSchema).default([]),
  features: z.array(featureSchema).default([]),
});

export type Stock = z.infer<typeof stockSchema>;
export type BoardPart = z.infer<typeof partSchema>;
export type Relation = z.infer<typeof relationSchema>;
export type BoardJoint = z.infer<typeof jointSchema>;
export type BoardFeature = z.infer<typeof featureSchema>;
export type BoardPlan = z.infer<typeof boardPlanSchema>;

export type Vec3 = { x: number; y: number; z: number };

/** Which relation set one axis of a part, so a repair can name the relation to edit. */
export type Placement = { kind: string; host?: string; hostId?: string; inches?: number; face?: string };

/** A relation a fix points at: its kind, the part it places and what it places it from. */
export type RelationMatch = { kind: Relation["kind"]; part: string; host?: string; axis?: "x" | "y" | "z"; face?: string };

/**
 * An edit a failure names exactly, so it can be made in code before any model repair.
 * offset: set (or add) the offset of part from host on axis, removing replace first. drop: remove a relation. length: cut a part to a length.
 */
export type PlanFix =
  | { kind: "offset"; part: string; host: string; axis: "x" | "y" | "z"; inches: number; replace?: RelationMatch }
  | { kind: "drop"; match: RelationMatch }
  | { kind: "length"; part: string; length: number }
  /** Move the start of a spaced row of copies. */
  | { kind: "row"; part: string; axis: "x" | "y" | "z"; start: number }
  /** Turn a part: its length axis and how it lies. */
  | { kind: "orient"; part: string; along: "x" | "y" | "z"; orient: "flat" | "on-edge" | "upright" };

export type Pose = {
  id: string;
  name: string;
  position: Vec3;
  size: { width: number; height: number; depth: number };
  /** First tilt, kept so a single rotation still reads as rotation. */
  rotation: { axis: "x" | "y" | "z"; degrees: number };
  /** Up to two tilts, composed in the order they were written, both about the foot. */
  rotations: { axis: "x" | "y" | "z"; degrees: number }[];
  bounds: { min: Vec3; max: Vec3 };
  corners: Vec3[];
  /** Center of the foot, or the start end, after the tilt. */
  foot: Vec3;
  /** Center of the far end after the tilt. */
  top: Vec3;
  miters: { end: "start" | "end"; degrees: number }[];
  taper?: { from: number; to: number };
  /** The relation that set each axis. Missing means nothing set it. */
  placedBy?: Partial<Record<"x" | "y" | "z", Placement>>;
};

export type SolveResult =
  /** notes: spans the solver trimmed or read as center to center, so the plan can say so. */
  | { ok: true; plan: BoardPlan; poses: Pose[]; notes?: string[] }
  | { ok: false; errors: string[]; fixes?: PlanFix[] };

export function boardPlanJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(boardPlanSchema, { target: "draft-7" }) as Record<string, unknown>;
}

export { isWallHung, solveBoard } from "./solve";
