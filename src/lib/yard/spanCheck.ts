/**
 * Shop rule of thumb for a clear span. Not a stamp.
 * Support goes under the surface, bearing on the frame that is already there.
 * It does not stand in the space a person sleeps, sits, or shelves into.
 */
import { createId } from "@/lib/utils";
import type { Panel, YardProject } from "./types";
import { inchFrac } from "./inchText";
import { solidsOverlap } from "./solids";

export type SpanLoad = "person" | "shelf" | "surface" | "light";

export type SpanFinding = {
  panelId: string;
  name: string;
  span: number;
  thick: number;
  allow: number;
  load: SpanLoad;
  message: string;
  suggestion: string;
};

/** A span passes up to this much over its allowed length (I7 reads the same tolerance). */
export const SPAN_TOL = 1.1;
const TOL = SPAN_TOL;
/** How far a frame may hang below the deck above before it is in the sleeper. */
const FRAME = 8;
/** A shelf bay still has to hold something after an apron. */
const BAY = 6;

const BEAMS: { depth: number; stock: string }[] = [
  { depth: 3.5, stock: "lumber-2x4-8" },
  { depth: 5.5, stock: "lumber-2x6-8" },
  { depth: 7.25, stock: "lumber-2x8-8" },
  { depth: 9.25, stock: "lumber-2x10-8" },
  { depth: 11.25, stock: "lumber-2x12-8" },
];

const APRONS: { depth: number; thick: number; stock: string }[] = [
  { depth: 1.5, thick: 0.75, stock: "lumber-1x2-8" },
  { depth: 2.5, thick: 0.75, stock: "lumber-1x3-8" },
  { depth: 3.5, thick: 1.5, stock: "lumber-2x4-8" },
  { depth: 5.5, thick: 1.5, stock: "lumber-2x6-8" },
];

type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };

export function allowSpanIn(thick: number, load: SpanLoad): number {
  return Math.round(allowBeam(thick, load) * 10) / 10;
}

/** Beam capacity. No 5-foot cap — a deeper rail spans to the posts instead of growing a leg in the bed. */
function allowBeam(thick: number, load: SpanLoad): number {
  const t = Math.max(0.15, thick);
  const k = load === "person" ? 26 : load === "shelf" || load === "surface" ? 42 : 58;
  return Math.min(load === "person" ? 144 : 168, k * Math.pow(t, 0.8));
}

function beamFor(span: number, load: SpanLoad, room: number): { depth: number; stock: string } | null {
  return BEAMS.find((b) => b.depth <= room + 0.05 && allowBeam(b.depth, load) >= span) ?? null;
}

function thickLabel(t: number): string {
  const known: [number, string][] = [
    [0.25, "¼"],
    [0.375, "⅜"],
    [0.5, "½"],
    [0.75, "¾"],
    [1, "1"],
    [1.5, "1½"],
    [2.5, "2½"],
    [3.5, "3½"],
    [5.5, "5½"],
    [7.25, "7¼"],
    [9.25, "9¼"],
    [11.25, "11¼"],
  ];
  for (const [n, s] of known) if (Math.abs(t - n) < 0.06) return `${s}″`;
  return `${Math.round(t * 10) / 10}″`;
}

function loadOf(project: YardProject, panel: Panel): SpanLoad {
  const blob = `${panel.name} ${project.name} ${project.prompt}`.toLowerCase();
  if (panel.type === "deck") return "person";
  if (/seat|bench/.test(panel.name.toLowerCase())) return "person";
  if (/bunk|loft bed|platform bed|daybed|mattress/.test(blob) && /deck|bunk|platform|seat/.test(panel.name.toLowerCase())) {
    return "person";
  }
  if (panel.type === "shelf" || panel.type === "bottom" || /shelf/.test(panel.name.toLowerCase())) return "shelf";
  // A table, desk or counter top carries its own use (dishes, a monitor, elbows), not a shelf of books.
  if (panel.type === "counter" || panel.type === "top" || /desktop|\btop\b|counter/.test(panel.name.toLowerCase())) {
    return surfaceUse(project) ? "surface" : "shelf";
  }
  return "light";
}

function isFlatPlate(panel: Panel): boolean {
  // A support carries the plate; a roof carries only itself.
  if (panel.name.startsWith("Support ") || /\broof\b/i.test(panel.name)) return false;
  if (!["shelf", "deck", "counter", "top", "bottom"].includes(panel.type)) return false;
  const { width: w, height: h, depth: d } = panel.size;
  const thick = Math.min(w, h, d);
  if (thick > 2 || thick < 0.15) return false;
  return Math.abs(h - thick) < 0.08;
}

function overlap(a0: number, a1: number, b0: number, b1: number) {
  return Math.min(a1, b1) - Math.max(a0, b0);
}

/**
 * A board bears a plate when its top lands under the plate, or when it passes through
 * the plate (a cubby divider). shelfSpan uses this same test.
 */
export function bearsPlate(plate: Panel, q: Panel): boolean {
  const top = q.position.y + q.size.height;
  if (Math.abs(top - plate.position.y) <= 0.35) return true;
  return q.position.y < plate.position.y - 0.1 && top > plate.position.y + plate.size.height + 0.1;
}

/** The volume a person actually uses. Support is not allowed in it. */
function usableBoxes(panels: Panel[], project: YardProject): Box[] {
  const boxes: Box[] = [];
  for (const p of panels) {
    if (!isFlatPlate(p) || loadOf(project, p) !== "person") continue;
    const inset = 2;
    const x0 = p.position.x + inset;
    const x1 = p.position.x + p.size.width - inset;
    const z0 = p.position.z + inset;
    const z1 = p.position.z + p.size.depth - inset;
    if (x1 - x0 < 8 || z1 - z0 < 8) continue;
    const top = p.position.y + p.size.height;
    let y1 = top + 36;
    for (const q of panels) {
      if (q === p || !isFlatPlate(q) || q.position.y < top + 4) continue;
      const ox = overlap(x0, x1, q.position.x, q.position.x + q.size.width);
      const oz = overlap(z0, z1, q.position.z, q.position.z + q.size.depth);
      if (ox > 6 && oz > 6) y1 = Math.min(y1, q.position.y - FRAME);
    }
    if (y1 > top + 4) boxes.push({ x0, x1, y0: top, y1, z0, z1 });
  }
  return boxes;
}

function hitsUse(x: number, y: number, z: number, w: number, h: number, d: number, boxes: Box[]) {
  return boxes.some(
    (b) =>
      x + w > b.x0 + 0.2 &&
      x < b.x1 - 0.2 &&
      y + h > b.y0 + 0.2 &&
      y < b.y1 - 0.2 &&
      z + d > b.z0 + 0.2 &&
      z < b.z1 - 0.2,
  );
}

function sectionOf(panel: Panel, panels: Panel[]): number {
  let t = panel.size.height;
  for (const q of panels) {
    if (!q.name.startsWith("Support apron") || !q.name.includes(`under ${panel.name}`)) continue;
    if (Math.abs(q.position.y + q.size.height - panel.position.y) > 0.25) continue;
    t = Math.max(t, q.size.height);
  }
  return t;
}

/**
 * Standing panels that carry this plate between its ends: a divider, partition, upright or center
 * support whose top is right under the plate and that runs across most of it. Centers along the span.
 */
export function bearingCenters(panel: Panel, panels: Panel[]): { at: number; panel: Panel }[] {
  const longX = panel.size.width >= panel.size.depth;
  const a0 = longX ? panel.position.x : panel.position.z;
  const a1 = a0 + (longX ? panel.size.width : panel.size.depth);
  const across = longX ? panel.size.depth : panel.size.width;
  const out: { at: number; panel: Panel }[] = [];
  for (const q of panels) {
    if (q === panel || q.type === "back" || isFlatPlate(q)) continue;
    const thin = longX ? q.size.width : q.size.depth;
    if (!bearsPlate(panel, q)) continue;
    const at = longX ? q.position.x + q.size.width / 2 : q.position.z + q.size.depth / 2;
    if (at <= a0 + 0.5 || at >= a1 - 0.5) continue;
    const ox = longX
      ? overlap(panel.position.z, panel.position.z + panel.size.depth, q.position.z, q.position.z + q.size.depth)
      : overlap(panel.position.x, panel.position.x + panel.size.width, q.position.x, q.position.x + q.size.width);
    if (ox < across * 0.5) continue;
    // A standing panel bears the plate; so does a slat or batten lying flat right across under it.
    const slat = q.size.height < 2 && thin <= 4 && ox >= across * 0.9;
    if (!slat && (thin > 2 || q.size.height < 2)) continue;
    out.push({ at, panel: q });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Gaps along the span between the plate's ends and the standing panels under it. */
function spanGaps(panel: Panel, panels: Panel[]): [number, number][] {
  const longX = panel.size.width >= panel.size.depth;
  const a0 = longX ? panel.position.x : panel.position.z;
  const a1 = a0 + (longX ? panel.size.width : panel.size.depth);
  const stops = [a0, ...bearingCenters(panel, panels).map((b) => b.at), a1];
  const gaps: [number, number][] = [];
  for (let i = 1; i < stops.length; i++) gaps.push([stops[i - 1], stops[i]]);
  return gaps;
}

/** Longest gap between supports already under this plate. */
function clearSpan(panel: Panel, panels: Panel[]): number {
  const longX = panel.size.width >= panel.size.depth;
  const span0 = Math.max(...spanGaps(panel, panels).map(([a, b]) => b - a));
  const across0 = longX ? panel.size.depth : panel.size.width;
  const c0 = longX ? panel.position.z : panel.position.x;
  const rails = panels.filter((q) => {
    if (q === panel || !q.name.startsWith("Support rail")) return false;
    const top = q.position.y + q.size.height;
    if (top < panel.position.y - 0.15 || q.position.y > panel.position.y + 0.15) return false;
    const ox = overlap(panel.position.x, panel.position.x + panel.size.width, q.position.x, q.position.x + q.size.width);
    const oz = overlap(panel.position.z, panel.position.z + panel.size.depth, q.position.z, q.position.z + q.size.depth);
    const along = longX ? ox : oz;
    return along > span0 * 0.5 && Math.min(ox, oz) > 0.4;
  });
  if (rails.length >= 2) {
    const mids = rails
      .map((q) => (longX ? q.position.z + q.size.depth / 2 : q.position.x + q.size.width / 2))
      .sort((a, b) => a - b);
    let across = Math.max(mids[0] - c0, c0 + across0 - mids[mids.length - 1]);
    for (let i = 1; i < mids.length; i++) across = Math.max(across, mids[i] - mids[i - 1]);
    return across;
  }
  return span0;
}

/** The real use of a top, from the build itself. */
function surfaceUse(project: YardProject): string | null {
  const hay = `${project.name} ${project.prompt ?? ""}`.toLowerCase();
  if (/\bdesk\b|workstation|writing/.test(hay)) return "Desk use (a monitor, a laptop, leaning elbows)";
  if (/workbench|island|counter|prep|butcher|potting/.test(hay)) return "Counter use (a cutting board, tools, leaning weight)";
  if (/table|nightstand|console|cart|sideboard|credenza|buffet|vanity|dresser/.test(hay)) return "Table use (dishes, a lamp, leaning elbows)";
  return null;
}

/** A top that sits on aprons along its edges: the aprons are the support under it. */
function restsOnAprons(panel: Panel, panels: Panel[]): boolean {
  return panels.some((q) => {
    if (q === panel || !/apron|stretcher|\brail\b/i.test(q.name)) return false;
    if (Math.abs(q.position.y + q.size.height - panel.position.y) > 0.3) return false;
    const ox = overlap(panel.position.x, panel.position.x + panel.size.width, q.position.x, q.position.x + q.size.width);
    const oz = overlap(panel.position.z, panel.position.z + panel.size.depth, q.position.z, q.position.z + q.size.depth);
    return ox > 0.2 && oz > 0.2;
  });
}

/**
 * The purpose the builder already wrote onto the build ("Sized for books", "Made for LP records",
 * "— sized for comics"). Null when this build was not sized for a stored thing.
 */
function sizedFor(project: YardProject): string | null {
  for (const n of project.notes ?? []) {
    const m = n.match(/(?:^Sized for |^Made for |— sized for )([^:.,\n]+)/i);
    if (m) return m[1].trim();
  }
  return null;
}

/**
 * The user's own book words: books, cookbook, textbook, bookcase, bookshelf, novels, paperbacks, manga.
 * "notebook" is a laptop, "bookend" and "bookmark" are not stored books.
 */
const BOOK_TALK = /\b(?:(?!note)\w*book(?:s|cases?|shel(?:f|ves))?|novels?|paperbacks?|manga)\b/i;

/**
 * A build carries books when it was sized for books, or (with no purpose note) is a bookcase or the
 * user said books for it (cookbook shelf, desk with a bookshelf). A build sized for another stored
 * thing (records, shoes, towels) does not. Every other class gets the plain load reason.
 */
function buildCarriesBooks(project: YardProject): boolean {
  const held = sizedFor(project);
  if (held) return /\bbooks?\b/i.test(held);
  return project.fitted?.program === "bookcase" || BOOK_TALK.test(project.prompt ?? "");
}

/** Open shelf, the top, or a drawer-bay plate — the role already on the part. */
function spanPlateRole(panel: Panel): "open-shelf" | "top" | "drawer-bay" {
  if (/drawer\s*bay/i.test(panel.name)) return "drawer-bay";
  if ((panel.type === "top" || panel.type === "counter") && !/\bshelf\b/i.test(panel.name)) return "top";
  if (panel.type === "shelf" || /\bshelf\b/i.test(panel.name)) return "open-shelf";
  return "top";
}

/** Parenthetical in the center-divider span note. Book builds keep the books wording. */
export function dividerSpanCause(project: YardProject, limit: string): string {
  return buildCarriesBooks(project) ? `books want about ${limit}"` : `a loaded shelf wants about ${limit}"`;
}

/** A top or drawer-bay plate, in the part's own words. "Top" reads as "The top"; "Board 1" stays "Board 1". */
function partItself(panel: Panel): string {
  return /\d/.test(panel.name) ? panel.name : `The ${panel.name.toLowerCase()}`;
}

/** Who the span warning names. Numbers stay with the load; only this reason follows the part. */
function shelfLoadWho(project: YardProject, panel: Panel): string {
  if (buildCarriesBooks(project)) return "A shelf of books";
  const role = spanPlateRole(panel);
  if (role === "open-shelf") return "A shelf under load";
  return partItself(panel);
}

function say(project: YardProject, panel: Panel, span: number, thick: number, allow: number, load: SpanLoad): Pick<SpanFinding, "message" | "suggestion"> {
  const who = load === "person" ? "A person" : load === "shelf" ? shelfLoadWho(project, panel) : load === "surface" ? surfaceUse(project) ?? "Everyday use on the top" : "A light load";
  return {
    message: `${panel.name} spans ${Math.round(span)}″ on ${thickLabel(thick)} stock. ${who} wants that thickness held about every ${Math.round(allow)}″.`,
    suggestion: "Add support. It stays under the surface and out of the space you use. Shop rule of thumb — not an engineer's stamp.",
  };
}

export function spanFindings(project: YardProject): SpanFinding[] {
  const out: SpanFinding[] = [];
  for (const panel of project.panels) {
    if (!isFlatPlate(panel)) continue;
    // A plate lying on the floor is carried along its whole length.
    if (panel.position.y < 0.3) continue;
    const load = loadOf(project, panel);
    if (panel.outline === "right-triangle" && hasNosing(project.panels, panel)) continue;
    const span = clearSpan(panel, project.panels);
    const thick = sectionOf(panel, project.panels);
    const allow = allowSpanIn(thick, load);
    if (span <= allow * TOL || span < 12) continue;
    if (load === "surface" && restsOnAprons(panel, project.panels)) continue;
    const text = say(project, panel, span, thick, allow, load);
    out.push({ panelId: panel.id, name: panel.name, span, thick, allow, load, ...text });
  }
  out.sort((a, b) => b.span / b.allow - a.span / a.allow);
  return out;
}

/** The span sentence the banner and a build's notes share. Null when nothing is over its limit. */
export function spanWarningNote(project: YardProject): string | null {
  const findings = spanFindings(project);
  if (!findings.length) return null;
  const extra = findings.length > 1 ? ` ${findings.length - 1} more span${findings.length > 2 ? "s are" : " is"} over the limit.` : "";
  return findings[0].message + extra;
}

export function stampSpanOffer(project: YardProject): YardProject {
  if (project.supportOffer?.included) return project;
  const reason = spanWarningNote(project);
  if (!reason) return project;
  return {
    ...project,
    supportOffer: {
      needed: true,
      included: false,
      kind: "span",
      reason,
    },
  };
}

function pushPanel(
  panels: Panel[],
  type: Panel["type"],
  name: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  materialId: string,
) {
  panels.push({
    id: createId(type.slice(0, 2)),
    type,
    name,
    position: { x, y, z },
    size: { width: w, height: h, depth: d },
    materialId,
  });
}

function plateBelow(panels: Panel[], panel: Panel): number {
  let base = 0;
  for (const q of panels) {
    if (q === panel || q.name.startsWith("Support ")) continue;
    const top = q.position.y + q.size.height;
    if (top >= panel.position.y - 0.1) continue;
    const ox = overlap(panel.position.x, panel.position.x + panel.size.width, q.position.x, q.position.x + q.size.width);
    const oz = overlap(panel.position.z, panel.position.z + panel.size.depth, q.position.z, q.position.z + q.size.depth);
    if (ox > 4 && oz > 4 && top > base) base = top;
  }
  return base;
}

/** Rails under a deck or seat. Ends land on a head and foot rail, which land on the posts. Nothing rises into the bed. */
function supportPerson(panels: Panel[], panel: Panel, boxes: Box[]) {
  const longX = panel.size.width >= panel.size.depth;
  const span = longX ? panel.size.width : panel.size.depth;
  const across = longX ? panel.size.depth : panel.size.width;
  const room = panel.position.y - 0.5;
  const beam = beamFor(span, "person", room);
  if (!beam) return;
  const allow = allowSpanIn(panel.size.height, "person");
  const spaces = Math.max(1, Math.ceil(across / (allow * TOL)));
  const endT = 1.5;
  const y = panel.position.y - beam.depth;
  if (y < 0) return;
  const ends = [0, span - endT];
  const placed: { x: number; y: number; z: number; w: number; h: number; d: number }[] = [];
  for (const along of ends) {
    const piece = longX
      ? { x: panel.position.x + along, y, z: panel.position.z, w: endT, h: beam.depth, d: across }
      : { x: panel.position.x, y, z: panel.position.z + along, w: across, h: beam.depth, d: endT };
    if (hitsUse(piece.x, piece.y, piece.z, piece.w, piece.h, piece.d, boxes)) return;
    placed.push(piece);
  }
  const count = spaces + 1;
  const run = span - endT * 2;
  if (run < 6) return;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const alongShort = t * Math.max(0, across - 1.5);
    const piece = longX
      ? { x: panel.position.x + endT, y, z: panel.position.z + alongShort, w: run, h: beam.depth, d: 1.5 }
      : { x: panel.position.x + alongShort, y, z: panel.position.z + endT, w: 1.5, h: beam.depth, d: run };
    if (hitsUse(piece.x, piece.y, piece.z, piece.w, piece.h, piece.d, boxes)) return;
    placed.push(piece);
  }
  for (const piece of placed) {
    pushPanel(panels, "rail", `Support rail under ${panel.name}`, piece.x, piece.y, piece.z, piece.w, piece.h, piece.d, beam.stock);
  }
}

/** An apron under the edge deepens the shelf. It does not stand up through the bay. */
function supportShelf(panels: Panel[], panel: Panel, project: YardProject, boxes: Box[], allow = Infinity) {
  const longX = panel.size.width >= panel.size.depth;
  const span = longX ? panel.size.width : panel.size.depth;
  const load = loadOf(project, panel);
  const base = plateBelow(panels, panel);
  const gap = panel.position.y - base;
  const need = base > 0 ? BAY : 1;
  const apron = APRONS.find((a) => a.depth <= gap - need && allowBeam(a.depth, load) >= span);
  if (!apron) {
    // No room for an apron: a centre upright from the plate (or floor) below, stacking floor to top across every long shelf.
    const T = Math.min(0.75, panel.size.height);
    const n = Math.max(2, Math.ceil(span / allow));
    for (let i = 1; i < n; i++) {
      const at = (span * i) / n - T / 2;
      const u = longX
        ? { x: panel.position.x + at, z: panel.position.z, w: T, d: panel.size.depth }
        : { x: panel.position.x, z: panel.position.z + at, w: panel.size.width, d: T };
      if (gap < 1 || hitsUse(u.x, base, u.z, u.w, gap, u.d, boxes)) return;
      pushPanel(panels, "divider", `Support upright ${i} under ${panel.name}`, u.x, base, u.z, u.w, gap, u.d, panel.materialId);
    }
    return;
  }
  const y = panel.position.y - apron.depth;
  const piece = longX
    ? {
        x: panel.position.x,
        y,
        z: panel.position.z + Math.max(0, panel.size.depth - apron.thick),
        w: span,
        h: apron.depth,
        d: Math.min(apron.thick, panel.size.depth),
      }
    : {
        x: panel.position.x + Math.max(0, panel.size.width - apron.thick),
        y,
        z: panel.position.z,
        w: Math.min(apron.thick, panel.size.width),
        h: apron.depth,
        d: span,
      };
  if (hitsUse(piece.x, piece.y, piece.z, piece.w, piece.h, piece.d, boxes)) return;
  pushPanel(panels, "rail", `Support apron under ${panel.name}`, piece.x, piece.y, piece.z, piece.w, piece.h, piece.d, apron.stock);
}

/** A triangle shelf's free edge is its hypotenuse: a nosing on edge under it carries the books. */
const hasNosing = (panels: Panel[], panel: Panel) => panels.some((q) => q.name === `Support nosing under ${panel.name}`);

/**
 * Triangle corner shelf: a 1x3 nosing on edge just inside the front (hypotenuse), ends cut to meet both walls,
 * plus a mid cleat on each wall under the shelf. Every piece meets the shelf and a wall panel; nothing dangles.
 */
function supportTriangle(panels: Panel[], panel: Panel, materialOf: (n: string) => string) {
  const { x: x0, y, z: z0 } = panel.position;
  const { width: w, depth: d } = panel.size;
  const L = Math.hypot(w, d);
  const T = 0.75, H = 2.5, inset = T / 2 + 0.125;
  const k = 1 - (inset * L) / (w * d);
  if (k <= 0.5) return;
  // Square-cut ends: shorten so both back corners stop at the wall faces (no cut into the wall panels).
  const len = k * L - T * (d / w + w / d) / 2 - 0.125;
  const cx = x0 + (k * w) / 2, cz = z0 + (k * d) / 2;
  panels.push({ id: createId("ra"), type: "rail", name: `Support nosing under ${panel.name}`, position: { x: cx - len / 2, y: y - H, z: cz - T / 2 }, size: { width: len, height: H, depth: T }, yaw: Math.atan2(d, w), materialId: materialOf("1x3") });
  // Mid wall cleats: one along each wall, centred on the shelf's wall edge, tucked under it.
  const cleat = 1.5;
  pushPanel(panels, "rail", `Support cleat A under ${panel.name}`, x0 + w * 0.25, y - cleat, z0, w * 0.4, cleat, T, materialOf("1x2"));
  pushPanel(panels, "rail", `Support cleat B under ${panel.name}`, x0, y - cleat, z0 + T + d * 0.25, T, cleat, d * 0.4, materialOf("1x2"));
}

export function withSupports(project: YardProject): YardProject {
  const before = spanFindings(project);
  if (!before.length) {
    return {
      ...project,
      supportOffer: { needed: false, included: true, kind: "span", reason: "Nothing is over its span." },
    };
  }
  const panels = project.panels.map((p) => ({ ...p, position: { ...p.position }, size: { ...p.size } }));
  const boxes = usableBoxes(panels, project);
  const targets = new Set(before.map((f) => f.panelId));
  for (const panel of [...panels]) {
    if (!targets.has(panel.id)) continue;
    const allow = before.find((f) => f.panelId === panel.id)!.allow;
    if (panel.outline === "right-triangle") supportTriangle(panels, panel, (n) => `lumber-${n}-8`);
    else if (loadOf(project, panel) === "person") supportPerson(panels, panel, boxes);
    else supportShelf(panels, panel, project, boxes, allow);
  }
  const added = panels.length - project.panels.length;
  const next: YardProject = {
    ...project,
    panels,
    notes: added
      ? [...project.notes, "Support is under the spans, clear of the space you use. Shop rule of thumb — not an engineer's stamp."]
      : project.notes,
  };
  const left = spanFindings(next);
  const extra = left.length > 1 ? ` ${left.length - 1} more still over.` : "";
  return {
    ...next,
    supportOffer: {
      needed: left.length > 0,
      included: true,
      kind: "span",
      reason: left.length
        ? `${left[0].message}${extra} ${added ? "What fits without blocking the use is in." : "Nothing fits without blocking the use."}`
        : "Support is in, under the surface. The space you use is clear.",
    },
  };
}

/** "no middle leg", "no center support", "without a center leg": the user wants it open underneath. */
export function wantsOpenSpan(prompt: string): boolean {
  return /\b(?:no|without(?: an?)?)\s+(?:middle|center|centre|mid)\s*-?\s*(?:legs?|supports?|posts?|dividers?|braces?)\b/i.test(prompt || "");
}

function drawerNear(panels: Panel[], x0: number, x1: number, y0: number, y1: number): boolean {
  return panels.some(
    (q) =>
      /drawer/i.test(q.name) &&
      overlap(x0, x1, q.position.x, q.position.x + q.size.width) > -0.5 &&
      overlap(y0, y1, q.position.y, q.position.y + q.size.height) > 0,
  );
}

/** Keep a new support off the parts beside it. 1/8" is the cut-list grid and clears I26's 1/32". */
const FOOT_GAP = 0.125;

function subtractRanges(span: [number, number], blocks: [number, number][]): [number, number][] {
  let free: [number, number][] = [span];
  for (const [b0, b1] of blocks) {
    const next: [number, number][] = [];
    for (const [a0, a1] of free) {
      if (b1 <= a0 || b0 >= a1) {
        next.push([a0, a1]);
        continue;
      }
      if (b0 - a0 > 0.5) next.push([a0, b0]);
      if (a1 - b1 > 0.5) next.push([b1, a1]);
    }
    free = next;
  }
  return free;
}

/**
 * The longest run under the plate that does not share solid space with another part.
 * A support 2" or taller has to cover half the plate; a shorter one has to cover nine tenths (a slat the span check counts).
 */
function supportFoot(
  panels: Panel[],
  plate: Panel,
  longX: boolean,
  span0: number,
  span1: number,
  y0: number,
  y1: number,
): { at: number; len: number } | null {
  const across0 = longX ? plate.position.z : plate.position.x;
  const across = longX ? plate.size.depth : plate.size.width;
  const h = y1 - y0;
  if (h < 1) return null;
  const need = (h >= 2 ? 0.5 : 0.9) * across;
  const blocks: [number, number][] = [];
  for (const q of panels) {
    if (q === plate) continue;
    if (overlap(y0, y1, q.position.y, q.position.y + q.size.height) <= 1 / 32) continue;
    const spanOv = longX
      ? overlap(span0, span1, q.position.x, q.position.x + q.size.width)
      : overlap(span0, span1, q.position.z, q.position.z + q.size.depth);
    if (spanOv <= 1 / 32) continue;
    const b0 = (longX ? q.position.z : q.position.x) - FOOT_GAP;
    const b1 = (longX ? q.position.z + q.size.depth : q.position.x + q.size.width) + FOOT_GAP;
    blocks.push([b0, b1]);
  }
  const snapUp = (n: number) => Math.ceil((n - 1e-6) * 8) / 8;
  const snapDown = (n: number) => Math.floor((n + 1e-6) * 8) / 8;
  let best: { at: number; len: number } | null = null;
  for (const [a0, a1] of subtractRanges([across0, across0 + across], blocks)) {
    const at = snapUp(Math.max(a0, across0));
    const end = snapDown(Math.min(a1, across0 + across));
    const len = Math.round((end - at) * 8) / 8;
    if (len + 1e-6 < need || len < 2) continue;
    if (!best || len > best.len) best = { at, len };
  }
  return best;
}

function placeUnderPlate(panels: Panel[], project: YardProject, plate: Panel, allow: number): number {
  const longX = plate.size.width >= plate.size.depth;
  const t = Math.max(0.5, Math.min(1.5, plate.size.height));
  const boxes = usableBoxes(panels, project);
  const end0 = longX ? plate.position.x : plate.position.z;
  const end1 = end0 + (longX ? plate.size.width : plate.size.depth);
  let count = 0;
  for (const [a, b] of spanGaps(plate, panels)) {
    const len = b - a;
    if (len <= allow * TOL) continue;
    const k = Math.ceil(len / allow);
    for (let i = 1; i < k; i++) {
      const at = a + (len * i) / k;
      if (at <= end0 + 0.5 || at >= end1 - 0.5) continue;
      const y1 = plate.position.y;
      const y0 = plateBelow(panels, plate);
      // Only a support that stands on the floor. One that stands on a shelf has to wait for that shelf, and the
      // floor step would name it first (I14). A triangle shelf keeps the span warning it already carries.
      if (y0 > 0.3 || plate.outline) continue;
      const h = y1 - y0;
      if (h < 1) continue;
      const along0 = Math.round((at - t / 2) * 8) / 8;
      const along1 = along0 + t;
      const foot = supportFoot(panels, plate, longX, along0, along1, y0, y1);
      if (!foot) continue;
      const piece = longX
        ? { x: along0, y: y0, z: foot.at, w: t, h, d: foot.len }
        : { x: foot.at, y: y0, z: along0, w: foot.len, h, d: t };
      if (hitsUse(piece.x, piece.y, piece.z, piece.w, piece.h, piece.d, boxes)) continue;
      if (drawerNear(panels, piece.x, piece.x + piece.w, piece.y, piece.y + piece.h)) continue;
      const draft: Panel = {
        id: "pending",
        type: "divider",
        name: "pending",
        position: { x: piece.x, y: piece.y, z: piece.z },
        size: { width: piece.w, height: piece.h, depth: piece.d },
        materialId: plate.materialId,
      };
      if (panels.some((q) => solidsOverlap(draft, q, 1 / 32))) continue;
      const n = panels.filter((p) => p.name.startsWith("Center support")).length + 1;
      // A cleat, not a divider: the divider step stands on the bottom, and this support has to be on the floor first.
      pushPanel(panels, "cleat", `Center support ${n}`, piece.x, piece.y, piece.z, piece.w, piece.h, piece.d, plate.materialId);
      count++;
    }
  }
  return count;
}

/** Split S: only a raised bottom carried by a toe kick that stands on the floor, in stock at least 1/2" thick. */
function onFloorKick(panels: Panel[], plate: Panel, primary?: string): boolean {
  if (plate.size.height < 0.5 - 1e-6) return false;
  // Split S: an oversize plate on a second stock (a 4x10 bottom on a 1/2" build) nests its cleat on a sheet Buy never counts.
  if (primary && plate.materialId !== primary) return false;
  return panels.some(
    (k) =>
      k !== plate &&
      /kick/i.test(k.name) &&
      k.materialId === plate.materialId &&
      k.position.y <= 0.3 &&
      Math.abs(k.position.y + k.size.height - plate.position.y) < 0.05 &&
      overlap(plate.position.x, plate.position.x + plate.size.width, k.position.x, k.position.x + k.size.width) > 4,
  );
}

/**
 * Every horizontal the span check still flags (a shelf, a bottom, a top) gets a center support under it.
 * The support is a real panel: the cut list, Buy and the steps read the same model. A seat is already
 * handled above. "no middle leg" stays open.
 */
export function supportClearSpans(project: YardProject, prompt = ""): YardProject {
  if (!project.panels.length || project.pocket || project.windowPkg || project.refused || wantsOpenSpan(prompt)) return project;
  if (!spanFindings(project).some((f) => f.load !== "person")) return project;
  const panels = project.panels.map((p) => ({ ...p, position: { ...p.position }, size: { ...p.size } }));
  const skipped = new Set<string>();
  let added = 0;
  for (let guard = 0; guard < 12; guard++) {
    const findings = spanFindings({ ...project, panels }).filter((f) => f.load !== "person" && !skipped.has(f.panelId));
    const hit = findings.find((f) => {
      const plate = panels.find((p) => p.id === f.panelId);
      return !!plate && !plate.outline && plateBelow(panels, plate) <= 0.3 && onFloorKick(panels, plate, project.primaryMaterialId);
    });
    if (!hit) break;
    const plate = panels.find((p) => p.id === hit.panelId)!;
    const before = panels.length;
    if (!placeUnderPlate(panels, project, plate, hit.allow)) {
      skipped.add(plate.id);
      continue;
    }
    const again = spanFindings({ ...project, panels }).find((f) => f.panelId === plate.id);
    if (again && again.span > hit.span - 0.5) {
      panels.splice(before);
      skipped.add(plate.id);
      continue;
    }
    added += panels.length - before;
  }
  if (!added) return project;
  return { ...project, panels };
}

/**
 * Universal span rule. A seat (or a loaded top over closed storage) that spans farther than its stock
 * holds gets a center support under it — so no clear span is over the limit. Same model: the support
 * is a panel, so the render, cut list, Buy (screws from joints), steps and PDF all carry it.
 * "no middle leg" keeps it open: middle dividers under a seat come out and the span warning stays.
 */
export function autoSupportSpans(project: YardProject, prompt: string): YardProject {
  if (!project.panels.length || project.pocket || project.windowPkg) return project;
  const findings = spanFindings(project);
  const seatLike = (p: Panel) => loadOf(project, p) === "person";
  if (wantsOpenSpan(prompt)) {
    const plates = project.panels.filter((p) => isFlatPlate(p) && seatLike(p) && p.position.y >= 0.3);
    const drop = new Set<Panel>();
    for (const plate of plates) for (const b of bearingCenters(plate, project.panels)) if (b.panel.type === "divider") drop.add(b.panel);
    if (!drop.size && !findings.some((f) => f.load === "person")) return project;
    const panels = project.panels.filter((p) => !drop.has(p));
    const next = { ...project, panels };
    const left = spanFindings(next).filter((f) => f.load === "person");
    const note = left.length
      ? `Open underneath, as asked — the ${left[0].name.toLowerCase()} spans ${inchFrac(left[0].span)}" with no middle support. A 1 1/2" thick seat or a deep apron under its back edge keeps it from sagging.`
      : "Open underneath, as asked.";
    const notes = drop.size
      ? project.notes
          .filter((n) => !/divider/i.test(n))
          .map((n) => n.replace(/\bwith \d+ (open )?(shoe )?bays\b/i, "with one open bay"))
      : project.notes;
    return { ...next, notes: [...notes, note] };
  }
  if (!findings.length) return project;
  const panels = project.panels.map((p) => ({ ...p, position: { ...p.position }, size: { ...p.size } }));
  const boxes = usableBoxes(panels, project);
  const added: string[] = [];
  for (const f of findings) {
    const plate = panels.find((p) => p.id === f.panelId);
    if (!plate) continue;
    const person = f.load === "person";
    const loadedTop = (plate.type === "top" || plate.type === "counter") && plateBelow(panels, plate) > 0.3;
    if (!person && !loadedTop) continue;
    const longX = plate.size.width >= plate.size.depth;
    const t = Math.max(0.5, Math.min(1.5, plate.size.height));
    const limit = f.allow;
    let count = 0;
    let worst = 0;
    for (const [a, b] of spanGaps(plate, panels)) {
      const len = b - a;
      if (len <= limit * TOL) {
        worst = Math.max(worst, len);
        continue;
      }
      const k = Math.ceil(len / limit);
      worst = Math.max(worst, len / k);
      for (let i = 1; i < k; i++) {
        const at = a + (len * i) / k;
        // Stand it on whatever is under the plate (floor or a shelf), and carry a shelf down to the floor too.
        let top = plate.position.y;
        let carrier: Panel = plate;
        while (top > 0.3) {
          const base = plateBelow(panels, carrier);
          const h = top - base;
          if (h < 1) break;
          const piece = longX
            ? { x: at - t / 2, y: base, z: carrier.position.z, w: t, h, d: carrier.size.depth }
            : { x: carrier.position.x, y: base, z: at - t / 2, w: carrier.size.width, h, d: t };
          // A shelf's front rail hangs under its front edge: the support stops at the rail's back face (I26).
          const rail = longX && panels.find((q) => /^Front rail\b/.test(q.name) && q.position.z > piece.z + 1 &&
            overlap(piece.x, piece.x + piece.w, q.position.x, q.position.x + q.size.width) > 0 && overlap(piece.y, piece.y + piece.h, q.position.y, q.position.y + q.size.height) > 0.02);
          if (rail) piece.d = Math.min(piece.d, rail.position.z - piece.z);
          if (hitsUse(piece.x, piece.y, piece.z, piece.w, piece.h, piece.d, boxes)) break;
          if (drawerNear(panels, piece.x, piece.x + piece.w, piece.y, piece.y + piece.h)) break;
          pushPanel(panels, "divider", `Center support ${added.length + 1}`, piece.x, piece.y, piece.z, piece.w, piece.h, piece.d, plate.materialId);
          added.push(plate.name);
          count++;
          if (base <= 0.3) break;
          const next = panels.find((q) => q !== carrier && isFlatPlate(q) && Math.abs(q.position.y + q.size.height - base) < 0.05 &&
            overlap(piece.x, piece.x + piece.w, q.position.x, q.position.x + q.size.width) > 0 &&
            overlap(piece.z, piece.z + piece.d, q.position.z, q.position.z + q.size.depth) > 0);
          if (!next) break;
          carrier = next;
          top = next.position.y;
        }
      }
    }
    if (count) {
      project = {
        ...project,
        notes: [
          ...project.notes,
          `Center support under the ${plate.name.toLowerCase()}: ${inchFrac(f.span)}" is a long reach for ${thickLabel(f.thick).replace("″", '"')} stock (${person ? "a person" : "a loaded top"} wants it held about every ${Math.round(limit)}"), so ${count === 1 ? "a support stands" : `${count} supports stand`} under it and every span is ${inchFrac(worst)}" or less. Type "no middle leg" to leave it open.`,
        ],
      };
    }
  }
  if (!added.length) return project;
  return { ...project, panels };
}
