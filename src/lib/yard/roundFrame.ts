/**
 * Round and circular frames: one family. A mirror, picture, or wall frame said to be round
 * or circular is a ring of mitered segments at the stated diameter, not a rectangle and not
 * an unmatched stick body. A round table, a square mirror, a bed or window frame stays out.
 * The ring lies in the plan (width and depth are the diameter) so 'across' is not stretched
 * up a standing face.
 */
import { createId } from "@/lib/utils";
import { inchFrac } from "./inchText";
import type { Panel, YardProject } from "./types";

const ROUND = /\b(?:round|circular)\b/i;
const CRAFT = /popsicle|craft\s*sticks?|toothpicks?|skewers?|cardboard|chipboard|lego|\bstraws?\b|balsa|dowels?|pipe\s*cleaners?|paper|foam|clay/i;
/** A frame these words name is not this ring (a table, a bed, a window, a cold frame). */
const OTHER = /\b(?:tables?|desks?|beds?|doors?|windows?|wheels?|clocks?|cabinets?|vanit(?:y|ies)|stools?|chairs?|benches|shel(?:f|ves)|bookcases?|swings?|gates?|decks?|sawhorses?|a-frames?|cold\s+frames?)\b/i;

/** Words that may sit between "round" and "frame" (what the frame holds, its wood or its look). */
const FRAME_WORDS = "(?:mirrors?|pictures?|photos?|posters?|art|prints?|wall|wood|wooden|oak|pine|walnut|maple|cherry|cedar|plywood|small|large|big|little|decorative|rustic|modern|simple|hanging)";

/** True when the prompt asks for a round or circular frame (including a round mirror). */
export function isRoundFrame(prompt: string, materialOverride?: string): boolean {
  const l = prompt.toLowerCase();
  if (!ROUND.test(l) || OTHER.test(l) || CRAFT.test(`${l} ${materialOverride ?? ""}`)) return false;
  // "round over / round off" is an edge treatment, and a typed W x H is a rectangular frame.
  if (/\bround[\s-]*(?:over|off)\b|\broundover\b/.test(l) || /\d\s*(?:x|×|by)\s*\d/.test(l)) return false;
  if (materialOverride && !/^lumber-|^plywood-/.test(materialOverride)) return false;
  if (/\b(?:picture|photo|poster|art|print|mirror|wall)\s+frames?\b/.test(l)) return true;
  if (new RegExp(String.raw`\b(?:round|circular)\s+(?:${FRAME_WORDS}\s+){0,4}frames?\b`).test(l)) return true;
  if (/\bframes?\s+for\s+(?:a\s+|an\s+|the\s+)?(?:round|circular)\s+(?:mirrors?|pictures?|photos?|posters?|prints?)\b/.test(l)) return true;
  if (/\b(?:round|circular)\s+mirrors?\b/.test(l) || /\bmirrors?\s+(?:that\s+is\s+|is\s+)?(?:round|circular)\b/.test(l)) return true;
  return false;
}

/** Stated outer diameter, inches. A bare 'N across' counts here: this class has no column count. */
export function roundFrameDiameter(prompt: string, size?: { width: number; height: number; depth: number }): number {
  if (size && size.width > 4 && size.depth > 4 && Math.abs(size.width - size.depth) < 0.75) return size.width;
  const said = (word: string) => {
    const m = prompt.match(new RegExp(String.raw`(\d+(?:\.\d+)?)\s*(feet|foot|ft|inches|inch|in|"|')?\s+(?:${word})\b`, "i"));
    if (!m) return null;
    const n = /^(?:feet|foot|ft|')/i.test(m[2] ?? "") ? Number(m[1]) * 12 : Number(m[1]);
    return n >= 4 && n < 400 ? n : null;
  };
  return said("diameter|dia") ?? said("across") ?? 24;
}

const r16 = (n: number) => Math.round(n * 16) / 16;
const BOARD = "lumber-1x3-8";
const FACE = 2.5;
const T = 0.75;

function disc(name: string, type: Panel["type"], materialId: string, dia: number, y: number, h: number): Panel {
  const r = dia / 2;
  const pts: [number, number][] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    pts.push([r16(r + r * Math.cos(a)), r16(r + r * Math.sin(a))]);
  }
  return {
    id: createId(type.slice(0, 2)),
    type,
    name,
    position: { x: 0, y, z: 0 },
    size: { width: r16(dia), height: h, depth: r16(dia) },
    materialId,
    polygon: { plane: "xz", pts },
  };
}

/**
 * Mitered 1×3 segments around a circle of diameter D, a 1/4" plywood backer, and glass
 * (mirror) or acrylic (picture / wall). Outer span is D on both plan axes.
 */
export function buildRoundFrame(prompt: string, size?: { width: number; height: number; depth: number }): YardProject {
  const D = r16(roundFrameDiameter(prompt, size));
  const band = Math.min(FACE, Math.max(0.75, D * 0.22));
  // A multiple of 4 lands a segment joint on each axis, so the drawn span is the diameter.
  const want = Math.max(8, Math.min(16, Math.round(D / 1.75)));
  const n = Math.max(8, Math.min(16, Math.round(want / 4) * 4));
  const R = D / 2;
  const Ri = R - band;
  const chord = r16(2 * R * Math.sin(Math.PI / n));
  // Saw angle off square for a regular ring: half of 360°/n. 16 segments → 11.25°.
  const miter = 180 / n;
  const miterText = Math.abs(miter - Math.round(miter)) < 1e-9 ? String(Math.round(miter)) : String(Math.round(miter * 100) / 100);
  const cutNote = `${n} segments, ${miterText}° miter both ends.`;
  const panels: Panel[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const corners: [number, number][] = [
      [R + R * Math.cos(a0), R + R * Math.sin(a0)],
      [R + R * Math.cos(a1), R + R * Math.sin(a1)],
      [R + Ri * Math.cos(a1), R + Ri * Math.sin(a1)],
      [R + Ri * Math.cos(a0), R + Ri * Math.sin(a0)],
    ];
    const xs = corners.map((c) => c[0]);
    const zs = corners.map((c) => c[1]);
    const minX = Math.min(...xs);
    const minZ = Math.min(...zs);
    panels.push({
      id: createId("ri"),
      type: "rail",
      name: `Rim ${i + 1}`,
      position: { x: r16(minX), y: 0.25, z: r16(minZ) },
      size: { width: r16(Math.max(...xs) - minX), height: T, depth: r16(Math.max(...zs) - minZ) },
      materialId: BOARD,
      polygon: { plane: "xz", pts: corners.map(([x, z]) => [r16(x - minX), r16(z - minZ)] as [number, number]) },
      blank: { lengthIn: chord, widthIn: r16(band), thicknessIn: T },
      cutNote,
    });
  }
  const backD = r16(D - band);
  // The glass sits inside the ring on the backer: under the flat-to-flat opening, with 1/8" play.
  const glassD = Math.max(0.5, Math.floor((2 * Ri * Math.cos(Math.PI / n) - 0.125) * 16) / 16);
  const place = (p: Panel, dia: number) => ({ ...p, position: { ...p.position, x: r16((D - dia) / 2), z: r16((D - dia) / 2) } });
  panels.unshift(place(disc("Backer", "back", "plywood-1-4-4x8", backD, 0, 0.25), backD));
  const mirror = /\bmirrors?\b/i.test(prompt);
  const glass = mirror
    ? disc("Mirror glass", "mirror", "mirror-glass", glassD, 0.25, 0.125)
    : disc("Acrylic", "glass_panel", "acrylic-sheet", glassD, 0.25, 0.08);
  panels.push(place(glass, glassD));
  const stem = mirror ? "Mirror frame" : "Picture frame";
  const name = `${stem} ${inchFrac(D)}" × ${inchFrac(D)}"`;
  const glue = `Glue the rim segments to the backer.`;
  const hang = `Hang it on a French cleat screwed into two wall studs; mirror glass is heavy, so keep the cleat as wide as the backer allows.`;
  return {
    id: createId("proj"),
    name,
    prompt,
    kind: "custom",
    overall: { width: D, height: r16(0.25 + T), depth: D },
    instances: [],
    panels,
    primaryMaterialId: BOARD,
    notes: mirror ? [glue, hang] : [glue],
    historic: false,
    sizedByBuilder: true,
    assumptions: { load: "light", units: "inches", installMode: "wall", wallType: "wood_stud", use: "person" },
  };
}
