/**
 * Fitted engine facade — public exports stay here so callers keep importing from ./fitted.
 * Implementation lives in fittedShared / fittedWine / fittedDetect / fittedParse / fittedBuilders / fittedBuild.
 */
export {
  STUD_CENTER_IN,
  HINGE_ARM_CLEAR_IN,
  shallowWallCabinetFace,
  backReachesTwoStuds,
  spokenBottleCount,
  typedHeightInches,
  SHELF_MIN_CLEAR,
  isKidsBookcase,
} from "./fittedShared";

export {
  WINE_BOTTLE_CLEAR,
  WINE_RAIL_H,
  WINE_CRADLE_LIP,
  WINE_ROW_CLEAR,
  WINE_ROW_SLACK,
  WINE_ROW_MAX_CLEAR,
  WINE_OPEN_MIN,
  WINE_OPEN_MAX,
  WINE_PLINTH_SETBACK,
  wineCradle,
  wineCradleOutline,
  wantsBottleFill,
  wineRackLayout,
  inch16,
  wineCapacityVoice,
  type WineRackLayout,
} from "./fittedWine";

export { looksLikeFitted, detectProgram } from "./fittedDetect";

export { parseBrief } from "./fittedParse";

export { isLitterCabinet } from "./fittedBuilders";

import { buildFitted as assembleFitted, fittedFromPocketProject } from "./fittedBuild";
import { bindLayoutPrompt, drawerGridFits, ignoredBandNote, ignoredLayoutNote } from "./frontSections";
import { frontBands, typedLayout } from "./countGrid";
import type { FittedSpec, YardProject } from "./types";

export { fittedFromPocketProject };

/** An opening grid ("2 rows of 4 cubbies") rides the typed size. Drawers are solved in `drawerSection`. */
function withOpeningLayout(spec: FittedSpec, prompt: string): FittedSpec {
  if (!prompt || spec.unit.grid) return spec;
  // A bench or seat keeps its sit-load cubby bench (seat, apron, dividers under the seat); the open cubby wall is not a seat.
  if (/\bbench\b|\bseat\b|window seat|banquette/i.test(prompt)) return spec;
  const layout = typedLayout(prompt);
  if (!layout || layout.family !== "opening" || layout.cols == null || layout.rows == null) return spec;
  return {
    ...spec,
    unit: { ...spec.unit, grid: { cols: layout.cols, rows: layout.rows, cell: 12, family: "opening" } },
  };
}

/**
 * A wide media carcase already splits into bays. A typed drawer-column count is that split,
 * so the bay dividers land on the drawer dividers instead of through a drawer.
 */
/** Columns a single drawer row asks for, so full-height bay walls land on that row and not through a drawer. */
function rowBayCount(spec: FittedSpec, prompt: string): number | undefined {
  const bands = frontBands(prompt)?.filter((b) => b.kind === "drawer" && b.row) ?? [];
  if (bands.length !== 1) return undefined;
  const n = bands[0].count ?? spec.unit.drawersPerBank;
  if (n == null || n < 2 || !drawerGridFits(n, spec.unit.width, spec.unit.depth)) return undefined;
  return n;
}

function withDrawerBays(spec: FittedSpec, prompt: string): FittedSpec {
  const layout = typedLayout(prompt);
  const fromRow = rowBayCount(spec, prompt);
  const cols = fromRow ?? (layout?.family === "drawer" ? layout.cols : undefined);
  if (cols == null || cols < 2) return spec;
  if (!spec.unit.bays || spec.unit.bays < 2 || spec.unit.bays === cols) return spec;
  return { ...spec, unit: { ...spec.unit, bays: cols } };
}

export function buildFitted(spec: FittedSpec, prompt = "", primitive = false, materialId?: string): YardProject {
  const project = bindLayoutPrompt(prompt, () => assembleFitted(withDrawerBays(withOpeningLayout(spec, prompt), prompt), prompt, primitive, materialId));
  // A placed drawer band ("bottom row of 3 drawers") owns the front check: the plain grid reader takes "row of 3" for 3 rows.
  // A height note already says what was built when the carcass could not stack the bands.
  const heightSaid = (project.notes ?? []).some((n) => /cannot stack doors/i.test(n));
  const placed = frontBands(prompt)?.some((b) => b.kind === "drawer") ?? false;
  const note = heightSaid ? null : ((placed ? null : ignoredLayoutNote(project, prompt)) ?? ignoredBandNote(project, prompt));
  if (!note || (project.notes ?? []).includes(note)) return project;
  return { ...project, notes: [...(project.notes ?? []), note] };
}
