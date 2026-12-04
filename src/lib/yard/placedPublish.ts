/**
 * The published step sentence, after the screw pass has counted.
 *
 * Templates name a part, a letter, or a stick tally before they know what is already
 * standing. This pass keeps the step order and rewrites only the words: a part name
 * the maker says, a real part count, and no claim about a part a later step still places.
 */
import { placementIndex } from "./placeEveryPart";
import { roleNoun } from "./roleCount";
import { countPlural, cutListName } from "./shopPlural";
import type { AssemblyStep, YardProject } from "./types";

const PART_WORDS = new Set([
  "back", "backs", "top", "tops", "bottom", "bottoms", "upright", "uprights", "shelf", "shelves",
  "divider", "dividers", "seat", "seats", "leg", "legs", "rail", "rails", "door", "doors",
  "apron", "aprons", "tread", "treads", "drawer", "drawers", "side", "sides", "end", "ends",
  "panel", "panels", "support", "supports", "cleat", "cleats", "step", "sloped", "hanging",
  "cubby", "center", "centre", "left", "right", "front", "upper", "lower", "rod", "rods",
  "post", "posts", "headboard", "head", "neck", "necks", "body", "bodies", "snout", "snouts",
  "ear", "ears", "tail", "tails", "floor", "lid", "kick", "counter", "desktop", "wall", "cleat", "jar", "lip", "lips",
]);

const BASE = /Lay the [^.]{0,80}? flat on the bench, square to the marks: the base the (?:next parts fasten to|rest fastens to)\. The finished piece goes on the wall once it is built\./g;

const PREP = /^(?:confirm|cut|read|lay out|do not|print|count|mark|glue up|join sheet)\b/i;
/** Direction and index words. They are not a part just because a part's name starts with them. */
const NOT_A_PART = new Set(["left", "right", "front", "upper", "lower", "center", "centre", "step", "sloped", "inner", "outer", "each", "both"]);

function esc(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** "Step 1 back rail" with a second step is the lower back rail. A lone step keeps the words after the index. */
export function indexedName(project: YardProject, name: string): string {
  const m = name.match(/^Step\s+(\d+)\s+(.+)$/i);
  if (!m) return name;
  const tail = m[2];
  const nums = [...new Set(project.panels.flatMap((q) => {
    const hit = q.name.match(new RegExp(`^Step\\s+(\\d+)\\s+${esc(tail)}$`, "i"));
    return hit ? [Number(hit[1])] : [];
  }))].sort((a, b) => a - b);
  if (nums.length < 2) return tail;
  const rank = nums.indexOf(Number(m[1]));
  const word = nums.length === 2 ? (rank === 0 ? "lower" : "upper") : rank === 0 ? "lowest" : rank === nums.length - 1 ? "upper" : "middle";
  return `${word} ${tail}`;
}

function rewriteIndexes(project: YardProject, text: string): string {
  const names = [...new Set(project.panels.map((p) => p.name))].filter((n) => /^Step\s+\d+\s+/i.test(n)).sort((a, b) => b.length - a.length);
  let t = text;
  for (const name of names) t = t.replace(new RegExp(esc(name), "g"), indexedName(project, name));
  return t.replace(/\bStep\s+(?=(?:back|front|left|right|side|top)\b)/g, "");
}

/** Names a plate letter can sit in front of: the part, its cut-list family, and the plain part words. */
export function spokenNames(project: YardProject): string[] {
  const names = new Set<string>(PART_WORDS);
  const add = (name: string) => {
    const n = name.replace(/^Step\s+\d+\s+/i, "").trim();
    if (n.length < 3) return;
    names.add(n);
    names.add(countPlural(n, 2));
  };
  for (const p of project.panels) {
    add(p.name);
    add(cutListName(p.name, p.type));
  }
  for (const part of project.shape?.parts ?? []) add(part.name);
  for (const inst of project.instances) if (inst.role && inst.role !== "member") add(inst.role);
  return [...names].sort((a, b) => b.length - a.length);
}

const LETTER_RUN = String.raw`(?:[A-Z]{1,2}\s*,\s*)*(?:[A-Z]{1,2}\s+and\s+)?[A-Z]{1,2}`;
/** The captured run is a plate letter only when it is actually uppercase. "to end" is not "TO end". */
const UPPER_RUN = new RegExp(`^${LETTER_RUN}$`);

/** "E tops", "D Seat", "B, E and G Aprons", "H Knee dividers". "Mark A, B, C", "A short jack", and "end to end" are not. */
export function bareLetterLabels(text: string, names: readonly string[] = [...PART_WORDS], shared: ReadonlySet<string> = new Set()): string[] {
  const out: string[] = [];
  for (const name of names) {
    const re = new RegExp(String.raw`\b(${LETTER_RUN})\s+${esc(name)}\b`, "gi");
    for (const m of text.matchAll(re)) {
      if (!UPPER_RUN.test(m[1])) continue;
      // A letter that tells apart two different-sized parts with this name is the label doing its job (sharedNames).
      const after = text.slice(m.index! + m[0].length - name.length).toLowerCase();
      if ([...shared].some((n) => after.startsWith(n) && !/^[a-z0-9]/.test(after.slice(n.length)))) continue;
      out.push(m[0]);
    }
  }
  if (/\bStep\s+\d+\b/.test(text)) out.push("Step N");
  return out;
}

/** Names two parts of different sizes share ("Top" 40x40 and "Top" 34 1/2x11 3/4): the letter is what tells them apart. */
export function sharedNames(project: YardProject): Set<string> {
  const dims = (q: YardProject["panels"][number]) => [q.size.width, q.size.height, q.size.depth].map((v) => Math.round(v * 64)).sort((a, b) => a - b).join("x");
  const by = new Map<string, Set<string>>();
  for (const p of project.panels) {
    const key = p.name.trim().toLowerCase();
    by.set(key, (by.get(key) ?? new Set()).add(dims(p)));
  }
  // The cut-list word too ("both A seats", "both E walls"): two sizes answer to it.
  for (const p of project.panels) {
    const key = `\u0000${cutListName(p.name, p.type).toLowerCase().replace(/^(?:left|right|front|back|upper|lower|inner|outer)\s+/, "")}`;
    by.set(key, (by.get(key) ?? new Set()).add(dims(p)));
  }
  const out = new Set<string>();
  for (const [raw, set] of by) if (set.size > 1) {
    const key = raw.replace(/^\u0000/, "");
    out.add(key);
    out.add(countPlural(key, 2).toLowerCase());
  }
  return out;
}

function stripLetters(text: string, names: readonly string[], shared: ReadonlySet<string> = new Set()): string {
  let t = text;
  let strippedFloor = false;
  for (const name of names) {
    t = t.replace(new RegExp(String.raw`\b(${LETTER_RUN})\s+(${esc(name)})\b`, "gi"), (full, letters: string, said: string, at: number, whole: string) => {
      if (!UPPER_RUN.test(letters)) return full;
      // The letter stays where the name alone could be either of two different parts.
      // The name, or a longer shared name it starts ("Tread" in "D Tread 1"), could be either of two parts.
      const after = whole.slice(at + full.length - said.length).toLowerCase();
      if ([...shared].some((n) => after.startsWith(n) && !/^[a-z0-9]/.test(after.slice(n.length)))) return full;
      // "on the E floor" names the Floor part. Bare "on the floor, square" is the room, and a tabletop step must not say it.
      if (/^floor$/i.test(said)) strippedFloor = true;
      return said;
    });
  }
  if (strippedFloor) t = t.replace(/\bon the floor, square to the marks\b/gi, "on the Floor and square it to the marks");
  return t.replace(/[ \t]{2,}/g, " ").replace(/ +([,.;:])/g, "$1");
}

function roleAt(project: YardProject, steps: AssemblyStep[]): Map<string, number> {
  const roles = new Set<string>(project.shape?.parts?.map((p) => p.name) ?? []);
  const at = new Map<string, number>();
  steps.forEach((s, i) => {
    for (const u of s.partsUsed ?? []) if (roles.has(u) && !at.has(u)) at.set(u, i);
  });
  return at;
}

function retitleShape(project: YardProject, steps: AssemblyStep[]): AssemblyStep[] {
  const at = roleAt(project, steps);
  if (!at.size) return steps;
  const first = Math.min(...at.values());
  return steps.map((s, i) => {
    const own = (s.partsUsed ?? []).find((u) => at.get(u) === i);
    if (!own) return s;
    const later = [...at.entries()].filter(([, j]) => j > i).map(([role]) => role);
    const allRoles = [...at.keys()].sort((a, b) => b.length - a.length);
    // "axle" is not named by "axle blocks": a longer role that contains the word is that other part.
    const names = (role: string) => {
      let t = s.title;
      for (const r of allRoles) if (r !== role && r.length > role.length && new RegExp(`\\b${esc(role)}\\b`, "i").test(r)) t = t.replace(new RegExp(`\\b${esc(r)}s?\\b`, "gi"), " ");
      return new RegExp(`\\b${esc(role)}\\b`, "i").test(t);
    };
    if (!later.some(names)) return s;
    const seen = project.instances.filter((inst) => (inst.role ?? "member") === own).length;
    const counted = roleNoun(project, own, seen);
    // A real part count (one body, four legs) replaces a stick tally. Otherwise the template's own tally stays: "54 boiler pieces" is one boiler.
    const tally = s.title.match(/—\s*(\d+\s+.+)$/)?.[1];
    const said = counted.n !== seen || !tally ? `${counted.n} ${counted.word}` : tally;
    // "Stand" only for parts the step stands plumb; a chassis that lies flat is set.
    const stands = new RegExp(`\\b(?:${esc(own)}s?|${esc(counted.word)})\\b[^.]*\\bstands? plumb\\b`, "i").test(s.description ?? "");
    const title = i === first && stands ? `Stand the ${said}` : `Set the ${said}`;
    return { ...s, title };
  });
}

function countPhrases(project: YardProject, text: string): string {
  let t = text;
  for (const part of project.shape?.parts ?? []) {
    const seen = project.instances.filter((i) => (i.role ?? "member") === part.name).length;
    if (!(seen > part.count)) continue;
    const from = `${seen} ${countPlural(part.name, seen)}`;
    const { n, word } = roleNoun(project, part.name, seen);
    t = t.replace(new RegExp(`\\b${esc(from)}\\b`, "g"), `${n} ${word}`);
  }
  return t;
}

const BUILD = (s: AssemblyStep) => !PREP.test(s.title);

/** A step that really puts a part in place: not a prep, cut or check step, and it lists a real part. */
const PLACES = (s: AssemblyStep) => BUILD(s) && !/^(?:Cut|Glue up|Join sheet splices|Level it|Check)\b/i.test(s.title) && (s.partsUsed ?? []).some((n) => n !== "*");

/**
 * "Set the X on the standing case" is only true once an earlier step stood part of the case. Steps move after
 * placement (the bottom of a pipe cabinet goes later), so this is checked on the final order: before any step
 * placed a part, the line is the release base sentence again.
 */
function standingCaseInOrder(steps: AssemblyStep[]): AssemblyStep[] {
  let seen = false;
  return steps.map((s) => {
    const was = seen;
    if (PLACES(s)) seen = true;
    if (was) return s;
    const fix = (t: string) => t.replace(/Set the ([^.]{1,80}?) on the standing case\. The finished piece goes on the wall once it is built\./g, "Lay the $1 flat on the bench, square to the marks: the base the next parts fasten to. The finished piece goes on the wall once it is built.");
    const description = fix(s.description ?? "");
    return description === (s.description ?? "") ? s : { ...s, description };
  });
}

function dropFalseBase(steps: AssemblyStep[]): AssemblyStep[] {
  let seen = false;
  return steps.map((s) => {
    const desc = s.description ?? "";
    const hit = BASE.test(desc);
    BASE.lastIndex = 0;
    if (!hit) {
      if (BUILD(s)) seen = true;
      return s;
    }
    const rest = desc.replace(BASE, " ").replace(/\s+/g, " ").trim();
    BASE.lastIndex = 0;
    // Drop it when the case is already started, or this step already stands or nails the part on.
    // A first step that really is the base keeps the sentence (the popsicle arches).
    const contradicts = /\b(?:stand the|nail the|screw the \w+ onto)\b/i.test(desc);
    const before = seen;
    const drop = seen || contradicts;
    if (BUILD(s)) seen = true;
    if (!drop) return s;
    // Before any step stood part of the case there is no standing case to set it on.
    let description = rest || (before ? "Set it on the standing case. The finished piece goes on the wall once it is built." : "The finished piece goes on the wall once it is built.");
    // The dropped line was the only sentence that both named the back and fastened it.
    // Keep that fact, without the false "lay it flat, it is the base".
    const fastensBack = (sentence: string) => /\bback\b/i.test(sentence) && /\b(?:attach|fasten|screw|nail|glue)\b/i.test(sentence) && !/\bstuds?\b/i.test(sentence);
    if (/\bback\b/i.test(desc) && !description.split(/(?<=[.!?])\s+/).some(fastensBack)) {
      description = `${description} The back goes on with the uprights, and the other parts fasten to that frame.`.trim();
    }
    return { ...s, description };
  });
}

/** A part word in this sentence, ignoring "back edge" and "back of". Shelves names a shelf. */
export function mentionedFamilies(sentence: string): string[] {
  const out = new Set<string>();
  const re = /\b([A-Za-z]+)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sentence))) {
    const word = m[1].toLowerCase();
    const stem = word.replace(/ves$/, "f").replace(/ies$/, "y").replace(/(?<=[a-z]{3})s$/, "");
    if (NOT_A_PART.has(word) || NOT_A_PART.has(stem)) continue;
    // The room: "the floor", "the wall". A Floor rail still names its rail.
    if (word === "floor" || stem === "floor" || word === "wall" || stem === "wall" || word === "stud" || stem === "stud") continue;
    if (!PART_WORDS.has(word) && !PART_WORDS.has(stem)) continue;
    const after = sentence.slice(m.index + m[0].length);
    const prior = sentence.slice(0, m.index);
    if (/^\s+(?:edges?|of|face|faces|ends?)\b/i.test(after)) continue;
    // "measured top to top" and "top edge" locate a face. They do not name the Top.
    if ((word === "top" || stem === "top") && (/\b(?:measured|to)\s+$/i.test(prior) || /^\s+to\s+top\b/i.test(after) || /^\s+edge\b/i.test(after))) continue;
    out.add(stem.length > 2 ? stem : word);
  }
  return [...out];
}

/**
 * Families a build step names that a later step is the one to place.
 * Cut and confirm steps name the pieces to cut; they are not assembly claims.
 * A synonym (shelves / shelf) counts. A near word (back edge) does not.
 */
export function unplacedFamilies(project: YardProject, steps: AssemblyStep[]): string[] {
  const at = placementIndex(project, steps);
  const when = new Map<string, number>();
  for (const p of project.panels) {
    const i = at.get(p.id);
    if (i == null) continue;
    for (const fam of mentionedFamilies(p.name)) {
      const prev = when.get(fam);
      if (prev == null || i < prev) when.set(fam, i);
    }
  }
  // A step that lists the part places it, even when the wording is "sit each shelf on its cleat".
  steps.forEach((s, i) => {
    for (const name of s.partsUsed ?? []) {
      for (const fam of mentionedFamilies(name)) {
        const prev = when.get(fam);
        if (prev == null || i < prev) when.set(fam, i);
      }
    }
  });
  const targets = (sentence: string) => {
    const out: string[] = [];
    for (const m of sentence.matchAll(/\brests on (?:the top of )?([^.;]+)/gi)) out.push(...mentionedFamilies(m[1]));
    for (const m of sentence.matchAll(/\balready on\b/gi)) out.push(...mentionedFamilies(sentence.slice(0, m.index)));
    for (const m of sentence.matchAll(/\b(?:into|through) (?:the |each |every |its )?(?:nearest )?([^.;,]{0,60})/gi)) out.push(...mentionedFamilies(m[1]));
    return out;
  };
  const out: string[] = [];
  steps.forEach((s, i) => {
    if (!BUILD(s)) return;
    for (const sentence of (s.description ?? "").split(/(?<=[.!?])\s+/)) {
      for (const fam of targets(sentence)) {
        const j = when.get(fam);
        if (j != null && j > i) out.push(`${s.title} names ${fam} before it is placed`);
      }
    }
  });
  return out;
}

/** "nearest shelf or top" names only the one that is already placed. */
function nearestPlaced(project: YardProject, steps: AssemblyStep[]): AssemblyStep[] {
  const at = placementIndex(project, steps);
  const when = new Map<string, number>();
  for (const p of project.panels) {
    const i = at.get(p.id);
    if (i == null) continue;
    for (const fam of mentionedFamilies(p.name)) {
      const prev = when.get(fam);
      if (prev == null || i < prev) when.set(fam, i);
    }
  }
  return steps.map((s, i) => {
    if (!/nearest shelf or top/i.test(s.description ?? "")) return s;
    const shelfLate = (when.get("shelf") ?? -1) > i;
    const topLate = (when.get("top") ?? -1) > i;
    let description = s.description ?? "";
    if (shelfLate && !topLate) description = description.replace(/nearest shelf or top/gi, "nearest top");
    else if (topLate && !shelfLate) description = description.replace(/nearest shelf or top/gi, "nearest shelf");
    return description === s.description ? s : { ...s, description };
  });
}

export function publishSteps(project: YardProject, steps: AssemblyStep[], extraNames: string[] = []): AssemblyStep[] {
  const names = spokenNames(project);
  for (const raw of extraNames) {
    const n = raw.trim();
    if (n.length < 3) continue;
    names.push(n, countPlural(n, 2));
  }
  names.sort((a, b) => b.length - a.length);
  const shared = sharedNames(project);
  const indexed = steps.map((s) => ({
    ...s,
    plate: s.plate ?? { title: s.title, description: s.description ?? "" },
    title: countPhrases(project, stripLetters(rewriteIndexes(project, s.title), names, shared)),
    description: countPhrases(project, stripLetters(rewriteIndexes(project, s.description ?? ""), names, shared)),
    tips: s.tips ? countPhrases(project, stripLetters(rewriteIndexes(project, s.tips), names, shared)) : s.tips,
  }));
  return nearestPlaced(project, retitleShape(project, dropFalseBase(standingCaseInOrder(indexed))));
}
