/**
 * Parts spec for the experimental planner (experiments/ai-spec).
 *
 * The model only picks a family template and counts. It does not emit part
 * dimensions. `compile.ts` turns this into a FittedSpec or a Recipe, which the
 * existing builders already consume.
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
  /** Inches of open knee on a desk. */
  kneeIn: z.number().gt(8).max(48).optional(),
  /**
   * The moves cannot build this ask. No project is returned.
   * `closest` is the nearest template, in plain words.
   */
  decline: z.boolean().optional(),
  closest: z.string().trim().max(80).optional(),
  because: z.string().trim().max(400).optional(),
});

export type PartsSpecInput = z.infer<typeof PartsSpecSchema>;

export type PartsSpec = {
  title: string;
  template: (typeof TEMPLATES)[number];
  size: { width: number; height: number; depth: number };
  stock: (typeof STOCKS)[number];
  joinery: (typeof JOINERY)[number];
  carcass: { back: boolean; openFront: boolean };
  shelves: number;
  dividers: number;
  drawers: { count: number; banks: number };
  doors: number;
  legs: { count: 0 | 4; apron: boolean };
  kneeIn?: number;
  decline: boolean;
  closest?: string;
  because?: string;
};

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
  const parsed = PartsSpecSchema.safeParse(unwrap(raw));
  if (!parsed.success) return { ok: false, errors: specErrors(parsed.error) };
  const s = parsed.data;
  const spec: PartsSpec = {
    title: s.title,
    template: s.template,
    size: {
      width: s.size.width,
      height: s.size.height,
      depth: s.size.depth,
    },
    stock: s.stock ?? "plywood-3-4-4x8",
    joinery: s.joinery ?? "screw",
    carcass: { back: s.carcass?.back !== false, openFront: s.carcass?.openFront !== false },
    shelves: s.shelves ?? 0,
    dividers: s.dividers ?? 0,
    drawers: { count: s.drawers?.count ?? 0, banks: s.drawers?.banks ?? 1 },
    doors: s.doors ?? 0,
    legs: { count: s.legs?.count === 4 ? 4 : 0, apron: !!s.legs?.apron },
    ...(s.kneeIn != null ? { kneeIn: s.kneeIn } : {}),
    decline: !!s.decline,
    ...(s.closest ? { closest: s.closest } : {}),
    ...(s.because ? { because: s.because } : {}),
  };
  return { ok: true, spec };
}
