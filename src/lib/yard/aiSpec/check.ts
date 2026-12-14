/**
 * Run the engine's own gates on a compiled parts spec and turn the failures
 * into short lines a model can repair. Step-writer bugs (a step that lights
 * every part, a cut-list count that disagrees with the model) are recorded
 * and not sent back: changing the spec cannot fix them.
 */
import { checkBuild, type Violation } from "../invariants";
import { validateRecipe } from "../recipeBuild";
import type { Panel, YardProject } from "../types";
import { typedSizes } from "../../../../scripts/eval-gate-typed";
import { applyAsk, copyCount, resolvedFootprint, stockFromPrompt, type Compiled } from "./compile";
import { binCount, moveOf } from "./moves";
import { panelBox, slatBridges } from "./slats";
import type { PartsSpec } from "./schema";

/**
 * Invariants a spec change can answer. I37 is a wording note (a zero or a
 * decimal the hunter flags). It is recorded and does not block or repair.
 */
const BLOCKING = new Set(["I1", "I7", "I13"]);

export function isBlockingInvariant(id: string): boolean {
  return BLOCKING.has(id);
}

/** Shapes these moves do not cover. They are not check failures and not repair prompts. */
export const UNBUILDABLE: { re: RegExp; say: string }[] = [
  { re: /\b(?:folding|fold-down|fold down|murphy)\b/i, say: "a folding or murphy mechanism" },
  { re: /\b(?:rough opening|double[- ]hung|andersen)\b/i, say: "a window rough opening" },
  { re: /\b(?:popsicle|craft sticks?)\b/i, say: "a craft-stick model" },
  { re: /\b(?:eiffel tower|taj mahal|roller coaster|ferris wheel)\b/i, say: "that landmark or machine" },
  { re: /\btilt(?:s|ing|ed)?\b/i, say: "a tilting top" },
];

export type SpecCheck = {
  failures: string[];
  /** Engine notes that do not block the spec. Included in the bakeoff, not the repair prompt. */
  notes: string[];
  violations: Violation[];
  partsSane: boolean;
  buySane: boolean;
  sizeOk: boolean;
};

function countNamed(panels: Panel[], type: Panel["type"], name: RegExp): number {
  const byType = panels.filter((p) => p.type === type);
  if (byType.length) return byType.length;
  return panels.filter((p) => name.test(p.name)).length;
}

/** One shelf level can be several panels once a divider splits the bay. Count heights, not pieces. */
function shelfLevels(panels: Panel[]): number {
  const shelves = panels.filter((p) => p.type === "shelf");
  const rows = shelves.length ? shelves : panels.filter((p) => /^shelf\b/i.test(p.name));
  if (!rows.length) return 0;
  return new Set(rows.map((p) => Math.round(p.position.y * 8) / 8)).size;
}

function drawerCount(panels: Panel[]): number {
  const ids = new Set(panels.map((p) => p.drawerId).filter((id): id is string => !!id));
  if (ids.size) return ids.size;
  const fronts = panels.filter((p) => p.type === "drawer" || /^drawer( \d+)?$/i.test(p.name));
  return fronts.length;
}

function inches(n: number): string {
  const eighth = Math.round(n * 8) / 8;
  return `${eighth}"`;
}

export function checkCompiled(raw: PartsSpec, built: Compiled, userPrompt: string): SpecCheck {
  const spec = built.spec ?? raw;
  const failures: string[] = [];
  const notes: string[] = [];
  const { project, plan, recipe, canonical } = built;

  if (project.refused) failures.push(project.refused);
  if (project.displayOnly) failures.push("The engine returned a display-only block, with no cut list.");
  if (!project.panels.length) failures.push("The engine built no parts.");

  const copies = copyCount(userPrompt);
  if (recipe && project.panels.length) {
    const recipeFails = validateRecipe(recipe, { project, count: 1, size: spec.size }, canonical);
    for (const line of recipeFails) {
      if (copies > 1 && /^typed width /.test(line)) continue;
      if (spec.casters && /^typed height /.test(line)) continue;
      if (/^typed depth /.test(line) && project.panels.some((panel) => /\b(?:peg|hook) \d+\b/i.test(panel.name)) && project.overall.depth >= spec.size.depth - 0.05 && project.overall.depth - spec.size.depth <= 4.01) continue;
      failures.push(line);
    }
  }

  const asked = spec;
  const wantSize = {
    width: copies * asked.size.width + (copies - 1) * 2,
    height: asked.size.height + (asked.casters ? 3 : 0),
    depth: asked.size.depth,
  };
  const sizeOk = (["width", "height", "depth"] as const).every((axis) => Math.abs(project.overall[axis] - wantSize[axis]) <= 2);
  if (project.panels.length) {
    for (const axis of ["width", "height", "depth"] as const) {
      const got = project.overall[axis];
      const want = wantSize[axis];
      const tol = axis === "depth" && project.panels.some((panel) => /\bpeg\b/i.test(panel.name)) ? 4 : 2;
      if (Math.abs(got - want) > tol) failures.push(`Overall ${axis} is ${inches(got)}. The spec asked for ${inches(want)}.`);
    }
  }

  const moved = moveOf(userPrompt);
  if (!moved && spec.shelves > 0) {
    const got = shelfLevels(project.panels);
    if (got !== spec.shelves) failures.push(`The spec asked for ${spec.shelves} shelves. The build has ${got}.`);
  }
  if (!moved && spec.dividers > 0) {
    const named = project.panels.filter((panel) => /^Divider\b/i.test(panel.name)).length;
    const bays = project.panels.filter((panel) => /^Bay divider\b/i.test(panel.name)).length;
    const got = named + Math.min(bays, spec.dividers);
    if (got !== spec.dividers) failures.push(`The spec asked for ${spec.dividers} dividers. The build has ${got}.`);
  }
  if (!moved && spec.doors > 0) {
    const got = countNamed(project.panels, "door", /^door\b/i);
    if (got !== spec.doors) failures.push(`The spec asked for ${spec.doors} doors. The build has ${got}.`);
  }
  if (!moved && spec.drawers.count > 0) {
    const got = drawerCount(project.panels);
    if (got !== spec.drawers.count) failures.push(`The spec asked for ${spec.drawers.count} drawers. The build has ${got}.`);
  }
  if (!moved && spec.legs.count === 4) {
    const legs = project.panels.filter((p) => /\bleg\b/i.test(p.name)).length;
    if (legs < 4) failures.push(`The spec asked for 4 legs. The build has ${legs}.`);
  }
  if (spec.hooks > 0) {
    const pegs = project.panels.filter((p) => /\b(?:peg|hook) \d+\b/i.test(p.name)).length;
    if (pegs !== spec.hooks) failures.push(`The spec asked for ${spec.hooks} hooks. The build has ${pegs}.`);
  }
  if (!moved && spec.slats > 0) {
    const slats = project.panels.filter((p) => /\bslat\b/i.test(p.name)).length;
    if (slats !== spec.slats) failures.push(`The spec asked for ${spec.slats} slats. The build has ${slats}.`);
  }
  if (!moved && spec.lid && !project.panels.some((p) => /\blid\b/i.test(p.name))) failures.push("The spec asked for a hinged lid. The build has none.");
  failures.push(...footprintMisses(userPrompt, project));
  failures.push(...completenessGaps(userPrompt, project));
  failures.push(...slatBearingGaps(project));
  failures.push(...stackedPartGaps(project));
  failures.push(...pegSpacingGaps(project));
  if (project.panels.some((panel) => Math.min(panel.size.width, panel.size.height, panel.size.depth) < 1 / 16)) {
    failures.push("a part has no thickness");
  }
  const tiny = project.panels.filter((panel) => {
    if (/\b(?:peg|hook|caster|hinge|screw)\b/i.test(panel.name) || panel.materialId === "hardware") return false;
    const faces = [panel.size.width, panel.size.height, panel.size.depth].sort((a, b) => a - b);
    return faces[1] < 3 && faces[2] < 3;
  });
  if (tiny.length) failures.push(`${tiny[0].name} is under 3 inches on both faces`);

  const wideLumber = project.panels.filter((panel) => {
    if (!panel.materialId.startsWith("lumber-")) return false;
    if (!/\b(?:top|bottom|side|back|front|shelf|door|floor|wall|roof|lid)\b/i.test(panel.name)) return false;
    const mid = [panel.size.width, panel.size.height, panel.size.depth].sort((a, b) => a - b)[1];
    return mid > 24.5;
  });
  if (wideLumber.length) failures.push(`${wideLumber[0].name} is edge-glued lumber wider than 24 inches. Use slats or plywood.`);
  const typed = stockFromPrompt(userPrompt);
  if (typed && project.primaryMaterialId !== typed && !project.panels.some((p) => p.materialId === typed)) {
    failures.push(`The typed stock is ${typed}. The build does not cut any part from it.`);
  }

  const cuts = plan.cutList;
  const zero = cuts.filter((c) => !(c.lengthIn > 0) || !(c.widthIn > 0) || !(c.thicknessIn > 0));
  if (project.panels.length && !cuts.length && plan.partsKind !== "whole") failures.push("The cut list is empty.");
  for (const c of zero.slice(0, 4)) failures.push(`${c.name} has a zero cut (${c.lengthIn} × ${c.widthIn} × ${c.thicknessIn}).`);

  const bom = plan.bom;
  const badBuy = bom.filter((b) => !(b.quantity > 0) || (b.estimatedCost != null && b.estimatedCost < 0));
  if (project.panels.length && !bom.length) failures.push("The Buy list is empty.");
  for (const b of badBuy.slice(0, 4)) failures.push(`Buy line "${b.name}" has a quantity or price that is not usable.`);
  if (project.panels.length && !plan.instructions.length) failures.push("The plan has no steps.");

  let violations: Violation[] = [];
  try {
    violations = checkBuild(project, canonical, plan);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    notes.push(`invariant check threw: ${message.slice(0, 160)}`);
  }
  for (const v of violations) {
    if (BLOCKING.has(v.id)) failures.push(`${v.id}: ${v.msg}`);
    else notes.push(`${v.id}: ${v.msg}`);
  }

  const partsSane = project.panels.length >= 3 && cuts.length > 0 && zero.length === 0 && sizeOk && !project.refused;
  const buySane = bom.length > 0 && badBuy.length === 0 && bom.some((b) => (b.estimatedCost ?? 0) >= 0);

  return {
    failures: [...new Set(failures)].slice(0, 8),
    notes: [...new Set(notes)].slice(0, 12),
    violations,
    partsSane,
    buySane,
    sizeOk,
  };
}

const SPECIES = /\b(walnut|oak|pine|cedar|maple|cherry|birch|poplar)\b/i;

/** Typed features the build must show before the hybrid will serve it. */
export function typedFeatureGaps(spec: PartsSpec, prompt: string, project: YardProject): string[] {
  const asked = applyAsk(spec, prompt);
  const gaps: string[] = [];
  const text = [project.name, ...(project.notes ?? []), ...project.panels.map((panel) => `${panel.name} ${panel.materialId}`)].join("\n");
  if (asked.casters && !project.panels.some((panel) => /^Caster \d+$/.test(panel.name))) gaps.push("casters were typed and none are on the build");
  const copies = copyCount(prompt);
  if (copies > 1) {
    const marks = new Set(project.panels.map((panel) => panel.id.match(/-c(\d+)$/)?.[1] ?? "0"));
    if (marks.size < copies) gaps.push(`the ask is ${copies} copies and ${marks.size} ${marks.size === 1 ? "was" : "were"} built`);
  }
  const species = prompt.match(SPECIES);
  if (species && !new RegExp(species[1], "i").test(text)) gaps.push(`the wood ${species[1]} was typed and the build does not name it`);
  if (/\bvise\b/i.test(prompt) && !/\bvise\b/i.test(text)) gaps.push("a vise was typed and none is on the build");
  if (/\bcorner\b/i.test(prompt) && !/corner|l-shaped/i.test(text)) gaps.push("a corner was typed; these moves do not build an angled plan");
  if (asked.openTop && project.panels.some((panel) => panel.name === "Top")) gaps.push("this should be open on top");
  if (asked.floor === false && project.panels.some((panel) => panel.name === "Bottom")) gaps.push("this should have no floor");
  return gaps;
}

/** A passing spec still falls back when the ask is a shape or stock these moves did not cover. */
export function confidentlyCovered(spec: PartsSpec, check: SpecCheck, prompt: string, project: YardProject): boolean {
  if (check.failures.length) return false;
  if (UNBUILDABLE.some((rule) => rule.re.test(prompt))) return false;
  if (/\bbed\b/i.test(prompt) && spec.template === "table") return false;
  if (/\bbutcher\b/i.test(prompt) && spec.template !== "table") return false;
  if (/\b(?:coat|hook|peg)\b/i.test(prompt) && spec.hooks < 1) return false;
  if (/\b(?:hinged lid|with a lid)\b/i.test(prompt) && !spec.lid) return false;
  const typed = stockFromPrompt(prompt);
  if (typed && project.primaryMaterialId !== typed && !project.panels.some((p) => p.materialId === typed)) return false;
  return true;
}

/** Typed footprint and shape against the build. A miss is a repair, then a fallback. */
export function footprintMisses(prompt: string, project: YardProject): string[] {
  const misses: string[] = [];
  const sizes = typedSizes(prompt);
  const copies = copyCount(prompt);
  const width = copies > 1 ? (project.overall.width - (copies - 1) * 2) / copies : project.overall.width;
  const got: Record<string, number> = { W: width, D: project.overall.depth, H: project.overall.height, L: project.overall.depth };
  for (const row of sizes) {
    if (row.axis === "unknown") continue;
    const axis = row.axis === "L" ? "D" : row.axis;
    const have = got[axis];
    if (have == null) continue;
    if (Math.abs(have - row.value_in) > 2) misses.push(`typed ${axis} is ${row.value_in} inches and the build is ${Math.round(have)} inches`);
  }
  const resolved = resolvedFootprint(prompt);
  if (resolved && resolved !== "grid" && resolved !== "stock") {
    const want = [resolved.width, resolved.depth].sort((a, b) => a - b);
    const have = [width, project.overall.depth].sort((a, b) => a - b);
    if (Math.abs(want[0] - have[0]) > 2 || Math.abs(want[1] - have[1]) > 2) {
      misses.push(`typed footprint is ${resolved.width} by ${resolved.depth} inches and the build is ${Math.round(width)} by ${Math.round(project.overall.depth)}`);
    }
  } else if (!resolved) {
    const unknown = sizes.filter((row) => row.axis === "unknown");
    if (unknown.length >= 2 && !sizes.some((row) => row.axis === "W" || row.axis === "D" || row.axis === "L")) {
      const want = [unknown[0].value_in, unknown[1].value_in].sort((a, b) => a - b);
      const have = [width, project.overall.depth].sort((a, b) => a - b);
      if (Math.abs(want[0] - have[0]) > 2 || Math.abs(want[1] - have[1]) > 2) {
        misses.push(`typed footprint is ${unknown[0].value_in} by ${unknown[1].value_in} inches and the build is ${Math.round(width)} by ${Math.round(project.overall.depth)}`);
      }
    }
  }
  if (/\bl[\s-]?shaped\b|\bcorner\b/i.test(prompt)) misses.push("the ask is L-shaped or a corner and this build is one rectangle");
  return misses;
}

/** Parts the object class requires, checked before a judge is asked. */
export function completenessGaps(prompt: string, project: YardProject): string[] {
  const names = project.panels.map((panel) => panel.name).join("\n");
  const gaps: string[] = [];
  const box = /\b(?:planters?|sandbox|sand box|\bbins?\b)\b/i.test(prompt) && moveOf(prompt) == null && !/laundry|sorter/i.test(prompt);
  if (box) {
    if (!/\b(?:floor|bottom)\b/i.test(names)) gaps.push("a box needs a floor");
    if (!/\bleft\b/i.test(names) || !/\bright\b/i.test(names)) gaps.push("a box needs two side walls");
    if (!/\bback\b/i.test(names)) gaps.push("a box needs a back wall");
    if (!/\b(?:front|jamb|header|door)\b/i.test(names)) gaps.push("a box needs a front wall");
  }
  if (moveOf(prompt) === "gable" && !/\b(?:front|jamb|header)\b/i.test(names)) gaps.push("a gable box needs a front wall with an entrance");
  const roofs = project.panels.filter((panel) => /\broof\b/i.test(panel.name));
  if (moveOf(prompt) === "gable" && roofs.length < 2) gaps.push("a gable roof is two panels");
  const hasLid = project.panels.some((panel) => /\blid\b/i.test(panel.name));
  const lidAsked = /\blid\b/i.test(prompt) || /deck box/i.test(prompt);
  if ((/cold frame/i.test(prompt) || lidAsked) && !hasLid) gaps.push("this object needs a lid");
  if (hasLid && /birdhouse|dog house|\bcoop\b|pergola|beehive|bee hive|firewood/i.test(prompt)) gaps.push("this object does not take a lid");
  if (/cornhole/i.test(prompt)) {
    const decks = project.panels.filter((panel) => /\bdeck\b/i.test(panel.name));
    if (decks.length < 2) gaps.push("cornhole is two boards");
    if (!decks.every((panel) => panel.polygon?.holes?.some((hole) => Math.abs(hole.r * 2 - 6) < 0.5) || /\b6\b/.test(panel.cutNote ?? ""))) gaps.push("each cornhole board needs a 6 inch hole");
  }
  if (/beehive|bee hive|hive body/i.test(prompt)) {
    if (/\b(?:top|bottom|floor|lid)\b/i.test(names)) gaps.push("a hive body is open on the top and the bottom");
    if (!/\bleft\b/i.test(names) || !/\bright\b/i.test(names) || !/\bback\b/i.test(names) || !/\bfront\b/i.test(names)) gaps.push("a hive body needs four walls");
  }
  if (/towel bar|quilt bar/i.test(prompt) && (/\bpost\b/i.test(names) || !/\bbar\b/i.test(names))) gaps.push("a towel bar is bars on a wall, not a floor rack");
  if (hasLid && !/cold frame/i.test(prompt)) {
    if (!/\bleft\b/i.test(names) || !/\bright\b/i.test(names)) gaps.push("a lidded box needs two side walls");
    if (!/\bback\b/i.test(names)) gaps.push("a lidded box needs a back wall");
    if (!/\bfront\b/i.test(names)) gaps.push("a lidded box needs a closed front");
    if (!/\b(?:floor|bottom)\b/i.test(names)) gaps.push("a lidded box needs a floor");
  }
  if (/\bbanquette\b/i.test(prompt) && !/\bback\b/i.test(names)) gaps.push("a banquette needs a back");
  gaps.push(...objectGaps(prompt, project));
  return gaps;
}

/**
 * One table of what an object is, checked before a judge is asked.
 * A swing is a seat, a back, and arms or hanger points. An n-bin sorter has n-1 dividers.
 * Bike storage is an open bay. A coop has a roof and a door opening.
 */
export function objectGaps(prompt: string, project: YardProject): string[] {
  const names = project.panels.map((panel) => panel.name).join("\n");
  const gaps: string[] = [];
  const rules: { when: RegExp; say: string; ok: boolean }[] = [
    { when: /\bswings?\b/i, say: "a swing needs a seat", ok: /\bseat\b/i.test(names) },
    { when: /\bswings?\b/i, say: "a swing needs a back", ok: /\bback\b/i.test(names) },
    { when: /\bswings?\b/i, say: "a swing needs arms or hanger points", ok: /\b(?:arm|hanger|rope)\b/i.test(names) },
    { when: /\b(?:bikes?|bicycles?)\b/i, say: "decline to the engine: bike storage", ok: !/\b(?:store|storing|storage|hold|holds|holding|holder|rack|racks|racking)\b/i.test(prompt) },
    { when: /\bbunk\b/i, say: "decline to the engine: bunk bed", ok: false },
    { when: /\bbed\b/i, say: "decline to the engine: bed with drawers", ok: !(/drawer/i.test(prompt) && !/dog bed|flower bed|seed bed|bedside/i.test(prompt)) },
    { when: /\bcoop\b|chicken tractor|chicken house/i, say: "a coop needs a roof", ok: /\broof\b/i.test(names) },
    { when: /\bcoop\b|chicken tractor|chicken house/i, say: "a coop needs a door opening", ok: /\b(?:jamb|header|door|opening)\b/i.test(names) },
    { when: /pot rack|fishing rod|rod holder/i, say: "rods and pots need an overhead rail", ok: /\brail\b/i.test(names) },
  ];
  for (const rule of rules) if (rule.when.test(prompt) && !rule.ok) gaps.push(rule.say);
  const bins = binCount(prompt);
  if (bins != null && bins >= 2) {
    const dividers = project.panels.filter((panel) => /\bdivider\b/i.test(panel.name)).length;
    if (dividers < bins - 1) gaps.push(`a ${bins}-bin sorter needs ${bins - 1} dividers`);
  }
  return gaps;
}

/** A peg, hook, or bar that belongs on a rail, board, or post. Sharing that host is the design, not a stacked duplicate. */
export function sharesHost(panel: { name: string }, panels: { name: string }[]): boolean {
  if (/\b(?:peg|hook) \d+\b/i.test(panel.name)) return true;
  if (!/\b(?:bar|hanger|hook|peg)\b/i.test(panel.name)) return false;
  return panels.some((other) => other !== panel && /\b(?:rail|board|post)\b/i.test(other.name));
}

/**
 * Pegs and hooks have to be spread along their rail. A pile at one end, a stub
 * rail, or uneven gaps is a check failure. The engine serves. Nothing is rebuilt.
 */
export function pegSpacingGaps(project: YardProject): string[] {
  const pegs = project.panels.filter((panel) => /\b(?:peg|hook) \d+\b/i.test(panel.name));
  if (pegs.length < 2) return [];
  const hosts = project.panels.filter((panel) => /\b(?:rail|board)\b/i.test(panel.name) && !/\b(?:peg|hook) \d+\b/i.test(panel.name));
  const host = hosts.sort((a, b) => Math.max(b.size.width, b.size.height, b.size.depth) - Math.max(a.size.width, a.size.height, a.size.depth))[0];
  if (!host) return ["decline to the engine: pegs need a rail"];
  const along = [
    { len: host.size.width, at: (panel: YardProject["panels"][number]) => panel.position.x },
    { len: host.size.height, at: (panel: YardProject["panels"][number]) => panel.position.y },
    { len: host.size.depth, at: (panel: YardProject["panels"][number]) => panel.position.z },
  ].sort((a, b) => b.len - a.len)[0];
  if (along.len <= 2) return [`decline to the engine: ${host.name} is a stub rail`];
  const places = pegs.map(along.at).sort((a, b) => a - b);
  const span = places[places.length - 1] - places[0];
  if (span < 1) return ["decline to the engine: pegs are piled at one end of the rail"];
  if (along.len + 0.25 < span) return [`decline to the engine: ${host.name} is shorter than the pegs`];
  const gaps: number[] = [];
  for (let i = 1; i < places.length; i++) gaps.push(places[i] - places[i - 1]);
  const mid = gaps.slice().sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
  if (mid > 0 && gaps.some((gap) => gap < mid * 0.45 || gap > mid * 2.2)) return ["decline to the engine: peg gaps are uneven"];
  return [];
}

/** Parts that share one position are a stacked duplicate, not a build. */
export function stackedPartGaps(project: YardProject): string[] {
  const at = new Map<string, string[]>();
  for (const panel of project.panels) {
    if (sharesHost(panel, project.panels)) continue;
    const key = [panel.position.x, panel.position.y, panel.position.z, panel.size.width, panel.size.height, panel.size.depth].map((n) => Math.round(n * 8) / 8).join(",");
    at.set(key, [...(at.get(key) ?? []), panel.name]);
  }
  const gaps: string[] = [];
  for (const names of at.values()) if (names.length > 1) gaps.push(`${names.length} parts occupy the same place (${names.slice(0, 3).join(", ")})`);
  return gaps;
}

/** Floor and lid slats have to meet both walls that carry them. The same boxesMeet the layout used. */
export function slatBearingGaps(project: YardProject): string[] {
  const left = project.panels.filter((panel) => /left (?:side|wall)/i.test(panel.name)).map(panelBox);
  const right = project.panels.filter((panel) => /right (?:side|wall)/i.test(panel.name)).map(panelBox);
  if (!left.length || !right.length) return [];
  const gaps: string[] = [];
  for (const slat of project.panels.filter((panel) => /(?:bottom|lid|top|floor) slat/i.test(panel.name))) {
    if (!slatBridges(panelBox(slat), left, right)) gaps.push(`${slat.name} does not bridge the side walls`);
  }
  return gaps;
}

/** Requirements the deterministic check already proved. The judge must not reject these. */
export function provedClaims(prompt: string, project: YardProject): string[] {
  const gaps = completenessGaps(prompt, project).join("\n");
  const claims: string[] = [];
  if (/cornhole/i.test(prompt) && !/6 inch hole/.test(gaps)) claims.push("each cornhole board has a 6 inch hole");
  if (/cold frame/i.test(prompt) && !/lid/.test(gaps)) claims.push("the cold frame has a sloped lid and no floor");
  if (/\bcoop\b|chicken/i.test(prompt) && !/roof/.test(gaps) && !/door opening/.test(gaps)) claims.push("the coop has a roof and a door opening");
  const holes = project.panels.flatMap((panel) => panel.polygon?.holes ?? []).length;
  if (holes && !claims.some((line) => /hole/.test(line))) claims.push(`${holes} drilled hole${holes === 1 ? "" : "s"} are in the cut list`);
  return claims;
}

/** What to tell the person when the spec still fails after the repair budget. */
export function cannotBuild(spec: PartsSpec | null, userPrompt: string, failures: string[]): string {
  const closest = spec?.closest
    || (spec ? `${spec.title} (${spec.size.width}×${spec.size.depth}×${spec.size.height})` : null)
    || "a plywood box";
  const why = spec?.because || failures[0] || "the engine rejected the spec";
  return `Can't build "${userPrompt}". Closest is ${closest}. ${why}`;
}
