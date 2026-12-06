/**
 * A feature the person asked for (feet, handles, casters, a sliding door, a shelf) is read once.
 * The build's own feature builder adds it, or a plain note names it as not built.
 * A feature in the words never disappears without one of those two.
 */
import type { Panel, YardProject } from "./types";
import { headPhrase, typedHeadNoun } from "./headNoun";
import { featureTail, typedCounts } from "./typedFeatures";
import { ROLLING, isCasterPart } from "./casterParts";
import { takesCasters, withCasters } from "./typedModifiers";
import { inchFrac } from "./inchText";
import { restateOverall } from "./modelSize";
import { foodSurfaceText } from "./foodSurface";

export const ASKED_FEATURES = ["legs", "feet", "handles", "pulls", "casters", "drawer rails", "sliding doors", "back", "lid", "shelf"] as const;
export type AskedFeature = (typeof ASKED_FEATURES)[number];

const HEAD_IS: Partial<Record<AskedFeature, RegExp>> = {
  legs: /^legs?$/,
  feet: /^(?:feet|foot)$/,
  handles: /^handles?$/,
  pulls: /^(?:pulls?|knobs?)$/,
  casters: /^(?:casters?|castors?|wheels?)$/,
  back: /^backs?$/,
  lid: /^lids?$/,
  shelf: /^shel(?:f|ves)$/,
  "sliding doors": /^doors?$/,
};

const WORD: Record<AskedFeature, RegExp> = {
  legs: /\blegs?\b/,
  feet: /\bfeet\b/,
  handles: /\bhandles?\b/,
  pulls: /\b(?:pulls?|knobs?)\b(?![\s-]*outs?\b)/,
  casters: /\b(?:casters?|castors?|wheels?)\b/,
  "drawer rails": /\bdrawer\s+(?:rails?|slides?)\b|\b(?:with|on)\s+(?:drawer\s+)?slides?\b(?![\s-]*outs?\b)/,
  "sliding doors": /\b(?:sliding|bypass|slider)\s+(?:glass\s+)?doors?\b|\bdoors?\s+that\s+slide\b/,
  back: /\bbacks?\b/,
  lid: /\blids?\b/,
  shelf: /\bshel(?:f|ves)\b/,
};

/** Said once, in the person's words: "feet", "a lid", "sliding doors". */
const SAID: Record<AskedFeature, string> = {
  legs: "legs",
  feet: "feet",
  handles: "handles",
  pulls: "pulls",
  casters: "casters",
  "drawer rails": "drawer rails",
  "sliding doors": "sliding doors",
  back: "a back",
  lid: "a lid",
  shelf: "a shelf",
};

/** Handles or feet typed in a bought material are hardware, not wood parts cut from the board. */
const BOUGHT = /\b(?:metal|brass|steel|stainless|iron|aluminum|aluminium|chrome|copper|nickel|galvanized|leather|rope|rubber|plastic|silicone|felt|cork|gold|black)\s+(?:handles?|feet|foot|pulls?)\b/;

const PLAY_SLIDE = /\b(?:forts?|play\s*sets?|playsets?|playhouses?|playgrounds?|swing\s*sets?|swingsets?|bunk\s*beds?|loft\s*beds?|tree\s*houses?|treehouses?|jungle\s*gyms?|climbers?|climbing|slides?\s+for\s+kids|kids?\s+slides?)\b/;

const NEG = (w: string) => new RegExp(`\\b(?:no|without|w/o|minus)\\s+(?:a\\s+|an\\s+|any\\s+|the\\s+)?(?:[a-z]+\\s+){0,3}?${w}`);

/**
 * The features asked for, each once.
 * "wheels" is casters and "knobs" are pulls.
 * "table for my feet" and "handle with care" are not those features.
 */
export function askedFeatures(prompt: string): AskedFeature[] {
  const lower = prompt
    .toLowerCase()
    .replace(/\bhandle with care\b/g, " ")
    .replace(/\bfor\s+(?:my|the|your|our|his|her|their)\s+feet\b/g, " ");
  const head = typedHeadNoun(lower);
  const tail = featureTail(lower);
  const out: AskedFeature[] = [];
  const take = (f: AskedFeature, where: string) => {
    if (out.includes(f)) return;
    const re = WORD[f];
    if (head && HEAD_IS[f]?.test(head) && !re.test(tail)) return;
    const m = where.match(re);
    if (!m) return;
    // A slide on a fort, playset or bunk bed is a play slide, not drawer hardware.
    if (f === "drawer rails" && !/drawer/.test(m[0]) && PLAY_SLIDE.test(lower)) return;
    if (NEG(m[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(where)) return;
    // "2 feet", "four feet", and "six feet tall" are a length. "with feet" is the feature.
    if (f === "feet" && /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+feet\b|\bfeet\s+(?:tall|high|long|wide|deep|across)\b/.test(where)) return;
    // "with 0 shelves" asks for none.
    if (f === "shelf" && typedCounts(lower).shelves === 0) return;
    out.push(f);
  };
  // A compound can sit on the noun ("sliding door cabinet") or after it.
  take("sliding doors", lower);
  take("drawer rails", lower);
  for (const f of ASKED_FEATURES) {
    if (f === "sliding doors" || f === "drawer rails") continue;
    take(f, tail);
  }
  if (!out.includes("casters") && ROLLING.test(lower) && !/\brolling\s+pin\b/.test(lower)) out.push("casters");
  return out;
}

const hasDoor = (p: YardProject) => p.panels.some((x) => x.type === "door" && x.name !== "Sliding door");
const hasDrawer = (p: YardProject) => p.panels.some((x) => x.type === "drawer" || /drawer front/i.test(x.name));

/** The feature is already a real part (or the hardware the family hangs on a door or drawer). */
export function featurePresent(p: YardProject, f: AskedFeature): boolean {
  const names = p.panels.map((x) => x.name);
  if (f === "legs") return names.some((n) => /\blegs?\b/i.test(n));
  if (f === "feet") return names.some((n) => /^Foot \d+$/.test(n));
  if (f === "handles") return names.some((n) => /^Handle \d+$/.test(n)) || hasDoor(p) || hasDrawer(p);
  if (f === "pulls") return hasDoor(p) || hasDrawer(p) || names.some((n) => /\b(?:pulls?|knobs?)\b/i.test(n));
  if (f === "casters") return p.panels.some(isCasterPart);
  if (f === "drawer rails") return hasDrawer(p);
  if (f === "sliding doors") return names.some((n) => n === "Sliding door" || n === "Sliding track");
  if (f === "back") return p.panels.some((x) => x.type === "back");
  if (f === "lid") return names.some((n) => /\blid\b/i.test(n));
  return p.panels.some((x) => (x.type === "shelf" || /\bshelf\b/i.test(x.name)) && !/\b(?:rails?|cleats?|supports?|pins?|brackets?)\b/i.test(x.name));
}

function thing(prompt: string): string {
  const phrase = headPhrase(prompt).replace(/\s+/g, " ").trim();
  return phrase || "build";
}

function noteFor(f: AskedFeature, prompt: string): string {
  const one = f === "back" || f === "lid" || f === "shelf";
  return `You asked for ${SAID[f]}. This ${thing(prompt)} is built without ${one ? "one" : "them"}.`;
}

const floorStanding = (p: YardProject) =>
  !!p.panels.length && !p.historic && !p.displayOnly && p.assumptions?.installMode !== "wall" && p.assumptions?.installMode !== "alcove" && p.overall.width >= 6 && p.overall.depth >= 4;

/** Four blocks under the corners. The rest of the piece rides on them. */
function liftOnBlocks(p: YardProject, o: { word: string; h: number; face: number }): YardProject | null {
  if (!floorStanding(p)) return null;
  if (p.panels.some((x) => isCasterPart(x) || new RegExp(`^${o.word} \\d+$`).test(x.name))) return null;
  const body = p.panels.filter((x) => x.materialId !== "hardware");
  if (!body.length) return null;
  const minY = Math.min(...body.map((x) => x.position.y));
  const low = body.filter((x) => x.position.y <= minY + 0.15);
  const bear = low.length ? low : body;
  const x0 = Math.min(...bear.map((x) => x.position.x));
  const x1 = Math.max(...bear.map((x) => x.position.x + x.size.width));
  const z0 = Math.min(...bear.map((x) => x.position.z));
  const z1 = Math.max(...bear.map((x) => x.position.z + x.size.depth));
  if (x1 - x0 < o.face * 2 || z1 - z0 < o.face) return null;
  const mat = o.h > 1 && o.face === 1.5
    ? "lumber-2x2-8"
    : body.slice().sort((a, b) => b.size.width * b.size.depth - a.size.width * a.size.depth)[0].materialId || p.primaryMaterialId;
  const up = p.panels.map((x) => ({ ...x, position: { ...x.position, y: x.position.y - minY + o.h } }));
  const corners: [number, number][] = [
    [x0, z1 - o.face],
    [x1 - o.face, z1 - o.face],
    [x0, z0],
    [x1 - o.face, z0],
  ];
  const blocks: Panel[] = corners.map(([x, z], i) => ({
    id: `${p.id}-${o.word.toLowerCase().replace(/\s+/g, "-")}-${i + 1}`,
    type: "cleat",
    name: `${o.word} ${i + 1}`,
    materialId: mat,
    position: { x, y: 0, z },
    size: { width: o.face, height: o.h, depth: o.face },
  } as Panel));
  const overall = { ...p.overall, height: Math.round((p.overall.height + o.h) * 1000) / 1000 };
  const saidH = inchFrac(overall.height);
  const notes = [...(p.notes ?? [])].map((n) => (/^Assumed [^"]+" tall/.test(n) ? n.replace(/^Assumed [^"]+" tall/, `Assumed ${saidH}" tall`) : n));
  const line = o.word === "Foot"
    ? `Four wood feet glue under the corners and lift it ${inchFrac(o.h)}".`
    : `Four wood legs glue under the corners and lift it ${inchFrac(o.h)}".`;
  return restateOverall({ ...p, panels: [...up, ...blocks], overall, notes: [...notes, line] }, p.overall, overall);
}

/** Two wood grips on the top, one at each short end. A door or drawer already has its own pull. */
function addHandles(p: YardProject): YardProject | null {
  if (!floorStanding(p) || hasDoor(p) || hasDrawer(p)) return null;
  if (p.overall.height > 8) return null;
  const body = p.panels.filter((x) => x.materialId !== "hardware");
  if (!body.length) return null;
  const mat = body.slice().sort((a, b) => b.size.width * b.size.depth - a.size.width * a.size.depth)[0].materialId || p.primaryMaterialId;
  const x0 = Math.min(...body.map((x) => x.position.x));
  const x1 = Math.max(...body.map((x) => x.position.x + x.size.width));
  const y1 = Math.max(...body.map((x) => x.position.y + x.size.height));
  const z0 = Math.min(...body.map((x) => x.position.z));
  const z1 = Math.max(...body.map((x) => x.position.z + x.size.depth));
  const alongX = x1 - x0 >= z1 - z0;
  const long = alongX ? x1 - x0 : z1 - z0;
  const hw = Math.min(4, Math.max(2, long / 4));
  const hd = 0.75;
  // A grip screws to the outside face of each short end, flush with its top edge, so it bears on the wall it screws through.
  const y0 = Math.min(...body.map((x) => x.position.y));
  const hh = Math.min(1, y1 - y0);
  const spots = [0, 1].map((i) => {
    if (alongX) {
      const x = i === 0 ? x0 - hd : x1;
      return { x, y: y1 - hh, z: (z0 + z1) / 2 - hw / 2, w: hd, h: hh, d: hw };
    }
    const z = i === 0 ? z0 - hd : z1;
    return { x: (x0 + x1) / 2 - hw / 2, y: y1 - hh, z, w: hw, h: hh, d: hd };
  });
  const handles: Panel[] = spots.map((s, i) => ({
    id: `${p.id}-handle-${i + 1}`,
    type: "rail",
    name: `Handle ${i + 1}`,
    materialId: mat,
    position: { x: s.x, y: s.y, z: s.z },
    size: { width: s.w, height: s.h, depth: s.d },
  } as Panel));
  const overall = alongX
    ? { ...p.overall, width: Math.round((p.overall.width + 2 * hd) * 1000) / 1000 }
    : { ...p.overall, depth: Math.round((p.overall.depth + 2 * hd) * 1000) / 1000 };
  const notes = [...(p.notes ?? []), "Two wood handles screw to the outside of the ends, so there is a place to hold it."];
  return restateOverall({ ...p, panels: [...p.panels, ...handles], overall, notes }, p.overall, overall);
}

/**
 * Build each asked feature the piece can take. Anything left over is named in a note.
 * Hardware that belongs on Buy (casters, slides, a track, pulls) stays with the part that needs it.
 */
export function withFeatureContract(p: YardProject, prompt: string): YardProject {
  // Stick and pipe builds (instances only) name their members differently: leave them as built.
  if (!prompt || p.refused || !p.panels.length) return p;
  const asked = askedFeatures(prompt);
  if (!asked.length) return p;
  let next = p;
  for (const f of asked) {
    if (featurePresent(next, f)) continue;
    if (f === "casters" && takesCasters(next)) {
      next = withCasters(next, prompt);
      continue;
    }
    if (f === "legs" && next.overall.height <= 12 && !next.panels.some((x) => /\blegs?\b/i.test(x.name))) {
      const stood = liftOnBlocks(next, { word: "Stand leg", h: 4, face: 1.5 });
      if (stood) {
        next = stood;
        continue;
      }
    }
    if (f === "feet" && !BOUGHT.test(prompt.toLowerCase())) {
      const stood = liftOnBlocks(next, { word: "Foot", h: 0.75, face: 1.5 });
      if (stood) {
        next = stood;
        continue;
      }
    }
    if (f === "handles" && !BOUGHT.test(prompt.toLowerCase()) && !foodSurfaceText(prompt, next.name ?? "")) {
      const held = addHandles(next);
      if (held) {
        next = held;
        continue;
      }
    }
  }
  const missing = asked.filter((f) => !featurePresent(next, f));
  if (!missing.length) return next;
  const have = new Set(next.notes ?? []);
  // Handles the notes already name are bought as a pair on Buy, so they are not "built without".
  const boughtHandles = (next.notes ?? []).some((n) => /\bhandles?\b/i.test(n));
  const notes = missing
    .filter((f) => !(f === "handles" && boughtHandles))
    .map((f) => (BOUGHT.test(prompt.toLowerCase()) && f === "feet" ? `You asked for ${prompt.toLowerCase().match(BOUGHT)![0]}. This ${thing(prompt)} is built without them — buy them and fit them after the finish.` : noteFor(f, prompt)))
    .filter((n) => !have.has(n));
  return notes.length ? { ...next, notes: [...(next.notes ?? []), ...notes] } : next;
}
