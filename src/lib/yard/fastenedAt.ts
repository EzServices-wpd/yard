/**
 * Listed in partsUsed is not placed.
 *
 * placementIndex is the first step that lists a part. Step order keeps reading that
 * index, so a thin back still listed on "Stand the main box" never moves a step.
 *
 * fastenedAt is the step that attaches the part: the earliest attach / set / lay /
 * glue / hang of that part, otherwise the listed step. Screw totals and the names
 * in "attach X to … with N" lines read fastenedAt. Placement talk (rests on, flush
 * with, through) is left as placement.ts writes it.
 * This pass never inserts, deletes, or reorders a step. The partner in an existing
 * "attach X to Y" is the part those closed joints meet, and a screw tip stays only
 * when that step drives screws.
 */
import { placementIndex } from "./placeEveryPart";
import { partLetters } from "./pdfDraw";
import { countPlural, cutListName } from "./shopPlural";
import { getCatalogItem } from "./catalog";
import { fastenerStickJoints } from "./joints";
import { BUY_JOINTS, panelsForLetter, stepScrewCount } from "./stepJointScrews";
import type { AssemblyStep, BuildPlan, Panel, YardProject } from "./types";

type Joint = { a: string; b: string; screws: number };

const FROZEN =
  /^(?:confirm|cut|read|lay out|do not|print|count|mark|level|seal|splice|prep|label|glue up|join sheet|drill|sand|finish|paint|before|shim)\b/i;
const VERB =
  /\b(attach|set|lay|glue|hang|fasten|pin|screw|fit|slide|mount)\s+(?:the\s+|each\s+|every\s+)?(?:\d+\s+)?(?:both\s+|two\s+|three\s+|four\s+)?([a-z0-9][^.,;]*?)(?=\s+(?:to|onto|into|on|under|with|between|at|from)\b|[.,;]|$)/gi;
const ACCOUNTING = [
  /\s*In all, this step drives \d+ × #8 × [\d/ ]+" screws, from the model's joints\./g,
  /\s*Drive \d+ × #8 × [\d/ ]+" screws in this step, from the model's joints: one about every 8" along each joint \(at least 2\)\./g,
  /\s*These screws are counted in another step's total\./g,
  /\s*That brings the build to \d+ screws from the model's joints, the count on the Buy list\./g,
];

function singular(w: string): string {
  return w
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((word) => word.replace(/ves$/, "f").replace(/ies$/, "y").replace(/s$/, ""))
    .join(" ");
}

function sentencesOf(desc: string): string[] {
  return desc.split(/(?<=[.!?])\s+/).filter(Boolean);
}

function joinSentences(parts: string[]): string {
  return parts.join(" ").replace(/[ \t]{2,}/g, " ").trim();
}

function listItems(list: string): string[] {
  return list
    .replace(/,\s+and\s+/gi, ", ")
    .replace(/\s+and\s+/gi, ", ")
    .split(/\s*,\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function joinItems(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/** Panels a cut-list phrase names ("both E cubby dividers", "A", "the caster 1"). Empty when the phrase is not a part. */
function panelsInPhrase(phrase: string, panels: Panel[], letters: Map<string, string>): Panel[] {
  const raw = phrase.trim().replace(/^(?:both|each|all\s+\d+|the)\s+/i, "").trim();
  if (!raw) return [];
  const headed = raw.match(/^([A-Z]{1,2})(?:\s+(.*))?$/);
  if (headed) {
    const letter = headed[1];
    const rest = (headed[2] ?? "").trim();
    const nums = rest.match(/\d+/g) ?? [];
    const want = singular(rest);
    const words = want.split(" ").filter((w) => w.length > 2);
    return panels.filter((p) => {
      if (letters.get(p.id) !== letter) return false;
      if (nums.length && !nums.every((n) => new RegExp(`\\b${n}\\b`).test(p.name))) return false;
      if (!rest) return true;
      const name = singular(p.name);
      const fam = singular(cutListName(p.name, p.type));
      return name.includes(want) || fam.includes(want) || (words.length > 0 && words.every((w) => name.includes(w) || fam.includes(w)));
    });
  }
  const want = singular(raw);
  if (want.length < 3) return [];
  const nums = raw.match(/\d+/g) ?? [];
  const eligible = panels.filter((p) => !nums.length || nums.every((n) => new RegExp(`\\b${n}\\b`).test(p.name)));
  // "Top" is the part named Top (and "Drawer bay top"), not every cut row whose family word is buried in a longer phrase.
  const exact = eligible.filter((p) => singular(p.name) === want);
  if (exact.length) return exact;
  const spoken = eligible.filter((p) => singular(p.name).endsWith(` ${want}`));
  if (spoken.length) return spoken;
  if (want.length < 4) return [];
  return eligible.filter((p) => {
    const name = singular(p.name);
    const fam = singular(cutListName(p.name, p.type));
    return name.includes(want) || fam.includes(want);
  });
}

function verbPhrases(step: AssemblyStep): string[] {
  const text = `${step.title}. ${step.description ?? ""}`;
  const out: string[] = [];
  const re = new RegExp(VERB.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const verb = m[1].toLowerCase();
    const obj = m[2].trim();
    if (!obj || /^(?:through|the joints|it|them|this|that)\b/i.test(obj)) continue;
    if (verb === "screw" && /^on\b/i.test(text.slice(m.index + m[1].length))) continue;
    for (const piece of obj.split(/\s+and\s+/i)) {
      const p = piece.replace(/^(?:the|both|each)\s+/i, "").trim();
      if (p && !/^(?:it|them|main box|box)$/i.test(p)) out.push(p);
    }
  }
  return out;
}

/**
 * The step index that attaches each panel. A later "attach A Back" wins over an
 * earlier step that only lists the back. Parts with no attach verb keep the
 * listed step, which is what step order already uses.
 */
export function fastenedAt(project: YardProject, steps: AssemblyStep[], cutList: BuildPlan["cutList"]): Map<string, number> {
  const listed = placementIndex(project, steps);
  const at = new Map<string, number>(listed);
  if (!project.panels.length) return at;
  const letters = partLetters(project, cutList);
  const panels = project.panels.filter((p) => !p.drawerId || p.drawerPart === "front");
  const verbAt = new Map<string, number>();
  steps.forEach((step, i) => {
    if (FROZEN.test(step.title)) return;
    const used = new Set((step.partsUsed ?? []).map((n) => n.toLowerCase()));
    const named = used.size > 0 && ![...used].every((n) => n === "*" || n === "all");
    for (const phrase of verbPhrases(step)) {
      const hit = panelsInPhrase(phrase, panels, letters);
      const lettered = /^[A-Z]{1,2}(?:\s|$)/.test(phrase.trim());
      for (const p of hit) {
        if (!lettered && named && !used.has(p.name.toLowerCase())) continue;
        const prev = verbAt.get(p.id);
        if (prev == null || i < prev) verbAt.set(p.id, i);
      }
    }
  });
  for (const [id, i] of verbAt) at.set(id, i);
  return at;
}

function placedBy(at: Map<string, number>, i: number): (p: Panel) => boolean {
  return (p) => {
    const n = at.get(p.id);
    return n != null && n <= i;
  };
}

function filterList(list: string, panels: Panel[], letters: Map<string, string>, keep: (p: Panel) => boolean): { text: string; dropped: boolean; unknown: boolean } {
  const items = listItems(list);
  let dropped = false;
  let unknown = false;
  const kept: string[] = [];
  for (const item of items) {
    // "shelf or top" stays whole when either one is already attached. Splitting it would be new wording.
    if (/\bor\b/i.test(item)) {
      const placedAlt = (alt: string) => {
        if (panelsInPhrase(alt, panels, letters).some(keep)) return true;
        const word = singular(alt.replace(/^(?:the|nearest|a|an)\s+/gi, ""));
        return word.length >= 3 && panels.some((p) => singular(cutListName(p.name, p.type)) === word && keep(p));
      };
      if (item.split(/\s+or\s+/i).some(placedAlt)) kept.push(item);
      else dropped = true;
      continue;
    }
    const who = panelsInPhrase(item, panels, letters);
    if (!who.length) {
      unknown = true;
      kept.push(item);
      continue;
    }
    if (who.some(keep)) kept.push(item);
    else dropped = true;
  }
  return { text: joinItems(kept), dropped, unknown };
}

function screwsBetween(joints: Joint[], as: Set<string>, bs: Set<string>): number {
  let n = 0;
  for (const j of joints) {
    if (!j.screws) continue;
    if ((as.has(j.a) && bs.has(j.b)) || (as.has(j.b) && bs.has(j.a))) n += j.screws;
  }
  return n;
}

/** Shorten an "attach X to … with N" list to parts already attached, and set N from those joints. */
function rewriteAttach(sentence: string, i: number, panels: Panel[], letters: Map<string, string>, at: Map<string, number>, joints: Joint[]): string | null {
  const m = sentence.match(/^(.*\battach\s+(?:the\s+)?(?:[A-Z]{1,2}\s+)?[A-Za-z][A-Za-z ]*?)\s+to\s+(?:the back edges of\s+)?(.+?)\s+with\s+(\d+)\s+×\s+(#8\s+×\s+[\d/ ]+"\s+screws)([\s\S]*)$/i);
  if (!m) return null;
  if (/\bper\b/i.test(m[6]) || /back edges of/i.test(sentence)) return sentence;
  const keep = placedBy(at, i);
  const filtered = filterList(m[2], panels, letters, keep);
  if (!filtered.dropped) return sentence;
  const sub = m[1].match(/\battach\s+(?:the\s+)?(.+)$/i);
  const movers = sub ? panelsInPhrase(sub[1], panels, letters) : [];
  if (!filtered.text) return "";
  const moverIds = new Set(movers.map((p) => p.id));
  let between = 0;
  if (moverIds.size) {
    for (const item of listItems(filtered.text)) {
      const targets = panelsInPhrase(item, panels, letters);
      if (targets.length) between += screwsBetween(joints, moverIds, new Set(targets.map((p) => p.id)));
    }
  }
  const n = between || Number(m[3]);
  if (!n) return "";
  const toEdges = /back edges of/i.test(sentence);
  const bridge = toEdges ? "to the back edges of" : "to";
  const rest = m[5] ?? "";
  return `${m[1].replace(/\s+$/, "")} ${bridge} ${filtered.text} with ${n} × ${m[4]}${rest}`;
}

function isAccounting(sentence: string): boolean {
  return /In all, this step drives |Drive \d+ × #8 |These screws are counted in another step|brings the build to \d+/.test(sentence);
}

function rewriteDescriptions(
  steps: AssemblyStep[],
  panels: Panel[],
  letters: Map<string, string>,
  at: Map<string, number>,
  joints: Joint[],
): AssemblyStep[] {
  const out = steps.map((step, i) => {
    if (FROZEN.test(step.title)) return step;
    const stay: string[] = [];
    let pendingWhere = false;
    for (const original of sentencesOf(step.description ?? "")) {
      if (isAccounting(original)) {
        stay.push(original);
        continue;
      }
      if (/\balready on\b/i.test(original)) {
        const claim = original.split(/\balready on\b/i)[0] ?? "";
        const late = panels.filter((p) => panelsInPhrase(claim, [p], letters).length && (at.get(p.id) ?? i) > i);
        if (late.length) {
          if (/^Where:/.test(original)) pendingWhere = true;
          continue;
        }
      }
      const attached = rewriteAttach(original, i, panels, letters, at, joints);
      let sentence = attached ?? original;
      if (attached === "") {
        stay.push(original);
        continue;
      }
      // Placement talk (rests on, flush with, through) stays as placement.ts writes it; the honesty guard regenerates it.
      if (pendingWhere && !/^Where:/.test(sentence)) {
        sentence = `Where: ${sentence.replace(/^Where:\s*/, "")}`;
        pendingWhere = false;
      }
      stay.push(sentence);
    }
    const description = joinSentences(stay);
    return description === (step.description ?? "") ? step : { ...step, description };
  });

  return out;
}

/** A fastening clause moved onto this step stays last, where the shopper reads it as the close of the step. */
function addAccounting(desc: string, extra: string): string {
  const parts = sentencesOf(desc);
  const last = parts[parts.length - 1] ?? "";
  if (/^(?:Screw through|The desktop screws|Tape or glue through|Set the joints the stock uses)/.test(last)) {
    parts.splice(parts.length - 1, 0, extra.replace(/\.$/, "") + ".");
    return joinSentences(parts);
  }
  const base = desc.trim();
  return `${base}${/[.!?]$/.test(base) || !base ? "" : "."} ${extra}`.trim();
}

function stripAccounting(desc: string): string {
  let d = desc;
  for (const re of ACCOUNTING) d = d.replace(re, "");
  return d.replace(/\s{2,}/g, " ").trim();
}

function statedWith(desc: string): number {
  let n = 0;
  for (const m of desc.matchAll(/with (\d+) × #8 /g)) n += Number(m[1]);
  return n;
}

function firstDrive(desc: string): number | null {
  if (/counted in another step's total\./.test(desc)) return 0;
  const m = desc.match(/(?:Drive|drives) (\d+) × #8 /);
  return m ? Number(m[1]) : null;
}

/** Screws stepScrewCount would add for this description. */
function contribution(desc: string): number {
  const drive = firstDrive(desc);
  if (drive != null) return drive;
  return statedWith(desc);
}

function screwLength(plan: BuildPlan): string | null {
  const line = plan.bom.find((b) => /screws from the model's joints/.test(b.notes ?? ""));
  const raw = line?.name.match(/#8 x ([\d/ -]+)"/)?.[1];
  return raw ? raw.replace(/-/g, " ") : null;
}

/** Panels a join phrase names, by the same letter match that wrote the "with N" (panelsForLetter). */
function letterPanels(phrase: string, project: YardProject, cutList: BuildPlan["cutList"]): Panel[] | null {
  const letters = phrase.match(/\b[A-Z]{1,2}\b/g);
  if (!letters?.length) return null;
  const seen = new Set<string>();
  const out: Panel[] = [];
  for (const letter of letters) {
    for (const p of panelsForLetter(project, cutList, letter)) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      out.push(p);
    }
  }
  return out.length ? out : null;
}

function pairScrews(joints: Joint[], as: Set<string>, bs: Set<string>, at: Map<string, number>, onlyStep: number | null): number {
  let n = 0;
  for (const j of joints) {
    if (!j.screws) continue;
    if (!((as.has(j.a) && bs.has(j.b)) || (as.has(j.b) && bs.has(j.a)))) continue;
    if (onlyStep != null) {
      const a = at.get(j.a);
      const b = at.get(j.b);
      if (a == null || b == null || Math.max(a, b) !== onlyStep) continue;
    }
    n += j.screws;
  }
  return n;
}

const JOIN_N =
  /\b((?:attach|fasten)\s+(?:the\s+)?)(.+?)\s+to\s+(?:the back edges of\s+)?(.+?)\s+with\s+(\d+)\s+×\s+(#8\s+×\s+[\d/ ]+"\s+screws)(\s+\(\d+\s+per\s+\w+\))?/i;

/** Shop words for a part the cut list does not letter in the sentence ("both uprights", "the aprons"). */
function familyPanels(phrase: string, project: YardProject): Panel[] | null {
  const words = phrase.toLowerCase().match(/\b(?:uprights?|legs?|aprons?)\b/g);
  if (!words) return null;
  const word = words[words.length - 1].replace(/s$/, "");
  const hit = project.panels.filter((p) => {
    if (word === "upright") return p.type === "upright" || /\buprights?\b/i.test(p.name);
    if (word === "leg") return /\blegs?\b/i.test(p.name);
    return /\baprons?\b/i.test(p.name);
  });
  return hit.length ? hit : null;
}

function phrasePanels(phrase: string, project: YardProject, cutList: BuildPlan["cutList"]): Panel[] | null {
  return letterPanels(phrase, project, cutList) ?? familyPanels(phrase, project);
}

/** Screws of these parts that close on one step (or on any step). */
function screwsTouching(joints: Joint[], ids: Set<string>, at: Map<string, number>, onlyStep: number | null): number {
  let n = 0;
  for (const j of joints) {
    if (!j.screws) continue;
    if (!ids.has(j.a) && !ids.has(j.b)) continue;
    if (onlyStep != null) {
      const a = at.get(j.a);
      const b = at.get(j.b);
      if (a == null || b == null || Math.max(a, b) !== onlyStep) continue;
    }
    n += j.screws;
  }
  return n;
}

/** Take the "with N × #8 … screws" span off a sentence, including a trailing "per end". */
function dropWithCount(sentence: string, m: RegExpMatchArray): string {
  const hw = m[5];
  const old = `with ${m[4]} × ${hw}${m[6] ?? ""}`;
  const at = sentence.indexOf(old);
  if (at < 0) return sentence;
  const tail = sentence.slice(at + old.length).match(/^\s+per\s+\w+/);
  const end = at + old.length + (tail?.[0].length ?? 0);
  return `${sentence.slice(0, at)}${sentence.slice(end)}`.replace(/\s{2,}/g, " ").replace(/\s+([,.;])/g, "$1").trim();
}

/**
 * A "with N" that sums every joint between the named parts, including joints a later step closes,
 * or every same-size namesake, is a running total. N becomes the screws those named parts close in this step.
 * A smaller N (2 per end) is the clause's own count and stays when this step closes some of that pair.
 * A stamped N for a pair this step does not close (a drawer tray, a 2x2 apron, a top too thin to screw) comes off.
 */
function capJoinSentence(sentence: string, i: number, project: YardProject, cutList: BuildPlan["cutList"], at: Map<string, number>, joints: Joint[]): string {
  const m = sentence.match(JOIN_N);
  if (!m) return sentence;
  const n = Number(m[4]);
  const sub = phrasePanels(m[2], project, cutList);
  const obj = phrasePanels(m[3], project, cutList);
  if (!sub) return sentence;
  if (!obj) {
    // "to both uprights" with no letter: the stamped N is this part's screws only when it matches them.
    const here = screwsTouching(joints, new Set(sub.map((p) => p.id)), at, i);
    if (here < n) return dropWithCount(sentence, m);
    return sentence;
  }
  const as = new Set(sub.map((p) => p.id));
  const bs = new Set(obj.map((p) => p.id));
  const all = pairScrews(joints, as, bs, at, null);
  const here = pairScrews(joints, as, bs, at, i);
  // None of this pair closes here: the stamped count is not this step's joins.
  if (here === 0) return dropWithCount(sentence, m);
  // Only the joints of this named pair that close on another step come out of N.
  // An N larger than the pair is left alone: those screws belong to parts the words did not resolve.
  // A smaller N (2 per end) is this step's own count and stays.
  const elsewhere = all - here;
  if (!(all > 0) || elsewhere <= 0 || n < all) return sentence;
  const next = n - elsewhere;
  const hw = m[5];
  const old = `with ${m[4]} × ${hw}${m[6] ?? ""}`;
  if (next <= 0) return dropWithCount(sentence, m);
  if (next >= n) return sentence;
  let per = m[6] ?? "";
  const word = per.match(/per\s+(\w+)/i)?.[1];
  if (word) per = obj.length > 1 && next % obj.length === 0 ? ` (${next / obj.length} per ${word})` : "";
  return sentence.replace(old, `with ${next} × ${hw}${per}`);
}

function capOverclaimedJoins(desc: string, i: number, project: YardProject, cutList: BuildPlan["cutList"], at: Map<string, number>, joints: Joint[]): string {
  return joinSentences(sentencesOf(desc).map((s) => capJoinSentence(s, i, project, cutList, at, joints)));
}

function recount(steps: AssemblyStep[], at: Map<string, number>, joints: Joint[], plan: BuildPlan, project: YardProject): AssemblyStep[] | null {
  const per = new Map<number, number>();
  for (const j of joints) {
    if (!(j.screws > 0)) continue;
    const a = at.get(j.a);
    const b = at.get(j.b);
    if (a == null || b == null) return null;
    const i = Math.max(a, b);
    per.set(i, (per.get(i) ?? 0) + j.screws);
  }
  const len = screwLength(plan);
  if (!len) return null;
  const total = joints.reduce((n, j) => n + (j.screws > 0 ? j.screws : 0), 0);
  const out = steps.map((s, i) => ({ ...s, description: capOverclaimedJoins(stripAccounting(s.description ?? ""), i, project, plan.cutList, at, joints) }));
  out.forEach((s, i) => {
    const want = per.get(i) ?? 0;
    // A single stamped "with N" bigger than the joints this step closes (a back that also names
    // pinned shelves) is that step's own count, not a second total.
    const over = [...s.description.matchAll(/with (\d+) × (#8 × [\d/ ]+" screws)(?: \(\d+ per \w+\))?/g)];
    if (over.length === 1 && want > 0 && Number(over[0][1]) > want) {
      s.description = s.description.replace(over[0][0], `with ${want} × ${over[0][2]}`);
    }
    const have = contribution(s.description);
    if (have === want) return;
    if (firstDrive(s.description) != null) return;
    const stated = statedWith(s.description);
    let extra = "";
    // A stamped "with N" on a step that closes no joint is not a count. Drop it; do not point at another step.
    if (want === 0 && stated > 0) {
      s.description = s.description
        .replace(/\s*with \d+ × #8 × [\d/ ]+" screws(?: \(\d+ per \w+\))?(?:\s+per \w+)?/g, "")
        .replace(/\s{2,}/g, " ")
        .replace(/\s+([,.;])/g, "$1")
        .trim();
      return;
    } else if (want > 0 && stated > 0) extra = `In all, this step drives ${want} × #8 × ${len}" screws, from the model's joints.`;
    else if (want > 0) extra = `Drive ${want} × #8 × ${len}" screws in this step, from the model's joints: one about every 8" along each joint (at least 2).`;
    if (!extra) return;
    s.description = addAccounting(s.description, extra);
  });
  const last = Math.max(-1, ...per.keys());
  if (last >= 0 && out[last] && total > 0) {
    const s = out[last];
    s.description = `${s.description.replace(/\s*$/, "")} That brings the build to ${total} screws from the model's joints, the count on the Buy list.`;
  }
  return out;
}

function sameOrder(before: AssemblyStep[], after: AssemblyStep[]): boolean {
  return before.length === after.length && before.every((s, i) => s.title === after[i].title && s.step === after[i].step);
}

/** The part being fastened. A numbered name ("Shelf 2 and Shelf 3") is not every shelf on that letter. */
function subjectPanels(phrase: string, project: YardProject, cutList: BuildPlan["cutList"]): Panel[] | null {
  const found = phrasePanels(phrase, project, cutList);
  if (!found?.length) return null;
  // "Hex side 2-5" is one number, not every part with a 2 or a 5 in it.
  const nums = [...phrase.matchAll(/\b(\d+(?:-\d+)*)\b/g)].map((m) => m[1]);
  if (!nums.length) return found;
  const numbered = found.filter((p) => nums.some((n) => new RegExp(`(?<![\\d-])${n}(?![\\d-])`).test(p.name)));
  return numbered.length ? numbered : found;
}

/** Panels a partner phrase names, narrowed to the words it actually says ("Back left leg", not every leg). */
function namedPartnerPanels(phrase: string, project: YardProject, cutList: BuildPlan["cutList"]): Panel[] | null {
  const items = listItems(phrase.replace(/\.$/, ""));
  const out: Panel[] = [];
  let hit = false;
  for (const item of items) {
    const found = phrasePanels(item, project, cutList);
    if (!found?.length) continue;
    hit = true;
    const words = singular(item).split(" ").filter((w) => w.length > 2);
    const narrow = found.filter((p) => {
      const name = singular(p.name);
      const fam = singular(cutListName(p.name, p.type));
      return words.every((w) => name.includes(w) || fam.includes(w));
    });
    for (const p of (narrow.length ? narrow : found)) if (!out.some((q) => q.id === p.id)) out.push(p);
  }
  return hit ? out : null;
}

/** The cut-list way a joint list already names its parts ("A Back", "both B Uprights"). */
function partnerPhrase(panels: Panel[], project: YardProject, cutList: BuildPlan["cutList"]): string {
  const byKey = new Map<string, number>();
  for (const p of panels) {
    const line = cutList.find((c) => c.label && panelsForLetter(project, cutList, c.label).some((q) => q.id === p.id));
    const key = line ? `${line.label} ${line.name.replace(/\s*\d+(?:-\d+)*$/, "")}` : p.name.replace(/\s*\d+(?:-\d+)*$/, "");
    byKey.set(key, (byKey.get(key) ?? 0) + 1);
  }
  const many = (k: string) => (/shelf$/i.test(k) ? `${k.slice(0, -1)}ves` : countPlural(k));
  // "both" and a single name are the join template's words; a bigger group keeps the step's own words.
  if ([...byKey.values()].some((n) => n > 2)) return "";
  const talk = [...byKey.entries()].map(([k, n]) => (n === 2 ? `both ${many(k)}` : k));
  if (talk.length <= 1) return talk[0] ?? "";
  if (talk.length === 2) return `${talk[0]} and ${talk[1]}`;
  return `${talk.slice(0, -1).join(", ")} and ${talk[talk.length - 1]}`;
}

const ATTACH_TO = /^(.*\b(?:attach|fasten)\s+(?:the\s+)?)(.+?)\s+to\s+(\S[\s\S]*)$/i;

/**
 * "to both uprights" is the join template. When the joints this step closes for that part
 * meet some other part, the existing "to …" names those parts instead.
 */
function rewritePartnerClause(text: string, i: number, project: YardProject, cutList: BuildPlan["cutList"], at: Map<string, number>, joints: Joint[]): string {
  if (/back edges of/i.test(text)) return text;
  const m = text.match(ATTACH_TO);
  if (!m) return text;
  let partner = m[3];
  let tail = "";
  const withM = partner.match(/^(.*?)(\s+with\s+(?:\d+\s*[×x]\s+)?#8\b[\s\S]*)$/i);
  if (withM) {
    partner = withM[1];
    tail = withM[2];
  }
  const period = /\.\s*$/.test(partner) && !tail;
  partner = partner.replace(/[.\s]+$/, "");
  // A method clause after the screw count ("up through the aprons") names its own parts. Leave it.
  if (tail) {
    const rest = tail.replace(/^\s+with\s+(?:\d+\s*[×x]\s+)?#8\s*[×x]?\s*[\d/.\s-]*"?\s*(?:exterior\s+)?screws(?:\s*\(\d+\s+per\s+\w+\))?(?:\s+per\s+\w+)?/i, "");
    if (rest.trim() && !/^\.?\s*$/.test(rest)) return text;
  }
  const subject = subjectPanels(m[2], project, cutList);
  if (!subject?.length) return text;
  const sub = new Set(subject.map((p) => p.id));
  const actualIds = new Set<string>();
  for (const j of joints) {
    if (!(j.screws > 0)) continue;
    const a = at.get(j.a);
    const b = at.get(j.b);
    if (a == null || b == null || Math.max(a, b) !== i) continue;
    // A joint inside the subject's own parts names no partner ("the B and D Aprons to both D Aprons").
    if (sub.has(j.a) && sub.has(j.b)) continue;
    if (sub.has(j.a)) actualIds.add(j.b);
    else if (sub.has(j.b)) actualIds.add(j.a);
  }
  if (!actualIds.size) return text;
  const byId = new Map(project.panels.map((p) => [p.id, p]));
  const actual = [...actualIds].map((id) => byId.get(id)).filter((p): p is Panel => !!p);
  if (actual.length !== actualIds.size) return text;
  const named = namedPartnerPanels(partner, project, cutList);
  // No resolved part ("the back of the box", "the parts it meets") keeps its words.
  // A named part that is one of the partners stays too, even when this step also
  // closes another joint ("both uprights" plus the bottom). Only a partner that is
  // none of the joints this step closes is replaced.
  if (!named?.length) return text;
  const namedIds = new Set(named.map((p) => p.id));
  if (actual.some((p) => namedIds.has(p.id))) return text;
  const phrase = partnerPhrase(actual, project, cutList);
  if (!phrase || phrase.toLowerCase() === partner.toLowerCase()) return text;
  let nextTail = tail;
  const uprights = actual.every((p) => p.type === "upright" || /\buprights?\b/i.test(p.name));
  if (nextTail && !uprights) nextTail = nextTail.replace(/\s*\(\d+\s+per\s+uprights?\)/gi, "");
  return `${m[1]}${m[2]} to ${phrase}${nextTail}${period ? "." : ""}`;
}

function screwsOnStep(joints: Joint[], at: Map<string, number>, i: number): number {
  let n = 0;
  for (const j of joints) {
    if (!(j.screws > 0)) continue;
    const a = at.get(j.a);
    const b = at.get(j.b);
    if (a == null || b == null || Math.max(a, b) !== i) continue;
    n += j.screws;
  }
  return n;
}

/** A screw tip copied onto the step from the family, not from the screws this step drives. */
function isScrewTip(sentence: string): boolean {
  const t = sentence.trim();
  if (/^Predrill near the ends so the (?:ply|wood) does not split\.?$/i.test(t)) return true;
  if (/^Predrill\.?$/i.test(t)) return true;
  if (/^#8 screws, plus a drop of glue in the joint if a person will sit or stand on it\.?$/i.test(t)) return true;
  if (/^One join at a time — dry-fit, then glue and drive the screws for this join only\.?$/i.test(t)) return true;
  return false;
}

const SCREW_WORD = /\bscrew(?:s|ed|ing)?\b/i;
const NO_SCREW = /\b(?:no|not|never|too thin)\b[^.]*\bscrew|counted in another step/i;
const OTHER_FASTENER = /\b(?:nails?|brads?|bolts?|hinges?|lags?|studs?|anchors?)\b/i;

function dropScrewTips(text: string): string {
  const kept = sentencesOf(text).filter((s) => !isScrewTip(s));
  return joinSentences(kept);
}

/** "with #8 x 2 1/2\" screws, the same screws on the Buy list" on a step that drives none. */
function dropIdleScrewClaims(text: string): string {
  return text
    .replace(/,?\s+with #8\s*[x×]\s*[\d/.\s-]+"\s*(?:exterior\s+)?screws(?:,\s*the same screws on the Buy list)?(?=\s*[.)]|$)/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.;])/g, "$1")
    .trim();
}

/** A tip that states a #8 count states this step's count. */
function matchScrewTipCount(tip: string, n: number): string {
  if (!(n > 0) || !/#8|screws/i.test(tip)) return tip;
  return tip.replace(/\b(\d+)(\s+×\s+#8\b)/g, (_all, num: string, rest: string) => (Number(num) === n ? `${num}${rest}` : `${n}${rest}`));
}

/**
 * Partner words follow the joints that close on this step. A step that drives no screws
 * loses the family's Predrill / "drive the screws" tip. Cut, level, and nail steps stay.
 */
function alignClosedPartners(project: YardProject, plan: BuildPlan, steps: AssemblyStep[], at: Map<string, number>, joints: Joint[]): AssemblyStep[] {
  const placed = joints.every((j) => !(j.screws > 0) || (at.has(j.a) && at.has(j.b)));
  if (!placed) return steps;
  return steps.map((step, i) => {
    if (FROZEN.test(step.title)) return step;
    const title = rewritePartnerClause(step.title, i, project, plan.cutList, at, joints);
    const description = joinSentences(sentencesOf(step.description ?? "").map((s) => rewritePartnerClause(s, i, project, plan.cutList, at, joints)));
    const screws = screwsOnStep(joints, at, i);
    const used = (step.fastenersUsed ?? []).reduce((n, f) => n + (f.qty > 0 ? f.qty : 0), 0);
    let next = description;
    let tips = step.tips;
    const UP_THROUGH = (s: string) => /^One join: attach\b/i.test(s) && /#8\b/.test(s) && /up through|through the aprons/i.test(s);
    // A step whose own words still drive screws keeps its Predrill / "drive the screws" tip.
    const stillScrews = [title, ...sentencesOf(dropIdleScrewClaims(dropScrewTips(description))).filter((s) => !UP_THROUGH(s))].some((s) => SCREW_WORD.test(s) && !NO_SCREW.test(s));
    if (screws === 0 && used === 0 && !OTHER_FASTENER.test(`${title} ${description}`)) {
      next = dropIdleScrewClaims(stillScrews ? next : dropScrewTips(next));
      const kept = sentencesOf(next).filter((s) => !UP_THROUGH(s));
      if (kept.length) next = joinSentences(kept);
      if (tips && !stillScrews) {
        const kept = dropScrewTips(tips);
        tips = kept || undefined;
      }
    } else if (tips && screws > 0) tips = matchScrewTipCount(tips, screws);
    if (title === step.title && next === (step.description ?? "") && tips === step.tips) return step;
    return { ...step, title, description: next, tips };
  });
}

/**
 * Rewrite screw totals from parts attached at or before each step.
 * The step sequence stays as it was. Partner names are aligned after that.
 */
function understated(steps: AssemblyStep[]): boolean {
  return steps.some((s) => {
    const d = s.description ?? "";
    const total = d.match(/(?:In all, this step drives|Drive) (\d+) × #8 /);
    const said = [...d.matchAll(/with (\d+) × #8 /g)].reduce((n, m) => n + Number(m[1]), 0);
    return !!total && said > 0 && Number(total[1]) < said;
  });
}

/**
 * The step that can drive a part's screws. An attach verb later than the first listing is the real
 * close (a back listed while the box is stood, fastened after). A verb match earlier than the listing
 * names some other part: the screws wait until the part is actually in a step.
 */
function closableAt(project: YardProject, steps: AssemblyStep[], cutList: BuildPlan["cutList"]): Map<string, number> {
  const listed = placementIndex(project, steps);
  const attached = fastenedAt(project, steps, cutList);
  const at = new Map<string, number>();
  for (const id of new Set([...listed.keys(), ...attached.keys()])) {
    const a = attached.get(id);
    const b = listed.get(id);
    if (a == null || b == null) {
      const i = a ?? b;
      if (i != null) at.set(id, i);
      continue;
    }
    at.set(id, Math.max(a, b));
  }
  return at;
}

/** Screws whose later part is attached in each step. Null when a screwed part is in no step. */
export function screwsClosedByStep(project: YardProject, plan: BuildPlan): number[] | null {
  const joints = BUY_JOINTS.get(project);
  if (!joints) return null;
  const at = closableAt(project, plan.instructions, plan.cutList);
  const per = plan.instructions.map(() => 0);
  for (const j of joints) {
    if (!(j.screws > 0)) continue;
    const a = at.get(j.a);
    const b = at.get(j.b);
    if (a == null || b == null) return null;
    per[Math.max(a, b)] += j.screws;
  }
  return per;
}

export function applyFastenedPlacement(project: YardProject, plan: BuildPlan): BuildPlan {
  if (!project.panels.length || plan.instructions.length < 2) return plan;
  const before = plan.instructions;
  const at = closableAt(project, before, plan.cutList);
  const letters = partLetters(project, plan.cutList);
  const panels = project.panels;
  const joints = (BUY_JOINTS.get(project) ?? []) as Joint[];
  let instructions = rewriteDescriptions(before, panels, letters, at, joints);
  if (joints.length && joints.some((j) => j.screws > 0)) {
    const counted = recount(instructions, at, joints, plan, project);
    if (counted && stepScrewCount({ ...plan, instructions: counted }) === joints.reduce((n, j) => n + (j.screws > 0 ? j.screws : 0), 0)) {
      // A step never states a total below the "with N" it already tells the reader to drive.
      if (understated(counted) && !understated(before)) return plan;
      instructions = counted;
    }
  }
  if (!sameOrder(before, instructions)) {
    throw new Error("fastened placement changed step order");
  }
  instructions = alignClosedPartners(project, plan, instructions, at, joints);
  if (instructions.every((s, i) => s.title === before[i].title && s.description === before[i].description && s.tips === before[i].tips)) return plan;
  return { ...plan, instructions };
}

function roleJoinStep(steps: AssemblyStep[], role: string): number {
  const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const plural = role.endsWith("s") ? role : role.endsWith("y") ? `${role.slice(0, -1)}ies` : `${role}s`;
  const re = new RegExp(`\\b(?:${esc(role)}|${esc(plural)})\\b`, "i");
  const verb = /\b(?:build|join|set|attach|fasten|stand|screw|glue|lay|add)\b/i;
  return steps.findIndex((s) => re.test(s.title) && verb.test(s.title));
}

function roleCountStep(steps: AssemblyStep[], role: string): number {
  const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const plural = role.endsWith("s") ? role : role.endsWith("y") ? `${role.slice(0, -1)}ies` : `${role}s`;
  const re = new RegExp(`— \\d+ (?:${esc(role)}|${esc(plural)})\\b`, "i");
  return steps.findIndex((s) => re.test(s.title));
}

/**
 * A stick build never reached the per-step count, so the whole Buy note was pasted onto the first
 * step that says "screw". When those joints close on more than one step, each step says how many
 * it drives and the pasted total comes off.
 */
export function spreadPastedJointNote(project: YardProject, plan: BuildPlan): BuildPlan {
  const line = plan.bom.find((b) => /screws from the model's joints/.test(b.notes ?? ""));
  const sentence = line?.notes;
  if (!sentence) return plan;
  const host = plan.instructions.findIndex((s) => (s.description ?? "").includes(sentence));
  if (host < 0) return plan;
  const total = Number(sentence.match(/(\d+) screws from the model's joints/)?.[1] ?? NaN);
  const item = getCatalogItem(project.primaryMaterialId ?? "");
  if (!item || !project.instances.length || !Number.isFinite(total)) return plan;
  const joints = fastenerStickJoints(item, project.instances);
  if (joints.reduce((n, j) => n + j.screws, 0) !== total) return plan;
  const roleOf = new Map(project.instances.map((inst) => [inst.id, inst.role || "member"]));
  const roles = [...new Set(roleOf.values())];
  // A role whose name sits inside another role's name ("axle" in "axle block") cannot be placed by title words.
  const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (roles.some((r) => roles.some((o) => o !== r && new RegExp(`\\b${esc(r)}\\b`, "i").test(o)))) return plan;
  const atRole = new Map<string, number>();
  for (const role of roles) {
    const at = roleJoinStep(plan.instructions, role);
    if (at < 0) return plan;
    // The step whose title counts this role ("— 2 necks") is where it goes on. A first title that only names it
    // as the place another part lands ("Build the head on the neck") does not close its joints: leave the note.
    const own = roleCountStep(plan.instructions, role);
    if (own >= 0 && own !== at) return plan;
    atRole.set(role, at);
  }
  const per = new Map<number, number>();
  for (const j of joints) {
    const a = atRole.get(roleOf.get(j.a) ?? "");
    const b = atRole.get(roleOf.get(j.b) ?? "");
    if (a == null || b == null) return plan;
    const at = Math.max(a, b);
    per.set(at, (per.get(at) ?? 0) + j.screws);
  }
  if (per.size <= 1 && per.has(host)) return plan;
  const lenRaw = line.name.match(/#8\s*[x×]\s*([\d/.-]+)"/i)?.[1];
  if (!lenRaw) return plan;
  const len = lenRaw.replace(/-/g, " ");
  const last = Math.max(...per.keys());
  // Only the count comes off the host step; any other sentence of the note (an outdoor screw warning) stays on it.
  const keep = sentence.replace(/^\d+ screws from the model's joints:[^.]*\.\s*/, "").trim();
  const instructions = plan.instructions.map((step, i) => {
    let description = step.description ?? "";
    if (i === host) description = description.replace(sentence, "").replace(/\s{2,}/g, " ").trim();
    const n = per.get(i) ?? 0;
    if (!n && i === host && keep) description = `${description}${/[.!?]$/.test(description) || !description ? "" : "."} ${keep}`.trim();
    if (!n) return description === (step.description ?? "") ? step : { ...step, description };
    const base = description.trim();
    description = `${base}${/[.!?]$/.test(base) || !base ? "" : "."} Drive ${n} × #8 × ${len}" screws in this step, from the model's joints: one about every 8" along each joint (at least 2).`;
    if (i === last) description += ` That brings the build to ${total} screws from the model's joints, the count on the Buy list.`;
    if (i === host && keep) description += ` ${keep}`;
    return { ...step, description };
  });
  return { ...plan, instructions };
}
