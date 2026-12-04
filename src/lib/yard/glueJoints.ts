/**
 * Glued work read off the cut list, shared by Buy and the steps.
 * An edge-glued row (strips wider than the board) and a laminated row (the "Glue up N layers" note)
 * are the glued joints. Buy keeps a wood-glue line sized by that joint count, and a glue-up step
 * with clamp guidance is placed before the step that fastens those parts.
 */
import { getCatalogItem } from "./catalog";
import { usesHotGlue } from "./adhesive";
import { GLUE_TRIM_IN, glueUpTalk } from "./solidStock";
import { closetCuts } from "./report";
import type { AssemblyStep, CutLine, YardProject } from "./types";

/** Edge joints (strips minus one, per part) and laminations (layers minus one, per part), from the cut rows. */
export function glueJointCount(project: YardProject, cuts: CutLine[] = closetCuts(project)): number {
  if (usesHotGlue(getCatalogItem(project.primaryMaterialId))) return 0;
  let n = 0;
  for (const c of cuts) {
    const layers = Number(/Glue up (\d+) layers/.exec(c.notes ?? "")?.[1] ?? 0);
    const plies = layers > 1 ? layers : 1;
    const copies = c.quantity / plies;
    if (layers > 1) n += copies * (layers - 1);
    // edgeStrips is boards across the finished part, once, not once per layer.
    if (c.edgeStrips && c.edgeStrips > 1) n += copies * (c.edgeStrips - 1);
  }
  return n;
}

function edgeTalks(cuts: CutLine[]): string[] {
  const by = new Map<string, { label: string; face: number; ups: { name: string; qty: number; strips: number; blankLengthIn: number; widthIn: number }[] }>();
  for (const c of cuts) {
    if (!c.edgeStrips || c.edgeStrips <= 1) continue;
    const id = (c.id ?? "").split("|")[0];
    const face = getCatalogItem(id)?.dims.width ?? c.widthIn;
    let g = by.get(c.material);
    if (!g) {
      g = { label: c.material, face, ups: [] };
      by.set(c.material, g);
    }
    const layers = Number(/Glue up (\d+) layers/.exec(c.notes ?? "")?.[1] ?? 0);
    const copies = layers > 1 ? c.quantity / layers : c.quantity;
    const span = Math.max(c.lengthIn, c.widthIn);
    g.ups.push({ name: c.name, qty: copies, strips: c.edgeStrips, blankLengthIn: span + GLUE_TRIM_IN, widthIn: Math.min(c.lengthIn, c.widthIn) });
  }
  return [...by.values()].map((g) => glueUpTalk({ boards: 1, glueUps: g.ups }, g.label, g.face)).filter(Boolean);
}

function laminateLines(cuts: CutLine[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of cuts) {
    const layers = /Glue up (\d+) layers/.exec(c.notes ?? "")?.[1];
    if (!layers) continue;
    const line = `${c.name}: ${layers} layers of ${c.material}`;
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
  const fam = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`\\b${fam}s?\\b`, "i");
  return steps.some((s) => {
    const blob = `${s.title} ${s.description}`;
    const glueUp = /^Glue up\b/i.test(s.title) || /Glue-up first|Glue up \d+ layers|stack the layers/i.test(blob);
    return glueUp && re.test(blob);
  });
}

/** The glue-up (edge, lamination) right after the cut, before the glued parts are drilled, shaped or joined. */
export function withGlueUpStep(project: YardProject, steps: AssemblyStep[]): AssemblyStep[] {
  const cuts = closetCuts(project);
  const blob = steps.map((s) => `${s.title} ${s.description}`).join("\n");
  const bits: string[] = [];
  if (!/Glue-up first|edge-glued from boards laid side by side/i.test(blob)) {
    for (const talk of edgeTalks(cuts)) if (talk) bits.push(talk);
  }
  if (!/Glue up the thick parts|stack the layers with the edges flush/i.test(blob)) {
    const lams = laminateLines(cuts).filter((line) => !alreadyGlued(steps, line.split(":")[0] ?? ""));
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
