/**
 * Joints read from the model itself — the screws Buy asks for come from these, per joint type.
 *
 * Panels: two parts whose boxes touch (or are let in up to 1") on one axis and overlap on the other
 * two make one joint. So does a bury: the boxes overlap more than an inch on every axis (a rail or
 * stretcher inside a leg). The same screw rule covers both. Edge-to-face butt joints take a screw
 * every 8" of joint, at least 2; face-to-face glue-ups take a screw per 64 sq in, at least 2; a thin
 * back takes a screw every 8" of its edge.
 * Doors, drawers, glass and mirrors hang on their own hardware; shelves on pins take no screws.
 *
 * Sticks: members meet at welded ends. Every member past the first at a node is one joint, 2 screws
 * on lumber and boards (one screw lets the joint spin), 1 on thin stock.
 */
import { getCatalogItem } from "./catalog";
import { isBoughtHardwareName } from "./boughtHardware";
import { panelWorldCorners } from "./geometry";
import { solidsOverlap } from "./solids";
import type { Panel, YardInstance } from "./types";

export type JointKind = "butt" | "face" | "back" | "frame";
export type ModelJoint = { a: string; b: string; kind: JointKind; screws: number };

/** Deeper than this on every axis, the parts are buried in each other, not meeting on a face. */
export const EMBED_IN = 1;

/** True when every axis overlaps by more than an inch. `gaps` are positive when the boxes are apart. */
export function embeddedGaps(gaps: readonly number[]): boolean {
  return gaps.length === 3 && gaps.every((g) => g < -EMBED_IN);
}

/** A box that is the part. A polygon, a strut or a cone is a shape drawn inside a larger box. */
export function plainBox(p: Panel): boolean {
  return !p.polygon && !p.strut && !p.form;
}

const HARDWARE_TYPES = new Set(["door", "drawer", "glass_panel", "mirror"]);

/** A sliding door and the parts of its leaf hang in a track. They are not screwed to the box. */
function hangsInTrack(p: Panel, all: Panel[]): boolean {
  if (/sliding/i.test(p.name)) return true;
  const id = p.leaf?.id;
  return !!id && all.some((q) => q.name === "Sliding door" && q.leaf?.id === id);
}

type Box = { min: [number, number, number]; max: [number, number, number] };

function boxOf(p: Panel): Box {
  const c = panelWorldCorners(p);
  return {
    min: [Math.min(...c.map((q) => q.x)), Math.min(...c.map((q) => q.y)), Math.min(...c.map((q) => q.z))],
    max: [Math.max(...c.map((q) => q.x)), Math.max(...c.map((q) => q.y)), Math.max(...c.map((q) => q.z))],
  };
}

export function panelStockThickness(p: Panel) {
  const it = getCatalogItem(p.materialId);
  return it?.dims.thickness ?? it?.dims.height ?? 0.75;
}

function thinnest(p: Panel) {
  return Math.min(p.size.width, p.size.height, p.size.depth);
}

/** A collar bored onto an axle is glued to the axle, never screwed to what it sits against. */
const isAxleCollar = (p: Panel) => /^collar(?: \d+)?$/i.test(p.name) && !!p.polygon?.holes?.length;

/** The same longest axes and a thinnest axis in common: the two boxes lie the same way. */
function sameLay(A: Box, B: Box): boolean {
  const ext = (b: Box) => [0, 1, 2].map((k) => b.max[k] - b.min[k]);
  const ea = ext(A), eb = ext(B);
  const longest = (e: number[]) => [0, 1, 2].filter((k) => e[k] >= Math.max(...e) - 0.01).join();
  const thin = (e: number[]) => [0, 1, 2].filter((k) => e[k] <= Math.min(...e) + 0.01);
  return longest(ea) === longest(eb) && thin(ea).some((k) => thin(eb).includes(k));
}

/** Joints between panels. `noScrew(a, b)` marks pairs held some other way (shelf pins). */
export function panelJoints(panels: Panel[], noScrew: (a: Panel, b: Panel) => boolean = () => false): ModelJoint[] {
  const parts = panels.filter((p) => !HARDWARE_TYPES.has(p.type) && !isBoughtHardwareName(p.name) && !hangsInTrack(p, panels) && !/^Foot \d+$/.test(p.name) && !/^Stand leg \d+$/.test(p.name) && !/drawer front|false front/i.test(p.name) && thinnest(p) > 0.1);
  const boxes = parts.map(boxOf);
  const out: ModelJoint[] = [];
  const tol = 0.07;
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      const A = boxes[i], B = boxes[j];
      // Positive = clear gap, negative = overlap length on that axis.
      const gaps = [0, 1, 2].map((k) => Math.max(A.min[k], B.min[k]) - Math.min(A.max[k], B.max[k]));
      // A bury (overlap deeper than an inch on every axis) is the same joint as a face.
      // A shaped part's box is not its wood, so only plain boxes bury.
      // Two parts that lie the same way (same long axis, a thin axis in common) and overlap that deep are one
      // drawn through the other, not a rail in a leg. A declared joint (a lap, a miter) is cut and held its own way.
      const declaredPair =
        parts[i].joints?.some((x) => x.with === parts[j].id) || parts[j].joints?.some((x) => x.with === parts[i].id);
      const embedded =
        plainBox(parts[i]) && plainBox(parts[j]) && embeddedGaps(gaps) && !declaredPair && !sameLay(A, B);
      // Contact axis: the one with the least overlap. Touching (gap ≈ 0) or let in up to 1".
      const axis = gaps.indexOf(Math.max(...gaps));
      const g = gaps[axis];
      if (!embedded && (g > tol || g < -EMBED_IN)) continue;
      const others = [0, 1, 2].filter((k) => k !== axis).map((k) => -gaps[k]);
      if (others.some((o) => o < 0.25)) continue;
      const declared =
        parts[i].joints?.some((x) => x.with === parts[j].id) || parts[j].joints?.some((x) => x.with === parts[i].id);
      // A shallow clip (more than 0.8" and not a bury) is a joint only when the model declares it.
      if (!embedded && g < -tol && !declared && g < -0.8) continue;
      // A span divider in a shelf notch does not share solid wood, so it is not a screw joint.
      const dividerHere = /^Center divider\b/.test(parts[i].name) || /^Center divider\b/.test(parts[j].name);
      if (dividerHere && (parts[i].polygon || parts[j].polygon) && !solidsOverlap(parts[i], parts[j])) continue;
      // A moving joint is a clearance fit on its pin, never screwed shut.
      // A frame-and-panel door is glued up on its own, its panel floating in a groove: no screws inside the leaf.
      if (!!parts[i].turns !== !!parts[j].turns || isAxleCollar(parts[i]) || isAxleCollar(parts[j]) || (parts[i].turns && /^dowel-/.test(parts[i].materialId + parts[j].materialId)) || (parts[i].leaf && parts[i].leaf?.id === parts[j].leaf?.id) || noScrew(parts[i], parts[j]) || parts[i].hinged || parts[j].hinged || (parts[i].structural && parts[j].structural)) continue;
      const [l1, l2] = others.sort((x, y) => y - x);
      // Boards laid side by side (or stacked) in one plane, touching along their full length, are not
      // fastened to each other — each one fastens to what it rests on. Ends and short edges still join.
      const thinAxis = (b: Box) => {
        const ext = [0, 1, 2].map((k) => b.max[k] - b.min[k]);
        return ext.indexOf(Math.min(...ext));
      };
      const longest = (b: Box) => Math.max(...[0, 1, 2].map((k) => b.max[k] - b.min[k]));
      const coplanar =
        !declared &&
        thinAxis(A) === thinAxis(B) &&
        thinAxis(A) !== axis &&
        Math.abs(A.min[thinAxis(A)] - B.min[thinAxis(A)]) < 0.07 &&
        Math.abs(A.max[thinAxis(A)] - B.max[thinAxis(A)]) < 0.07 &&
        l1 >= 0.9 * Math.min(longest(A), longest(B));
      if (coplanar) continue;
      // A back edge is a thin sheet (backer, panel) on a box, never a dowel or a round part.
      const sheetThin = (p: Panel) => thinnest(p) < 0.5 && !/^dowel-/.test(p.materialId) && !p.polygon;
      if ((thinnest(parts[i]) < 0.5 && !sheetThin(parts[i])) || (thinnest(parts[j]) < 0.5 && !sheetThin(parts[j]))) continue;
      // A part under 3/4" planed thinner than its stock (a learned 0.45" side or divider) is glued, never screwed; a back
      // and a full-thickness 1/2" sheet still take screws (placeEveryPart's step says glue).
      if ([parts[i], parts[j]].some((p) => thinnest(p) < 0.7 && thinnest(p) < panelStockThickness(p) - 0.05 && !/\bback\b/i.test(p.name) && !/^dowel-/.test(p.materialId) && !p.polygon)) continue;
      const thinBack = sheetThin(parts[i]) || sheetThin(parts[j]);
      // Only a back takes screws through its face; any other thin part (a divider, a thin front) is glued.
      if (thinBack && ![parts[i], parts[j]].some((p) => sheetThin(p) && /\bback\b/i.test(p.name))) continue;
      let kind: JointKind;
      let screws: number;
      if (thinBack) {
        kind = "back";
        screws = Math.max(2, Math.ceil(l1 / 8));
      } else if (l2 > 3) {
        kind = "face";
        screws = Math.max(2, Math.ceil((l1 * l2) / 64));
      } else {
        kind = "butt";
        screws = Math.max(2, Math.ceil(l1 / 8));
      }
      out.push({ a: parts[i].id, b: parts[j].id, kind, screws });
    }
  }
  return out;
}

/** Joints where stick members meet: at welded ends, and where one member's end lands on another's side (a tee). */
export function stickJoints(
  instances: YardInstance[],
  screwsPerJoint = 2,
  reach: number | ((i: YardInstance) => number) = 0.8,
): ModelJoint[] {
  const reachOf = typeof reach === "number" ? () => reach : reach;
  const key = (p: { x: number; y: number; z: number }) => `${p.x.toFixed(1)}|${p.y.toFixed(1)}|${p.z.toFixed(1)}`;
  const nodes = new Map<string, string[]>();
  for (const i of instances) {
    if (!i.from || !i.to) continue;
    for (const p of [i.from, i.to]) {
      const k = key(p);
      const list = nodes.get(k) ?? [];
      if (!list.includes(i.id)) list.push(i.id);
      nodes.set(k, list);
    }
  }
  const out: ModelJoint[] = [];
  const paired = new Set<string>();
  for (const ids of nodes.values()) {
    for (let n = 1; n < ids.length; n++) {
      out.push({ a: ids[0], b: ids[n], kind: "frame", screws: screwsPerJoint });
      paired.add(`${ids[0]}|${ids[n]}`).add(`${ids[n]}|${ids[0]}`);
    }
  }
  const segs = instances.filter((i) => i.from && i.to);
  for (const m of segs) {
    for (const end of [m.from!, m.to!]) {
      for (const o of segs) {
        if (o === m || paired.has(`${m.id}|${o.id}`)) continue;
        const a = o.from!, b = o.to!;
        const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
        const L2 = ab.x * ab.x + ab.y * ab.y + ab.z * ab.z;
        if (L2 < 1e-6) continue;
        const t = ((end.x - a.x) * ab.x + (end.y - a.y) * ab.y + (end.z - a.z) * ab.z) / L2;
        if (t <= 0.02 || t >= 0.98) continue;
        const d = Math.hypot(a.x + ab.x * t - end.x, a.y + ab.y * t - end.y, a.z + ab.z * t - end.z);
        // A tee only when the end sits on the other member's side: within the wider of the two drawn sections.
        if (d > Math.max(reachOf(m), reachOf(o))) continue;
        out.push({ a: m.id, b: o.id, kind: "frame", screws: screwsPerJoint });
        paired.add(`${m.id}|${o.id}`).add(`${o.id}|${m.id}`);
      }
    }
  }
  return out;
}

const KIND_TALK: Record<JointKind, [string, string]> = {
  butt: ["butt joint", "butt joints"],
  face: ["face glue-up", "face glue-ups"],
  back: ["back edge", "back edges"],
  frame: ["frame joint", "frame joints"],
};

/** Total screws plus a plain note that names the joints by type. */
export function screwTalk(joints: ModelJoint[]): { screws: number; note: string } {
  const screws = joints.reduce((s, j) => s + j.screws, 0);
  const parts: string[] = [];
  for (const kind of ["butt", "frame", "face", "back"] as JointKind[]) {
    const js = joints.filter((j) => j.kind === kind);
    if (!js.length) continue;
    const n = js.reduce((s, j) => s + j.screws, 0);
    parts.push(`${n} for ${js.length} ${KIND_TALK[kind][js.length === 1 ? 0 : 1]}`);
  }
  return { screws, note: `${screws} screws from the model's joints: ${parts.join(", ")}.` };
}
