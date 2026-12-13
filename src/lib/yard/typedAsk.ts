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
import { FOOD_BOARD, FOOD_SURFACE } from "./foodSurface";
import { inchFrac } from "./inchText";
import { partThickness, stockThickness } from "./stockThickness";
import { typedHeadNoun } from "./headNoun";
import { applySpokenThickness } from "./partBoundStock";
import { notUsedStockNote, seatThickness } from "./weekendStockHonesty";
import type { Panel, YardProject } from "./types";
import { peelStockThickness, typedStockThickness } from "./stockThicknessRead";

export { peelStockThickness } from "./stockThicknessRead";

/** Notes the plan shows: a typed stock that was kept on some parts, or a material we cannot buy. */
export function stockSwapNotes(notes: readonly string[] | null | undefined): string[] {
  return (notes ?? []).filter((n) => /\bNot [\d¼½¾A-Z]/.test(n) || /isn't a stock Yard can buy|aren't stocks Yard can buy|Yard buys (?:glass|acrylic) only as/i.test(n));
}

/** Material words that name the build, with a drinking glass and steel wool taken out. */
function stockHay(prompt: string): string {
  return prompt
    .replace(/\bsteel wool\b/gi, " ")
    .replace(/\b(?:drinking|water|wine|shot|juice|pint)\s+glass(?:es)?\b/gi, " ")
    .replace(/\bglass(?:es)?\s+of\s+[a-z]+/gi, " ")
    .replace(/\b(?:a|an|the|my|your)\s+glass(?:es)?\b/gi, " ");
}

const MATERIAL_WORDS: { re: RegExp; said: string; pane?: RegExp }[] = [
  { re: /medium[-\s]density fib(?:re|er)boards?/i, said: "Medium density fiberboard" },
  { re: /oriented strand boards?/i, said: "Oriented strand board" },
  { re: /\bmdf\b/i, said: "MDF" },
  { re: /\bosb\b/i, said: "OSB" },
  { re: /\b(?:plexi(?:glass)?|perspex|acrylic)\b/i, said: "Acrylic", pane: /acrylic/ },
  { re: /\balumin(?:um|ium)\b/i, said: "Aluminum" },
  { re: /\bsteel\b/i, said: "Steel" },
  { re: /\bmetal\b/i, said: "Metal" },
  { re: /\bglass\b/i, said: "Glass", pane: /glass|mirror/ },
];

/** Hardware named in a material ("metal hinges", "steel brackets") is bought, not cut from that material. */
const HARDWARE_AFTER = /^\s*(?:hinges?|handles?|pulls?|knobs?|brackets?|screws?|bolts?|nails?|casters?|wheels?|hardware|slides?|latch(?:es)?|hooks?|rods?|braces?|corner\s+braces?|wool)\b/i;
/** A part named in a material ("glass top", "metal hairpin legs"): the note says what that part is cut from. */
const PART_AFTER = /^\s*(?:hairpin\s+)?(drawer\s+fronts?|drawer\s+bottoms?|legs?|tops?|frames?|base|doors?|lids?|fronts?|shel(?:f|ves)|roof|sides?|posts?|rails?|backs?|bottoms?|uprights?)\b/i;

type MissingWord = { said: string; pane: boolean; part?: string };

function missingMaterials(prompt: string, project: YardProject): MissingWord[] {
  const hay = stockHay(prompt);
  const ids = project.panels.map((p) => p.materialId ?? "");
  const out: MissingWord[] = [];
  for (const row of MATERIAL_WORDS) {
    const hits = [...hay.matchAll(new RegExp(row.re.source, "gi"))];
    if (!hits.length) continue;
    if (out.some((s) => row.said.toLowerCase().includes(s.said.toLowerCase()) || s.said.toLowerCase().includes(row.said.toLowerCase()))) continue;
    // A material only on bought hardware is not a stock swap, unless that hardware was built as cut parts.
    // A pane the build already buys is that material.
    const builtAs = (m: RegExpMatchArray) => {
      const hw = hay.slice((m.index ?? 0) + m[0].length).match(HARDWARE_AFTER)?.[0].trim().toLowerCase().replace(/(?:es|s)$/, "");
      return hw ? project.panels.some((p) => p.materialId !== "hardware" && new RegExp(`\\b${hw}`, "i").test(p.name)) : false;
    };
    const live = hits.filter((m) => !HARDWARE_AFTER.test(hay.slice((m.index ?? 0) + m[0].length)) || builtAs(m));
    if (!live.length) continue;
    if (row.pane && ids.some((id) => row.pane!.test(id))) continue;
    // "glass top table" and "with steel legs" name a part; "steel shelf" is the whole build.
    const at = (live[0].index ?? 0) + live[0][0].length;
    const pm = hay.slice(at).match(PART_AFTER) ?? hay.slice(at).match(HARDWARE_AFTER)?.[0].match(/(\w+)$/);
    const head = typedHeadNoun(hay);
    const stem = (pm?.[1] ?? "").toLowerCase().split(/\s+/).pop()?.replace(/ves$/, "f").replace(/s$/, "") ?? "";
    const isPart = pm && (hay.slice(at + pm[0].length).trim() !== "" || /\bwith\s+(?:\w+\s+){0,2}$/i.test(hay.slice(0, live[0].index ?? 0)) || (!!head && stem !== head));
    const part = isPart ? pm[1].toLowerCase() : undefined;
    out.push({ said: row.said, pane: !!row.pane, part });
  }
  return out;
}

function idWords(id: string): string {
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

function joinWords(words: string[]): string {
  return words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** The stock the cut parts use (only the named parts when given). */
function usedWords(project: YardProject, parts?: Panel[]): string {
  const pool = (parts ?? project.panels).filter((p) => p.materialId && p.materialId !== "hardware" && !/glass|mirror|acrylic/.test(p.materialId));
  const ids = [...new Set(pool.map((p) => p.materialId))];
  if (!ids.length) return idWords(project.primaryMaterialId ?? "");
  return joinWords([...new Set(ids.map(idWords))].slice(0, 3));
}

function materialNote(project: YardProject, prompt: string): string | null {
  const said = missingMaterials(prompt, project);
  if (!said.length) return null;
  if ((project.notes ?? []).some((n) => /isn't a stock Yard can buy|aren't stocks Yard can buy|Yard buys (?:glass|acrylic) only as/i.test(n))) return null;
  const stem = (w: string) => w.replace(/ves$/, "f").replace(/s$/, "");
  const tail = (m: MissingWord) => {
    const parts = m.part ? project.panels.filter((p) => new RegExp(`\\b${stem(m.part!)}`, "i").test(p.name)) : [];
    if (!parts.length) return `so this is cut from ${usedWords(project)}`;
    const w = stem(m.part!);
    const named = parts.length > 1 ? `${w === "shelf" ? "shelves" : `${w}s`} are` : `${w} is`;
    return `so the ${named} cut from ${usedWords(project, parts)}`;
  };
  const out: string[] = [];
  const none = said.filter((m) => !m.pane);
  if (none.length) out.push(`${joinWords(none.map((m) => m.said))} ${none.length === 1 ? "isn't a stock" : "aren't stocks"} Yard can buy, ${tail(none[0])}.`);
  for (const m of said.filter((x) => x.pane)) {
    out.push(`Yard buys ${m.said.toLowerCase()} only as ${m.said === "Glass" ? "a clear pane for a door or frame" : "a small clear sheet"}, ${tail(m)}.`);
  }
  return out.join(" ");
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
    : `The ${ask.word} at ${inchFrac(ask.a)} by ${inchFrac(ask.b)} inches are not a board Yard sells, so those parts stay ${usedWords(project, project.panels.filter((p) => ask.part.test(p.name)))}.`;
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
  // The unit line says "¾" plywood"; the glued parts are the typed thickness, so it says that instead.
  const layers = Math.round(thick / 0.75);
  const notes = (project.notes ?? []).map((n) => n.replace(/¾" plywood\./, `${inchFrac(thick)}" plywood parts, ${layers} layers of ¾" glued face to face.`));
  return { ...project, notes, panels: seatThickness(was, now) };
}

/** A third number read as board thickness says so, and says how thick the top really is. */
function boardThicknessNote(project: YardProject, thick: number): string {
  const seat = project.panels.find((p) => /^(?:top|seat|desktop)$/i.test(p.name) || p.type === "top");
  const word = seat && /seat/i.test(seat.name) ? "seat" : "top";
  const built = seat ? Math.min(seat.size.width, seat.size.height, seat.size.depth) : null;
  // Only a top that is one piece of its stock is named; a stacked top says nothing about its thickness.
  const stock = seat ? stockThickness(seat.materialId) : null;
  const real = built != null && stock != null && Math.abs(built - stock) < 0.06 ? built : null;
  return `Read ${inchFrac(thick)}" as board thickness, not height.${real ? ` The ${word} is ${inchFrac(real)}" thick.` : ""}`;
}

/** The ask, applied to the build that was just made. Parts change first; one note says what could not. */
export function applyTypedAsk(project: YardProject, prompt: string): YardProject {
  const spoken = applySpokenThickness(project, prompt);
  project = spoken.project;
  const section = sectionAsk(prompt);
  const sectioned = section ? applySection(project, section) : { project, note: null as string | null };
  const thick = thicknessAsk(prompt);
  // A legged frame already used this number as stock, not as its height. Laminating every
  // sheet face would thicken the top into the legs and shorten the aprons.
  const leggedFrame = project.fitted?.program === "table" || project.fitted?.program === "bench";
  const next = thick && !leggedFrame ? applyThickness(sectioned.project, thick) : sectioned.project;
  const notes = [...(next.notes ?? [])];
  for (const said of spoken.unhonored) {
    const line = notUsedStockNote(next, prompt, said);
    if (!notes.some((n) => n === line || n.startsWith(`Not ${said}:`))) notes.push(line);
  }
  if (sectioned.note && !notes.some((n) => n === sectioned.note)) notes.push(sectioned.note);
  const frameThick = leggedFrame ? (thick ?? typedStockThickness(prompt)) : null;
  if (frameThick) notes.push(boardThicknessNote(next, frameThick));
  const missing = materialNote(next, prompt);
  if (missing) notes.push(missing);
  return notes.length === (next.notes ?? []).length ? next : { ...next, notes };
}

function boardHead(prompt: string): string {
  // "bookcase excluding pine boards": the stock a negation rules out is never the object.
  const words = prompt.toLowerCase().split(/(?:^|\s+)(?:no|not|without|avoid(?:ing)?|skip(?:ping)?|exclud(?:e|ing)|except(?:\s+for)?|other\s+than|rather\s+than|instead\s+of)\s+|\s+(?:for|to|with|in|on|from|of|by|under|over|that|which)\s+/)[0]?.split(/\s+/) ?? [];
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
    notes: [`${name} is one ${FOOD_SURFACE.test(prompt) ? "hardwood " : ""}board, ${inchFrac(box.width)} by ${inchFrac(box.depth)} inches and ${inchFrac(box.thick)} inch thick.${thickTalk}`],
    historic: false,
    assumptions: { load: "light", units: "inches", installMode: "freestanding", wallType: "wood_stud" },
  };
}
