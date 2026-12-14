/**
 * Parts spec for the experimental planner (experiments/ai-spec).
 *
 * The model only picks a family template and counts. It does not emit part
 * dimensions. False, 0, and null on an optional feature mean "none" and are
 * dropped or zeroed before the schema is checked.
 *
 * Nothing in the live prompt path imports this module.
 */
import { z } from "zod";

export const TEMPLATES = [
  "bookcase",
  "cabinet",
  "wall-cabinet",
  "closet",
  "wardrobe",
  "desk",
  "table",
  "bench",
  "vanity",
  "media",
  "storage",
  "custom",
] as const;

export const STOCKS = [
  "plywood-3-4-4x8",
  "plywood-1-2-4x8",
  "plywood-1-4-4x8",
  "lumber-1x4-8",
  "lumber-1x6-8",
  "lumber-1x8-8",
  "lumber-1x10-8",
  "lumber-1x12-8",
  "lumber-2x2-8",
  "lumber-2x4-8",
  "lumber-2x6-8",
  "lumber-4x4-8",
] as const;

export const JOINERY = ["screw", "pocket", "dowel", "biscuit", "glue"] as const;

const SizeSchema = z.object({
  width: z.number().gt(0).max(192),
  height: z.number().gt(0).max(120),
  depth: z.number().gt(0).max(96),
});

export const PartsSpecSchema = z.object({
  title: z.string().trim().min(1).max(80),
  template: z.enum(TEMPLATES),
  size: SizeSchema,
  stock: z.enum(STOCKS).optional(),
  joinery: z.enum(JOINERY).optional(),
  carcass: z
    .object({
      back: z.boolean().optional(),
      openFront: z.boolean().optional(),
    })
    .optional(),
  shelves: z.number().int().min(0).max(12).optional(),
  dividers: z.number().int().min(0).max(8).optional(),
  /** Extra uprights under a wide top or shelf, besides dividers. */
  supports: z.number().int().min(0).max(4).optional(),
  drawers: z
    .object({
      count: z.number().int().min(0).max(12),
      banks: z.number().int().min(1).max(4).optional(),
    })
    .optional(),
  doors: z.number().int().min(0).max(6).optional(),
  legs: z
    .object({
      count: z.union([z.literal(0), z.literal(4)]),
      apron: z.boolean().optional(),
    })
    .optional(),
  /** Pegs or hooks on a wall board. */
  hooks: z.number().int().min(0).max(12).optional(),
  /** Vertical slats in place of a solid back. */
  slats: z.number().int().min(0).max(16).optional(),
  /** Hinged top instead of a fixed top. */
  lid: z.boolean().optional(),
  /** Four locking casters. False is a real answer; omit it to let the prompt decide. */
  casters: z.boolean().optional(),
  /** No fixed top. Omit it to let planter, sandbox, cold frame, raised bed, and bin default open. */
  openTop: z.boolean().optional(),
  /** A floor panel. Omit it to let those same nouns default to no floor. */
  floor: z.boolean().optional(),
  /** The model says this build lives outdoors. */
  exterior: z.boolean().optional(),
  /** How the piece is held: wall, hanging, or freestanding. */
  mount: z.string().trim().max(40).optional(),
  /** Inches of open knee on a desk. Absent unless it is a number above 8. */
  kneeIn: z.number().gt(8).max(48).optional(),
  /**
   * The moves cannot build this ask. The hybrid serves today's engine instead.
   * `closest` is the nearest template, in plain words.
   */
  decline: z.boolean().optional(),
  closest: z.string().trim().max(80).optional(),
  because: z.string().trim().max(400).optional(),
});

export type PartsSpec = {
  title: string;
  template: (typeof TEMPLATES)[number];
  size: { width: number; height: number; depth: number };
  stock: (typeof STOCKS)[number];
  joinery: (typeof JOINERY)[number];
  carcass: { back: boolean; openFront: boolean };
  shelves: number;
  dividers: number;
  supports: number;
  drawers: { count: number; banks: number };
  doors: number;
  legs: { count: 0 | 4; apron: boolean };
  hooks: number;
  slats: number;
  lid: boolean;
  casters?: boolean;
  openTop?: boolean;
  floor?: boolean;
  exterior?: boolean;
  mount?: string;
  kneeIn?: number;
  decline: boolean;
  closest?: string;
  because?: string;
};

const NONE = new Set(["none", "no", "false", "null", ""]);

/** Null, 0, or the words none/no. False is a real answer for a yes/no field. */
function absent(v: unknown): boolean {
  if (v == null || v === 0) return true;
  return typeof v === "string" && NONE.has(v.trim().toLowerCase());
}

/** Absent, or false, where the feature is optional and false means "don't use it". */
function isNone(v: unknown): boolean {
  return v === false || absent(v);
}

function asNumber(v: unknown): unknown {
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim() && Number.isFinite(Number(v))) return Number(v);
  return v;
}

function asBool(v: unknown): unknown {
  if (typeof v === "boolean") return v;
  if (v === 1 || v === "true") return true;
  if (isNone(v)) return false;
  return v;
}

/** Drop false, 0, and null where they mean "this feature is absent". Counts of zero stay zero. */
export function loosenSpec(raw: unknown): unknown {
  const unwrapped = unwrap(raw);
  if (!unwrapped || typeof unwrapped !== "object" || Array.isArray(unwrapped)) return unwrapped;
  const src = unwrapped as Record<string, unknown>;
  const out: Record<string, unknown> = { ...src };

  if (out.size && typeof out.size === "object" && !Array.isArray(out.size)) {
    const size = { ...(out.size as Record<string, unknown>) };
    for (const axis of ["width", "height", "depth"]) size[axis] = asNumber(size[axis]);
    out.size = size;
  }

  for (const key of ["shelves", "dividers", "supports", "doors", "hooks", "slats"] as const) {
    if (isNone(out[key])) out[key] = 0;
    else out[key] = asNumber(out[key]);
  }

  if (isNone(out.kneeIn) || Number(out.kneeIn) <= 8) delete out.kneeIn;
  else out.kneeIn = asNumber(out.kneeIn);

  if (isNone(out.lid)) out.lid = false;
  else out.lid = asBool(out.lid);
  if (absent(out.casters)) delete out.casters;
  else out.casters = asBool(out.casters);
  if (absent(out.openTop)) delete out.openTop;
  else out.openTop = asBool(out.openTop);
  if (absent(out.floor)) delete out.floor;
  else out.floor = asBool(out.floor);
  if (absent(out.exterior)) delete out.exterior;
  else out.exterior = asBool(out.exterior);
  if (absent(out.mount)) delete out.mount;
  else out.mount = String(out.mount).trim().slice(0, 40);

  if (isNone(out.decline)) out.decline = false;
  else out.decline = asBool(out.decline);
  if (typeof out.closest === "boolean" || out.closest == null) delete out.closest;
  else if (typeof out.closest === "number") out.closest = String(out.closest);

  if (isNone(out.stock)) delete out.stock;
  if (isNone(out.joinery)) delete out.joinery;
  if (isNone(out.carcass)) delete out.carcass;
  else if (out.carcass && typeof out.carcass === "object") {
    const carcass = { ...(out.carcass as Record<string, unknown>) };
    if ("back" in carcass) carcass.back = absent(carcass.back) ? true : asBool(carcass.back);
    if ("openFront" in carcass) carcass.openFront = absent(carcass.openFront) ? true : asBool(carcass.openFront);
    out.carcass = carcass;
  }

  if (isNone(out.drawers)) delete out.drawers;
  else if (out.drawers && typeof out.drawers === "object") {
    const drawers = { ...(out.drawers as Record<string, unknown>) };
    if (isNone(drawers.count)) drawers.count = 0;
    else drawers.count = asNumber(drawers.count);
    if (isNone(drawers.banks) || Number(drawers.banks) < 1) delete drawers.banks;
    else drawers.banks = asNumber(drawers.banks);
    out.drawers = drawers;
  }

  if (isNone(out.legs)) delete out.legs;
  else if (out.legs && typeof out.legs === "object") {
    const legs = { ...(out.legs as Record<string, unknown>) };
    const count = isNone(legs.count) ? 0 : Number(asNumber(legs.count));
    legs.count = count >= 4 ? 4 : 0;
    if (isNone(legs.apron)) legs.apron = false;
    else legs.apron = asBool(legs.apron);
    out.legs = legs;
  }

  return out;
}

function unwrap(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const o = raw as Record<string, unknown>;
  if (o.spec && typeof o.spec === "object") return o.spec;
  return raw;
}

/** Plain-English schema errors. One line per field. */
export function specErrors(error: z.ZodError): string[] {
  return error.issues.slice(0, 8).map((issue) => {
    const path = issue.path.length ? issue.path.join(".") : "spec";
    return `${path}: ${issue.message}`;
  });
}

export function normalizeSpec(raw: unknown): { ok: true; spec: PartsSpec } | { ok: false; errors: string[] } {
  const parsed = PartsSpecSchema.safeParse(loosenSpec(raw));
  if (!parsed.success) return { ok: false, errors: specErrors(parsed.error) };
  const s = parsed.data;
  const spec: PartsSpec = {
    title: s.title,
    template: s.template,
    size: { width: s.size.width, height: s.size.height, depth: s.size.depth },
    stock: s.stock ?? "plywood-3-4-4x8",
    joinery: s.joinery ?? "screw",
    carcass: { back: s.carcass?.back !== false, openFront: s.carcass?.openFront !== false },
    shelves: s.shelves ?? 0,
    dividers: s.dividers ?? 0,
    supports: s.supports ?? 0,
    drawers: { count: s.drawers?.count ?? 0, banks: s.drawers?.banks ?? 1 },
    doors: s.doors ?? 0,
    legs: { count: s.legs?.count === 4 ? 4 : 0, apron: !!s.legs?.apron },
    hooks: s.hooks ?? 0,
    slats: s.slats ?? 0,
    lid: !!s.lid,
    ...(s.casters != null ? { casters: !!s.casters } : {}),
    ...(s.openTop != null ? { openTop: !!s.openTop } : {}),
    ...(s.floor != null ? { floor: !!s.floor } : {}),
    ...(s.exterior != null ? { exterior: !!s.exterior } : {}),
    ...(s.mount ? { mount: s.mount } : {}),
    ...(s.kneeIn != null ? { kneeIn: s.kneeIn } : {}),
    decline: !!s.decline,
    ...(s.closest ? { closest: s.closest } : {}),
    ...(s.because ? { because: s.because } : {}),
  };
  return { ok: true, spec };
}
