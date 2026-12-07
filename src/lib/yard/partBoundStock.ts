/**
 * A stock or a thickness named with a part belongs to that part.
 * "2x4 workbench" is still the whole build. "2x4 and plywood" is the frame and the panels.
 * One read, used where a board is applied and where a spoken thickness is applied.
 */
import { FORGE_CATALOG } from "./catalog";
import { readNumber } from "./lengthReader";
import { partThickness, stockThickness } from "./stockThickness";
import { stockSizeToken } from "./stockToken";
import { namedLumberFromPrompt } from "./namedLumberSpecies";
import type { Panel, YardProject } from "./types";

export type BoardScope = "build" | "frame" | "parts";

const ROLE = String.raw`(legs?|posts?|tops?|seats?|desktops?|shel(?:f|ves)|frames?|panels?|rails?|aprons?|stretchers?|uprights?|stiles?|dividers?)`;
const AFTER = new RegExp(String.raw`^\s*${ROLE}\b`, "i");
const BEFORE = new RegExp(String.raw`\b${ROLE}\s+(?:of|from|made\s+of)\s+$`, "i");
const FRAME = /\b(?:legs?|posts?|uprights?|rails?|aprons?|stretchers?|stiles?|dividers?|toekicks?|stringers?|braces?|supports?)\b/i;

const NUM = String.raw`(\d+\s*-\s*\d+\/\d+|\d+(?:\.\d+)?(?:\s+\d+\/\d+)?|\d+\s*\/\s*\d+)`;
const PART = String.raw`(legs?|posts?|tops?|seats?|desktops?|shel(?:f|ves)|frames?|panels?)`;
const THICK_PART = new RegExp(String.raw`${NUM}\s*(?:inch(?:es)?|in\b|["″])?\s*thick\s+${PART}`, "gi");
const INCH_PART = new RegExp(String.raw`${NUM}\s*(?:inch(?:es)?|in\b|["″])\s+${PART}`, "gi");
const WHOLE_THICK = new RegExp(String.raw`${NUM}\s*(?:inch(?:es)?|in\b|["″])\s*thick\b`, "gi");
const FIVE_FOUR = /\b5\s*\/\s*4\b(?!\s*[x×])/i;

type Mention = { role: string | null };

function nominalRe(id: string): RegExp | null {
  const m = id.match(/^lumber-(\d)x(\d+)-\d+$/);
  if (!m) return null;
  return stockSizeToken(`${m[1]}\\s*[x×]\\s*${m[2]}s?`, "gi", "word");
}

function mentions(prompt: string, id: string): Mention[] {
  const re = nominalRe(id);
  if (!re) return [];
  const out: Mention[] = [];
  for (const m of prompt.matchAll(re)) {
    // A spaced "2 x 4" is a count or a size, the same skip the count grid makes. "2x2 legs" stays a part.
    if (/\s/.test(m[0])) continue;
    const start = m.index ?? 0;
    const end = start + m[0].length;
    const after = prompt.slice(end).match(AFTER);
    const before = prompt.slice(0, start).match(BEFORE);
    out.push({ role: (after?.[1] ?? before?.[1] ?? "").toLowerCase() || null });
  }
  return out;
}

/** How this board was named: the whole build, the frame beside a sheet, or one part. */
export function boardScope(prompt: string, id: string): BoardScope {
  const found = mentions(prompt || "", id);
  if (!found.length) return "build";
  // "pine top and 2x4 legs": the species names the rest of the build, so the board is not one part's alone.
  if (namedLumberFromPrompt(prompt || "")) return "build";
  if (found.every((m) => m.role)) return "parts";
  if (found.some((m) => m.role)) return "build";
  // "2x4 and plywood" stays the whole-build read: a recast frame beside sheet parts mixes 1 1/2" sides with
  // sheet-length screws, posts that grow past the typed box, and leg talk that names stock not on the Buy list.
  return "build";
}

function roleTest(role: string): RegExp {
  if (/^legs?$|^posts?$/.test(role)) return /\b(?:legs?|posts?)\b/i;
  if (/^tops?$|^seats?$|^desktops?$/.test(role)) return /\b(?:top|seat|desktop)\b/i;
  if (/^shel/.test(role)) return /\bshel(?:f|ves)\b/i;
  if (/^frames?$/.test(role)) return FRAME;
  if (/^panels?$/.test(role)) return /\b(?:tops?|seats?|shel(?:f|ves)|backs?|bottoms?|doors?|sides?|panels?|desktops?|lids?|decks?)\b/i;
  const stem = role.replace(/s$/, "");
  return new RegExp(`\\b${stem}s?\\b`, "i");
}

export function isFrameMember(name: string): boolean {
  return FRAME.test(name);
}

/** True when this part is one the prompt's board was tied to. */
export function panelInBoardScope(name: string, prompt: string, id: string, scope: BoardScope): boolean {
  if (scope === "frame") return isFrameMember(name);
  if (scope !== "parts") return true;
  return mentions(prompt, id).some((m) => !!m.role && roleTest(m.role).test(name));
}

function inchesOf(raw: string): number {
  const compact = raw.replace(/\s+/g, "");
  if (/^5\/4$/.test(compact)) return 1;
  return readNumber(raw.trim().replace(/\s*-\s*/g, " ").replace(/\s*\/\s*/g, "/"));
}

type ThickAsk = { thick: number; said: string; role: RegExp | null; stick: boolean };

function asks(prompt: string): ThickAsk[] {
  const out: ThickAsk[] = [];
  const taken: [number, number][] = [];
  const cover = (index: number, length: number) => taken.push([index, index + length]);
  const free = (index: number) => !taken.some(([a, b]) => index >= a && index < b);
  const push = (raw: string, part: string | undefined, index: number, length: number) => {
    const thick = inchesOf(raw);
    if (!(thick > 0) || thick > 4) return;
    const role = part ? roleTest(part.toLowerCase()) : null;
    const stick = !!part && /^legs?$|^posts?$|^frames?$/.test(part.toLowerCase());
    out.push({ thick, said: part ? raw.trim() : /^5/.test(raw.trim()) ? "5/4" : raw.trim().replace(/\s+/g, " "), role, stick });
    cover(index, length);
  };
  for (const re of [THICK_PART, INCH_PART]) {
    re.lastIndex = 0;
    for (const m of prompt.matchAll(re)) {
      if (!free(m.index ?? 0)) continue;
      push(m[1], m[2], m.index ?? 0, m[0].length);
    }
  }
  const five = prompt.match(FIVE_FOUR);
  if (five && free(five.index ?? 0)) {
    out.push({ thick: 1, said: "5/4", role: null, stick: false });
    cover(five.index ?? 0, five[0].length);
  }
  WHOLE_THICK.lastIndex = 0;
  for (const m of prompt.matchAll(WHOLE_THICK)) {
    if (!free(m.index ?? 0)) continue;
    const thick = inchesOf(m[1]);
    if (!(thick > 0) || thick > 4) continue;
    const said = /inch|in\b|["″]/i.test(m[0]) ? `${m[1].replace(/\s+/g, " ")} inch` : m[1].replace(/\s+/g, " ");
    out.push({ thick, said, role: null, stick: false });
    cover(m.index ?? 0, m[0].length);
  }
  return out;
}

function squareBoard(inches: number): { id: string; face: number } | null {
  for (const item of FORGE_CATALOG) {
    if (item.category !== "lumber" || item.formFactor !== "board") continue;
    const w = item.dims.width;
    const h = item.dims.height;
    if (!w || !h || Math.abs(w - h) > 0.08 || Math.abs(w - inches) > 0.08) continue;
    return { id: item.id, face: w };
  }
  return null;
}

function stickSquare(p: Panel, face: number, id: string): Panel {
  const axes = (["width", "height", "depth"] as const).slice().sort((a, b) => p.size[a] - p.size[b]);
  const size = { ...p.size, [axes[0]]: face, [axes[1]]: face };
  const position = { ...p.position };
  for (const axis of [axes[0], axes[1]]) {
    if (axis === "height") continue;
    const key = axis === "width" ? "x" : "z";
    position[key] = p.position[key] + (p.size[axis] - face) / 2;
  }
  return { ...p, materialId: id, size, position };
}

function stickOk(p: Panel, inches: number): boolean {
  const faces = [p.size.width, p.size.height, p.size.depth].sort((a, b) => a - b);
  return Math.abs(faces[0] - inches) < 0.08 && Math.abs(faces[1] - inches) < 0.08;
}

/** Grow a flat part's thickness downward so its top face stays, and pull legs and aprons down with the new underside. */
function thickenFlat(panels: Panel[], index: number, thick: number): Panel[] {
  const was = panels[index];
  const axes = (["width", "height", "depth"] as const);
  const thin = axes.reduce((m, k) => (was.size[k] < was.size[m] ? k : m));
  const delta = thick - was.size[thin];
  if (Math.abs(delta) < 0.04) return panels;
  const size = { ...was.size, [thin]: thick };
  const position = { ...was.position };
  if (thin === "height") position.y = was.position.y - delta;
  const next = { ...was, size, position };
  const oldUnder = was.position.y;
  const newUnder = next.position.y;
  return panels.map((p, i) => {
    if (i === index) return next;
    if (thin !== "height" || Math.abs(p.position.y + p.size.height - oldUnder) > 0.2) return p;
    if (/\b(?:legs?|posts?)\b/i.test(p.name)) {
      const height = newUnder - p.position.y;
      if (!(height > 1)) return p;
      return { ...p, size: { ...p.size, height } };
    }
    if (/\b(?:aprons?|rails?|stretchers?)\b/i.test(p.name)) {
      return { ...p, position: { ...p.position, y: p.position.y + (newUnder - oldUnder) } };
    }
    return p;
  });
}

/** A flat part grows downward only when it lies flat and stays off the floor; a standing side would grow past the typed box. */
function layersFit(p: Panel, thick: number): boolean {
  const axes = (["width", "height", "depth"] as const);
  const thin = axes.reduce((m, k) => (p.size[k] < p.size[m] ? k : m));
  return thin === "height" && p.position.y - (thick - p.size.height) >= -0.01;
}

function layerCount(materialId: string, thick: number): number | null {
  const t = stockThickness(materialId);
  if (t == null || !(t > 0)) return null;
  const k = Math.round(thick / t);
  if (k < 1 || k > 4 || Math.abs(k * t - thick) > 0.05) return null;
  return k;
}

/**
 * A spoken thickness on a part (or on the whole build, when it names no part).
 * A stick's single thickness is the square section when that board exists.
 * A flat part is that many layers of the stock it is already cut from.
 * What cannot be cut is returned as `said` for the existing "Not …" note.
 */
export function applySpokenThickness(project: YardProject, prompt: string): { project: YardProject; unhonored: string[] } {
  const list = asks(prompt || "");
  if (!list.length || !project.panels?.length) return { project, unhonored: [] };
  let panels = project.panels;
  const unhonored: string[] = [];
  for (const ask of list) {
    const pool = ask.role ? panels.filter((p) => ask.role!.test(p.name)) : panels.filter((p) => partThickness(p) > 0.4 && p.materialId !== "hardware");
    if (ask.role && !pool.length) {
      unhonored.push(ask.said);
      continue;
    }
    if (ask.stick) {
      const board = squareBoard(ask.thick);
      if (!board) {
        unhonored.push(ask.said);
        continue;
      }
      if (pool.every((p) => stickOk(p, ask.thick) && p.materialId === board.id)) continue;
      panels = panels.map((p) => (ask.role!.test(p.name) ? stickSquare(p, board.face, board.id) : p));
      continue;
    }
    const targets = pool.filter((p) => layerCount(p.materialId, ask.thick) != null && Math.abs(partThickness(p) - ask.thick) > 0.08);
    if (!targets.length) {
      const ok = pool.length > 0 && pool.every((p) => Math.abs(partThickness(p) - ask.thick) < 0.08);
      if (!ok) unhonored.push(ask.said);
      continue;
    }
    if (!targets.every((p) => layersFit(p, stockThickness(p.materialId)! * layerCount(p.materialId, ask.thick)!))) {
      unhonored.push(ask.said);
      continue;
    }
    for (const target of targets) {
      const at = panels.indexOf(target);
      if (at < 0) continue;
      const k = layerCount(panels[at].materialId, ask.thick);
      if (!k) continue;
      const t = stockThickness(panels[at].materialId)! * k;
      panels = thickenFlat(panels, at, t);
    }
  }
  if (panels === project.panels && !unhonored.length) return { project, unhonored };
  return { project: panels === project.panels ? project : { ...project, panels }, unhonored };
}
