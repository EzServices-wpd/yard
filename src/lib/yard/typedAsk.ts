/**
 * Typed stock, read once.
 *
 * A material word, a finished section ("1.5x1.5 legs"), and a trailing thickness
 * on a size run ("14x10x1.5") are one ask. Every part, Buy line, step and note
 * reads that ask. A flat board is a slab. A material with no sheet we can buy
 * is named in one plain sentence, never swapped in silence.
 */
import { createId } from "@/lib/utils";
import { FORGE_CATALOG, getCatalogItem } from "./catalog";
import { FOOD_BOARD } from "./foodSurface";
import { inchFrac } from "./inchText";
import { partThickness, stockThickness } from "./stockThickness";
import { seatThickness } from "./weekendStockHonesty";
import type { Panel, YardProject } from "./types";
import { peelStockThickness } from "./stockThicknessRead";

export { peelStockThickness } from "./stockThicknessRead";

/** Notes the plan shows: a typed stock that was kept on some parts, or a material we cannot buy. */
export function stockSwapNotes(notes: readonly string[] | null | undefined): string[] {
  return (notes ?? []).filter((n) => /\bNot [\d¼½¾A-Z]/.test(n) || /isn't a stock Yard can buy/i.test(n));
}

/** Material words that name the build, with a drinking glass and steel wool taken out. */
function stockHay(prompt: string): string {
  return prompt
    .replace(/\bsteel wool\b/gi, " ")
    .replace(/\b(?:drinking|water|wine|shot|juice|pint)\s+glass(?:es)?\b/gi, " ")
    .replace(/\bglass(?:es)?\s+of\s+[a-z]+/gi, " ")
    .replace(/\b(?:a|an|the|my|your)\s+glass(?:es)?\b/gi, " ");
}

const MATERIAL_WORDS: { re: RegExp; said: string }[] = [
  { re: /medium[-\s]density fib(?:re|er)boards?/i, said: "Medium density fiberboard" },
  { re: /oriented strand boards?/i, said: "Oriented strand board" },
  { re: /\bmdf\b/i, said: "MDF" },
  { re: /\bosb\b/i, said: "OSB" },
  { re: /\b(?:plexi(?:glass)?|perspex|acrylic)\b/i, said: "Acrylic" },
  { re: /\balumin(?:um|ium)\b/i, said: "Aluminum" },
  { re: /\bsteel\b/i, said: "Steel" },
  { re: /\bmetal\b/i, said: "Metal" },
  { re: /\bglass\b/i, said: "Glass" },
];

function missingMaterials(prompt: string): string[] {
  const hay = stockHay(prompt);
  const said: string[] = [];
  for (const row of MATERIAL_WORDS) {
    if (!row.re.test(hay)) continue;
    if (said.some((s) => row.said.toLowerCase().includes(s.toLowerCase()) || s.toLowerCase().includes(row.said.toLowerCase()))) continue;
    said.push(row.said);
  }
  return said;
}

function usedWords(project: YardProject): string {
  const id = project.primaryMaterialId ?? "";
  if (/^plywood-3-4/.test(id)) return "3/4 inch plywood";
  if (/^plywood-1-2/.test(id)) return "1/2 inch plywood";
  if (/^plywood-1-4/.test(id)) return "1/4 inch plywood";
  if (/^lumber-2x4/.test(id)) return "2×4 lumber";
  if (/^lumber-2x2/.test(id)) return "2×2 lumber";
  if (/^lumber-1x/.test(id)) return "pine boards";
  const item = getCatalogItem(id);
  if (!item) return "the wood already in this build";
  const name = item.name.replace(/\s*\(.*\)\s*$/, "").trim();
  return /^[A-Z]/.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name;
}

function materialNote(project: YardProject, prompt: string): string | null {
  const said = missingMaterials(prompt);
  if (!said.length) return null;
  if ((project.notes ?? []).some((n) => /isn't a stock Yard can buy/i.test(n))) return null;
  const list = said.length === 1 ? said[0] : `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}`;
  const verb = said.length === 1 ? "isn't a stock" : "aren't stocks";
  return `${list} ${verb} Yard can buy, so this is cut from ${usedWords(project)}.`;
}

const NOMINAL_A = new Set([1, 2, 4]);
const NOMINAL_B = new Set([2, 3, 4, 6, 8, 10, 12]);

function isNominalPair(a: number, b: number): boolean {
  return (NOMINAL_A.has(a) && NOMINAL_B.has(b)) || (NOMINAL_A.has(b) && NOMINAL_B.has(a));
}

type SectionAsk = { part: RegExp; word: string; a: number; b: number };

function sectionAsk(prompt: string): SectionAsk | null {
  const m = prompt.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s+(legs?|posts?|rails?|aprons?|stiles?|stretchers?)\b/i);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (!(a > 0 && b > 0) || isNominalPair(a, b)) return null;
  const word = m[3].toLowerCase();
  const stem = word.replace(/s$/, "");
  return { part: new RegExp(`\\b${stem}s?\\b`, "i"), word, a, b };
}

function boardForSection(a: number, b: number): string | null {
  const want = [a, b].sort((x, y) => x - y);
  let best: string | null = null;
  let square = false;
  for (const item of FORGE_CATALOG) {
    if (item.category !== "lumber" || item.formFactor !== "board") continue;
    const w = item.dims.width;
    const h = item.dims.height;
    if (!w || !h) continue;
    const got = [w, h].sort((x, y) => x - y);
    if (Math.abs(got[0] - want[0]) > 0.08 || Math.abs(got[1] - want[1]) > 0.08) continue;
    const isSquare = Math.abs(w - h) < 0.08;
    if (!best || (isSquare && !square)) {
      best = item.id;
      square = isSquare;
    }
  }
  return best;
}

function shortsMatch(p: Panel, a: number, b: number): boolean {
  const faces = [p.size.width, p.size.height, p.size.depth].sort((x, y) => x - y);
  const want = [a, b].sort((x, y) => x - y);
  return Math.abs(faces[0] - want[0]) < 0.08 && Math.abs(faces[1] - want[1]) < 0.08;
}

function withSection(p: Panel, a: number, b: number, id: string): Panel {
  if (shortsMatch(p, a, b)) return p.materialId === id ? p : { ...p, materialId: id };
  const axes = (["width", "height", "depth"] as const).slice().sort((x, y) => p.size[x] - p.size[y]);
  const faces = [a, b].sort((x, y) => x - y);
  const size = { ...p.size };
  const position = { ...p.position };
  [axes[0], axes[1]].forEach((axis, i) => {
    const next = faces[i];
    const delta = p.size[axis] - next;
    size[axis] = next;
    const key = axis === "width" ? "x" : axis === "height" ? "y" : "z";
    if (axis !== "height") position[key] = p.position[key] + delta / 2;
  });
  return { ...p, materialId: id, size, position };
}

function applySection(project: YardProject, ask: SectionAsk): { project: YardProject; note: string | null } {
  const id = boardForSection(ask.a, ask.b);
  let changed = false;
  const panels = project.panels.map((p) => {
    if (!ask.part.test(p.name) || !id) return p;
    const next = withSection(p, ask.a, ask.b, id);
    if (next !== p) changed = true;
    return next;
  });
  if (!changed && id) return { project, note: null };
  const item = id ? getCatalogItem(id) : undefined;
  const note = id && item
    ? `The ${ask.word} are ${inchFrac(ask.a)} by ${inchFrac(ask.b)} inches, bought as ${item.name.replace(/\s*\(.*\)\s*$/, "")}.`
    : `The ${ask.word} at ${inchFrac(ask.a)} by ${inchFrac(ask.b)} inches are not a board Yard sells, so those parts stay ${usedWords(project)}.`;
  const touched = panels.some((p, i) => p !== project.panels[i]);
  if (!touched && id) return { project, note: null };
  return { project: touched ? { ...project, panels } : project, note };
}

function thicknessAsk(prompt: string): number | null {
  const m = stockHay(prompt).match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/);
  if (!m) return null;
  return peelStockThickness(Number(m[1]), Number(m[2]), Number(m[3])).thick ?? null;
}

function applyThickness(project: YardProject, thick: number): YardProject {
  if (!(thick > 0) || !project.panels.length) return project;
  const was = project.panels;
  const now = was.map((p) => {
    const T = stockThickness(p.materialId);
    if (T == null || T < 0.4) return p;
    const t = partThickness(p);
    if (Math.abs(t - T) > 0.06) return p;
    const k = Math.round(thick / T);
    if (k < 2 || k > 4 || Math.abs(k * T - thick) > 0.05) return p;
    const axes = ["width", "height", "depth"] as const;
    const thin = axes.reduce((m, key) => (p.size[key] < p.size[m] ? key : m));
    return { ...p, size: { ...p.size, [thin]: thick } };
  });
  if (now.every((p, i) => p === was[i])) return project;
  return { ...project, panels: seatThickness(was, now) };
}

/** The ask, applied to the build that was just made. Parts change first; one note says what could not. */
export function applyTypedAsk(project: YardProject, prompt: string): YardProject {
  const section = sectionAsk(prompt);
  const sectioned = section ? applySection(project, section) : { project, note: null as string | null };
  const thick = thicknessAsk(prompt);
  const next = thick ? applyThickness(sectioned.project, thick) : sectioned.project;
  const notes = [...(next.notes ?? [])];
  if (sectioned.note && !notes.some((n) => n === sectioned.note)) notes.push(sectioned.note);
  const missing = materialNote(next, prompt);
  if (missing) notes.push(missing);
  return notes.length === (next.notes ?? []).length ? next : { ...next, notes };
}

function boardHead(prompt: string): string {
  const words = prompt.toLowerCase().split(/\s+(?:for|to|with|in|on|from|of|by|under|over|that|which)\s+/)[0]?.split(/\s+/) ?? [];
  return (words[words.length - 1] ?? "").replace(/([^si])s$/, "$1");
}

/** The head word is a flat board or slab. A one-word compound (headboard, skateboard) is not. */
export function isFlatBoardPrompt(prompt: string): boolean {
  const head = boardHead(prompt);
  return head === "board" || head === "slab";
}

function boardBox(prompt: string): { width: number; depth: number; thick: number } {
  const m = prompt.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/);
  if (!m) return { width: 18, depth: 12, thick: 0.75 };
  const nums = [Number(m[1]), Number(m[2]), Number(m[3])].sort((a, b) => b - a);
  return { width: nums[0], depth: nums[1], thick: nums[2] };
}

/** One hardwood board. Used when the stick body would otherwise take a board noun. */
export function buildBoardSlab(prompt: string): YardProject {
  const box = boardBox(prompt);
  const title = prompt
    .replace(/\d+(?:\.\d+)?(?:\s*[x×]\s*\d+(?:\.\d+)?){1,2}/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const name = title || "Board";
  const panel: Panel = {
    id: createId("board"),
    type: "deck",
    name: "Board",
    position: { x: -box.width / 2, y: 0, z: -box.depth / 2 },
    size: { width: box.width, height: box.thick, depth: box.depth },
    materialId: FOOD_BOARD,
  };
  const thickTalk = box.thick > 0.9 ? ` The ${inchFrac(box.thick)} inch thickness is layers of the board, glued face to face.` : "";
  return {
    id: createId("proj"),
    name,
    prompt,
    kind: "custom",
    overall: { width: box.width, height: box.thick, depth: box.depth },
    instances: [],
    panels: [panel],
    primaryMaterialId: FOOD_BOARD,
    notes: [`${name} is one hardwood board, ${inchFrac(box.width)} by ${inchFrac(box.depth)} inches and ${inchFrac(box.thick)} inch thick.${thickTalk}`],
    historic: false,
    assumptions: { load: "light", units: "inches", installMode: "freestanding", wallType: "wood_stud" },
  };
}
