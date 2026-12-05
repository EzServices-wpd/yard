/**
 * A note that names stock is written with the builder's default (¾" plywood seat and aprons,
 * aprons nesting on the sheet). Species, a typed board, a stock switch, and the lumber-member
 * pass then cut those parts from the board they actually are. The sentence keeps its shape and
 * takes the stock those parts are cut from. A group that does not share one stock loses the
 * false name and says nothing about stock.
 */
import { getCatalogItem } from "./catalog";
import { CATALOG_LUMBER_BIND, namedLumberFromPrompt } from "./namedLumberSpecies";
import { namedStockDisplayName } from "./weekendStockHonesty";
import { isSquareLumberStick, sheetCutDims } from "./shopPlural";
import type { Panel, YardProject } from "./types";

function normStock(s: string): string {
  return s
    .toLowerCase()
    .replace(/¾/g, "3/4")
    .replace(/½/g, "1/2")
    .replace(/¼/g, "1/4")
    .replace(/[″”"]/g, "")
    .replace(/x/g, "×")
    .replace(/\s+/g, " ")
    .trim();
}

/** The stock the cut list cuts this part from. A square plywood stick is a 2×2, the same rule as the cut list. */
function cutStockId(panel: Panel): string {
  const id = panel.materialId ?? "";
  const dims = sheetCutDims(panel.size.width, panel.size.height, panel.size.depth);
  const ply = /plywood/i.test(id);
  const solid = id === CATALOG_LUMBER_BIND;
  const leg = /\bleg\b/i.test(panel.name);
  if ((ply || (solid && !leg)) && isSquareLumberStick(dims)) return "lumber-2x2-8";
  return id;
}

/** The stock name these notes already use ("Pine 1×4", "1×4", "3/4\" plywood", "2×4"). */
function stockPhrase(prompt: string, id: string): string {
  if (/^plywood-3-4/.test(id)) return '3/4" plywood';
  if (/^plywood-1-2/.test(id)) return '1/2" plywood';
  if (/^plywood-1-4/.test(id)) return '1/4" plywood';
  const item = getCatalogItem(id);
  if (!item) return id;
  const shown = namedStockDisplayName(prompt, item);
  // Only lumber carries a nominal "N×M" size. Any other stock (cardboard, chipboard, acrylic, pallet board)
  // is named by what it is: a dimension in its Buy name ("8 1/2×11", "48×96") is a sheet size, not a stock.
  if (!/^lumber/.test(id) && item.category !== "lumber") return plainStockName(shown);
  const size = shown.match(/(\d+)\s*[x×]\s*(\d+)/);
  if (!size) return plainStockName(shown);
  const nominal = `${size[1]}×${size[2]}`;
  const species = namedLumberFromPrompt(prompt)?.display;
  if (species && shown.toLowerCase().startsWith(species.toLowerCase())) return `${species} ${nominal}`;
  return nominal;
}

/** "Chipboard sheet 8 1/2×11" names the stock "chipboard sheet": the size is dropped and the noun reads mid-sentence. */
function plainStockName(shown: string): string {
  const bare = shown.replace(/\s*\(.*\)\s*$/, "").replace(/\s+[\d\s/.]+\s*[x×]\s*[\d\s/.]+$/, "").trim();
  return /^[A-Z][a-z]/.test(bare) ? bare.charAt(0).toLowerCase() + bare.slice(1) : bare;
}

/** "2×" is the note's name for any 2× board. "3/4\" sheet" is the note's name for ¾" plywood. */
function claimMatches(claim: string, id: string, prompt: string): boolean {
  const want = normStock(claim);
  const got = normStock(stockPhrase(prompt, id));
  if (want === got) return true;
  // "2× legs" already means the 2× the cut list sells (2×2 or 2×4). A species on the prompt
  // does not rename that cut when the part is still a 2×.
  if (want === "2×" && /^lumber-2x/.test(id)) return true;
  if (want === "3/4 sheet" && /^plywood-3-4/.test(id)) return true;
  return false;
}

function unanimous(parts: Panel[], prompt: string): string | null {
  if (!parts.length) return null;
  const phrases = parts.map((p) => stockPhrase(prompt, cutStockId(p)));
  return phrases.every((x) => x === phrases[0]) ? phrases[0] : null;
}

function allMatch(claim: string, parts: Panel[], prompt: string): boolean {
  return parts.length > 0 && parts.every((p) => claimMatches(claim, cutStockId(p), prompt));
}

const SEAT_APRONS = /((?:3\/4|¾)["″]?\s*plywood)(\s+seat and aprons)\b/gi;
const TWO_BY_LEGS = /\b2[×x](?=\s+legs?\b)/g;
const APRON_NEST = /Aprons nest on the ([^.]+)\./g;

function alignNote(note: string, panels: Panel[], prompt: string): string {
  const seats = panels.filter((p) => /\bseat\b/i.test(p.name));
  const aprons = panels.filter((p) => /\bapron\b/i.test(p.name));
  const legs = panels.filter((p) => /\bleg\b/i.test(p.name));
  let next = note.replace(SEAT_APRONS, (m, claim: string) => {
    const seatOk = allMatch(claim, seats, prompt);
    const apronOk = allMatch(claim, aprons, prompt);
    if (seatOk && (apronOk || !aprons.length)) return m;
    if (!seats.length && apronOk) return m;
    const seatPhrase = unanimous(seats, prompt);
    const apronPhrase = unanimous(aprons, prompt);
    if (seatPhrase && apronPhrase && seatPhrase === apronPhrase) return `${seatPhrase} seat and aprons`;
    if (seatOk && !apronOk) return `${claim} seat`;
    if (!seatOk && apronOk && apronPhrase) return `${apronPhrase} aprons`;
    if (seatPhrase && (!aprons.length || !apronPhrase)) return `${seatPhrase} seat`;
    if (apronPhrase && !seats.length) return `${apronPhrase} aprons`;
    // Seat and aprons are different stocks: this sentence cannot name both. Say nothing about stock.
    if (seats.length && aprons.length) return "seat and aprons";
    return m;
  });
  next = next.replace(TWO_BY_LEGS, (claim) => {
    if (!legs.length || allMatch(claim, legs, prompt)) return claim;
    const phrase = unanimous(legs, prompt);
    return phrase ?? claim;
  });
  next = next.replace(APRON_NEST, (m, claim: string) => {
    if (!aprons.length || allMatch(claim, aprons, prompt)) return m;
    const phrase = unanimous(aprons, prompt);
    return phrase ? `Aprons nest on the ${phrase}.` : m;
  });
  return next;
}

/** Notes name the stock the parts are cut from. Same sentences; only a wrong stock name changes. */
export function notesNameRealStock(project: YardProject): YardProject {
  const notes = project.notes ?? [];
  const panels = project.panels ?? [];
  if (!notes.length || !panels.length) return project;
  const prompt = project.prompt ?? "";
  const next = notes.map((n) => alignNote(n, panels, prompt));
  if (next.every((n, i) => n === notes[i])) return project;
  return { ...project, notes: next };
}
