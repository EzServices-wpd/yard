/**
 * Glued work read off the cut list, shared by Buy and the steps.
 * An edge-glued row (strips wider than the board) and a laminated row (the "Glue up N layers" note)
 * are the glued joints. Buy keeps a wood-glue line sized by that joint count, and a glue-up step
 * with clamp guidance is placed before the step that fastens those parts.
 */
import { getCatalogItem } from "./catalog";
import { usesHotGlue } from "./adhesive";
import { namedStockDisplayName } from "./weekendStockHonesty";
import { isBoughtHardwareName, isBoundingDrawerPanel, isSquareLumberStick, sheetCutDims } from "./shopPlural";
import { CATALOG_LUMBER_BIND } from "./namedLumberSpecies";
import { glueUpTalk, planSolidBoards, stripsForWidth, type SolidPart } from "./solidStock";
import { closetCuts } from "./report";
import type { AssemblyStep, CutLine, Panel, YardProject } from "./types";

/** Edge joints (strips minus one, per part) and laminations (layers minus one, per part), from the cut rows. */
export function glueJointCount(project: YardProject, cuts: CutLine[] = closetCuts(project)): number {
  if (usesHotGlue(getCatalogItem(project.primaryMaterialId))) return 0;
  let n = 0;
  for (const c of cuts) {
    const noted = Number(/Glue up (\d+) layers/.exec(c.notes ?? "")?.[1] ?? 0);
    const plies = noted > 1 ? noted : 1;
    const copies = c.quantity / plies;
    // A row cut thicker than its own stock is a lamination even when the row carries no note.
    const layers = noted > 1 ? noted : rowLayers(c);
    if (layers > 1) n += copies * (layers - 1);
    // edgeStrips is boards across the finished part, once, not once per layer.
    if (c.edgeStrips && c.edgeStrips > 1) n += copies * (c.edgeStrips - 1);
  }
  return n;
}

function stockThick(id: string): number {
  const d = getCatalogItem(id)?.dims;
  if (/^lumber-/.test(id) && d?.width && d?.height) return Math.min(d.width, d.height);
  return d?.thickness ?? 0.75;
}

/** Layers a cut row is face-glued from: its thickness over its own stock's thickness (1 when it is solid). */
function rowLayers(c: CutLine): number {
  const id = (c.id ?? "").split("|")[0];
  if (!/^lumber-|^plywood-/.test(id) || !getCatalogItem(id)) return 1;
  const stock = stockThick(id);
  return c.thicknessIn > stock + 0.05 ? Math.max(2, Math.round(c.thicknessIn / stock)) : 1;
}

function boardFace(id: string): number | null {
  const item = getCatalogItem(id);
  if (!item || item.category !== "lumber" || item.formFactor !== "board") return null;
  const face = item.dims.width ?? 0;
  return face > 0 ? face : null;
}

function familyName(name: string): string {
  return name.replace(/ \d+$/, "");
}

type EdgeGroup = { id: string; label: string; face: number; parts: Map<string, SolidPart> };

function skipPart(p: Panel): boolean {
  return p.materialId === "hardware" || isBoughtHardwareName(p.name) || isBoundingDrawerPanel(p.name, p.type) || p.type === "drawer" || !/^lumber-|^plywood-/.test(p.materialId);
}

function partDims(p: Panel): { lengthIn: number; widthIn: number; thicknessIn: number } | null {
  if (p.blank) return { lengthIn: p.blank.lengthIn, widthIn: p.blank.widthIn, thicknessIn: p.blank.thicknessIn };
  if (p.polygon || p.strut) return null;
  return sheetCutDims(p.size.width, p.size.height, p.size.depth);
}

function cutAsSolidStick(p: Panel, dims: { lengthIn: number; widthIn: number; thicknessIn: number }): boolean {
  const sheetOrBoard = /^plywood-/.test(p.materialId) || (p.materialId === CATALOG_LUMBER_BIND && !/\blegs?\b/i.test(p.name));
  return sheetOrBoard && isSquareLumberStick(dims);
}

function laminateStepCovers(id: string): boolean {
  return /^plywood-/.test(id) || (/^lumber-/.test(id) && id !== "lumber-1x4-8");
}

/** Step wording stays in panel order. A part is included only when its cut row is glued. */
function edgeGroups(project: YardProject, cuts: CutLine[]): EdgeGroup[] {
  const glued = new Set(cuts.filter((c) => (c.edgeStrips ?? 0) > 1).map((c) => (c.id ?? "").split("|")[0]));
  const by = new Map<string, EdgeGroup>();
  for (const p of project.panels) {
    if (skipPart(p) || !glued.has(p.materialId)) continue;
    const face = boardFace(p.materialId);
    const dims = partDims(p);
    if (!face || !dims || stripsForWidth(dims.widthIn, face) <= 1) continue;
    const item = getCatalogItem(p.materialId);
    const label = namedStockDisplayName(project.prompt ?? "", item);
    let g = by.get(p.materialId);
    if (!g) {
      g = { id: p.materialId, label, face, parts: new Map() };
      by.set(p.materialId, g);
    }
    const key = `${familyName(p.name)}|${dims.lengthIn}|${dims.widthIn}`;
    const e = g.parts.get(key);
    if (e) e.qty += 1;
    else g.parts.set(key, { name: familyName(p.name), lengthIn: dims.lengthIn, widthIn: dims.widthIn, qty: 1 });
  }
  return [...by.values()];
}

function laminateLines(project: YardProject, cuts: CutLine[]): string[] {
  const noted = new Set(cuts.filter((c) => /Glue up \d+ layers/.test(c.notes ?? "") || rowLayers(c) > 1).map((c) => c.name.toLowerCase()));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of project.panels) {
    if (skipPart(p) || laminateStepCovers(p.materialId)) continue;
    const dims = partDims(p);
    const stock = stockThick(p.materialId);
    if (!dims || !(dims.thicknessIn > stock + 0.05) || cutAsSolidStick(p, dims)) continue;
    const name = familyName(p.name);
    const low = name.toLowerCase();
    if (![...noted].some((n) => low === n || low.endsWith(` ${n}`) || low.startsWith(`${n} `))) continue;
    const layers = Math.max(2, Math.round(dims.thicknessIn / stock));
    const label = namedStockDisplayName(project.prompt ?? "", getCatalogItem(p.materialId));
    const line = `${name}: ${layers} layers of ${label}`;
    if (seen.has(line)) continue;
    seen.add(line);
    out.push(line);
  }
  return out;
}

const OURS = /^(?:Glue up first|Glue the joints)$/;

/** Glue said in a step or a note, ignoring the boilerplate "edge-glued" / "face-glue" and the step this pass adds. */
export function realGlueSaid(project: YardProject, steps: AssemblyStep[]): boolean {
  const texts = [
    ...steps.filter((s) => !OURS.test(s.title)).map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`),
    ...(project.notes ?? []),
  ];
  return /\bglue/i.test(texts.join("\n").replace(/\bedge-glued\b/gi, "").replace(/\bface-glue[d]?\b/gi, ""));
}

const PREP = /^(?:Confirm|Cut|Read|Measure|Check|Mark|Before|Glue|Print|Count|Lay out)/i;

/** Right after the first cut (the blanks exist), before any step that drills, shapes or joins the glued parts. */
function insertBeforeAssembly(steps: AssemblyStep[], step: AssemblyStep): AssemblyStep[] {
  const cut = steps.findIndex((s) => /^Cut\b/i.test(s.title));
  const lead = steps.findIndex((s) => !PREP.test(s.title));
  const at = cut >= 0 ? cut + 1 : lead;
  const i = at < 0 ? steps.length : at;
  return [...steps.slice(0, i), step, ...steps.slice(i)].map((s, k) => ({ ...s, step: k + 1 }));
}

/** An earlier step already glues this part (its glue-up is not added again). */
function alreadyGlued(steps: AssemblyStep[], name: string): boolean {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const tail = words[words.length - 1] ?? name;
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // "Cushion top" is the cut step's "A Top": the last word is the part the earlier glue-up names.
  const re = words.length > 1 ? new RegExp(`\\b(?:${esc(name)}|${esc(tail)})s?\\b`, "i") : new RegExp(`\\b${esc(name)}s?\\b`, "i");
  return steps.some((s) => {
    const blob = `${s.title} ${s.description}`;
    // Only face-gluing counts: an edge glue-up ("Glue-up first: ... side by side") does not laminate the part.
    const glueUp = /Glue up \d+ layers|stack the layers|face[- ]to[- ]face|\blaminat/i.test(blob);
    return glueUp && re.test(blob);
  });
}

/** The glue-up (edge, lamination) right after the cut, before the glued parts are drilled, shaped or joined. */
export function withGlueUpStep(project: YardProject, steps: AssemblyStep[]): AssemblyStep[] {
  const cuts = closetCuts(project);
  const blob = steps.map((s) => `${s.title} ${s.description}`).join("\n");
  const bits: string[] = [];
  if (!/Glue-up first|edge-glued from boards laid side by side/i.test(blob)) {
    for (const g of edgeGroups(project, cuts)) {
      const talk = glueUpTalk(planSolidBoards([...g.parts.values()], g.face), g.label, g.face);
      if (talk) bits.push(talk);
    }
  }
  if (!/Glue up the thick parts|stack the layers with the edges flush/i.test(blob)) {
    const lams = laminateLines(project, cuts).filter((line) => !alreadyGlued(steps, line.split(":")[0] ?? ""));
    if (lams.length) bits.push(`${lams.join("; ")}. Spread glue on each face, stack the layers with the edges flush, clamp them flat and let them cure before shaping or drilling.`);
  }
  if (!bits.length) return steps;
  return insertBeforeAssembly(steps, {
    step: 0,
    title: "Glue up first",
    description: bits.join(" "),
    // Empty on purpose: a glue-up makes the blanks. Naming them here would count as installing them.
    partsUsed: [],
  });
}

function nameBlob(project: YardProject): string {
  return [...project.panels.map((p) => p.name), ...project.instances.map((i) => i.role ?? "")].join("\n");
}

function hasBrace(project: YardProject): boolean {
  return /\bbrace/i.test(nameBlob(project));
}

function hasUprightName(project: YardProject): boolean {
  return /\bupright/i.test(nameBlob(project));
}

/**
 * Family copy only: "a chair also gets back uprights" and the climb line "Braces keep the tread…".
 * A sentence that also buys hardware ("corner braces", screws through a back) stays.
 */
function absentPartSentence(sentence: string, project: YardProject): boolean {
  if (/\balso gets\b/i.test(sentence) && /\buprights?\b/i.test(sentence) && !hasUprightName(project)) return true;
  if (/^Braces keep\b/i.test(sentence) && !hasBrace(project)) return true;
  return false;
}

function treadCount(project: YardProject): number {
  return project.panels.filter((p) => /\btread\b/i.test(p.name)).length;
}

function ownSentence(sentence: string, project: YardProject): string {
  if (sentence === "Square the tread before the braces." && !hasBrace(project)) return "Square the tread.";
  if (absentPartSentence(sentence, project)) return "";
  const n = treadCount(project);
  if (n > 1 && /^One climb step at (.+)\.$/.test(sentence)) return `${n} human steps (each ${sentence.slice("One climb step at ".length, -1)}).`;
  if (n > 1 && sentence === "Weight-bearing human step.") return "Weight-bearing human steps.";
  return sentence;
}

function ownProse(text: string, project: YardProject): string {
  return text
    .split(/(?<=\.)\s+/)
    .map((s) => ownSentence(s, project))
    .filter(Boolean)
    .join(" ");
}

/**
 * Step sentences name this build's parts. A family line that names a part the build does not
 * have ("back uprights" on a stool, "braces" when nothing is a brace) is left out. A climb
 * count follows the treads on the bench.
 */
export function sentencesFromOwnParts(project: YardProject, steps: AssemblyStep[]): AssemblyStep[] {
  const n = treadCount(project);
  return steps.map((s) => {
    let title = s.title;
    if (/^Brace the step frame$/i.test(title) && !hasBrace(project)) {
      const rails = (s.partsUsed ?? []).filter((name) => /\brail\b/i.test(name));
      title = rails.length ? "Fasten the rails" : "Fasten the frame";
    }
    if (n > 1) title = title.replace(/weight-bearing climb step$/i, `${n} weight-bearing climb steps`);
    const description = ownProse(s.description, project);
    const tips = s.tips ? ownProse(s.tips, project) : s.tips;
    return { ...s, title, description, tips: tips || undefined };
  });
}
