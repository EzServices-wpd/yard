/**
 * Run the engine's own gates on a compiled parts spec and turn the failures
 * into short lines a model can repair. Step-writer bugs (a step that lights
 * every part, a cut-list count that disagrees with the model) are recorded
 * and not sent back: changing the spec cannot fix them.
 */
import { getCatalogItem } from "../catalog";
import { speciesOfBoardLabel } from "../speciesPrice";
import { checkBuild, type Violation } from "../invariants";
import { validateRecipe } from "../recipeBuild";
import type { BuildPlan, Panel, YardProject } from "../types";
import { typedSizes } from "../../../../scripts/eval-gate-typed";
import { applyAsk, buyListsStock, buyShortfall, copyCount, outdoorClass, resolvedFootprint, sheetOverbuy, stockFromPrompt, stockSection, wantsSuspended, wantsWallMount, type Compiled } from "./compile";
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
  failures.push(...partCollisionGaps(project));
  failures.push(...pegSpacingGaps(project));
  failures.push(...craftGaps(userPrompt, project, plan));
  failures.push(...structuralGaps(userPrompt, project, plan, spec.mount ?? ""));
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
  const sameStock = (id: string) => id === typed || (typed?.startsWith("plywood-") && id.startsWith("plywood-") && planed(stockSection(id).thick, stockSection(typed).thick));
  if (typed && project.primaryMaterialId !== typed && !project.panels.some((p) => sameStock(p.materialId))) {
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
  const got: Record<string, number> = { W: width, D: project.overall.depth, H: project.overall.height, L: project.overall.width };
  const hasLong = sizes.some((row) => row.axis === "L");
  for (const row of sizes) {
    if (row.axis === "unknown") continue;
    const axis = row.axis === "L" ? "W" : row.axis === "W" && hasLong ? "D" : row.axis;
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
    if (/sandbox|sand box/i.test(prompt)) {
      if (/\b(?:floor|bottom)\b/i.test(names)) gaps.push("a sandbox has no solid wood floor");
    } else if (!/\b(?:floor|bottom)\b/i.test(names)) gaps.push("a box needs a floor");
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
    if (!decks.every((panel) => {
      const hole = panel.polygon?.holes?.find((item) => Math.abs(item.r * 2 - 6) < 0.5);
      const fromTop = hole ? Math.abs(panel.size.depth - hole.y - 9) < 1.5 : false;
      return !!hole && fromTop;
    })) gaps.push("each cornhole board needs a 6 inch hole centered 9 inches from the top");
  }
  if (/beehive|bee hive|hive body/i.test(prompt)) {
    if (/\b(?:top|bottom|floor|lid)\b/i.test(names)) gaps.push("a hive body is open on the top and the bottom");
    if (!/\bleft\b/i.test(names) || !/\bright\b/i.test(names) || !/\bback\b/i.test(names) || !/\bfront\b/i.test(names)) gaps.push("a hive body needs four walls");
  }
  if (/towel bar|quilt bar/i.test(prompt) && (/\bpost\b/i.test(names) || !/\bbar\b/i.test(names))) gaps.push("a towel bar is bars on a wall, not a floor rack");
  if (hasLid && !/cold frame|sandbox|sand box/i.test(prompt)) {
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

function near(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.2;
}

/** 0.70 against 0.75 is planing. 0.25 against 0.75 is the wrong sheet. */
function planed(a: number, b: number): boolean {
  return Math.abs(a - b) <= 0.08;
}

/** Two rows for one catalog id, or a unit price that is not that item's catalog price. */
export function catalogPriceGap(plan: BuildPlan): string | null {
  const seen = new Set<string>();
  for (const line of plan.bom) {
    if (!line.catalogId) continue;
    const item = getCatalogItem(line.catalogId);
    if (!item || item.unitCostUsd == null) continue;
    if (seen.has(line.catalogId)) return `${item.name} is listed twice on the Buy`;
    seen.add(line.catalogId);
    const unit = (line.estimatedCost ?? -1) / Math.max(1, line.quantity);
    if (Math.abs(unit - item.unitCostUsd) > 0.02) return `${item.name} is priced at $${unit.toFixed(2)}, not the catalog $${item.unitCostUsd.toFixed(2)}`;
  }
  return null;
}

/** Desk organizers, trays, planters, caddies, and bins are open. A panel across that face closes them. */
export function accessCover(prompt: string, project: YardProject): string | null {
  if (!/\b(?:organizers?|trays?|planters?|cadd(?:y|ies)|bins?)\b/i.test(prompt) || /laundry|sorter/i.test(prompt)) return null;
  const width = project.overall.width;
  const depth = project.overall.depth;
  const height = project.overall.height;
  const panel = project.panels.find((item) => {
    if (/\b(?:leg|post|cleat|peg|hook|rail|divider|shelf)\b/i.test(item.name)) return false;
    const spans = item.size.width >= width * 0.8 && item.size.depth >= depth * 0.8 && item.size.height <= 1.25;
    const atTop = item.position.y + item.size.height >= height - 1.25;
    const named = /\b(?:top|lid|cover)\b/i.test(item.name);
    return spans && (atTop || named);
  });
  return panel ? `${panel.name} covers the open top` : null;
}

/** Thickness, outdoor sheet, splices, hardware, small-sheet Buy, and axis honesty. A miss is a repair or the engine. */
export function craftGaps(prompt: string, project: YardProject, plan: BuildPlan): string[] {
  const gaps: string[] = [];
  for (const panel of project.panels) {
    if (!panel.materialId?.startsWith("lumber-") && !panel.materialId?.startsWith("plywood-")) continue;
    if (/\b(?:peg|hook) \d+\b/i.test(panel.name) || /\b(?:foot|glide|caster|anchor|jamb|header|sill)\b/i.test(panel.name)) continue;
    const section = stockSection(panel.materialId);
    const dims = [panel.size.width, panel.size.height, panel.size.depth].sort((a, b) => a - b);
    const thinOk = planed(dims[0], section.thick);
    const board = section.face - section.thick > 0.3;
    const rippedStick = board && near(dims[1], section.thick) && !near(dims[1], section.face);
    if (!thinOk || rippedStick) {
      gaps.push(`${panel.name} is cut ${dims[0].toFixed(2)} thick from ${panel.materialId}`);
      break;
    }
    const role = /\b(?:drawer|top|shelf|seat|side|back|front|bottom)\b/i.test(panel.name) && !/\b(?:stretcher|rail|leg|post|jamb|header|peg|hook|frame|slat|rung|brace|lip|wall|roof)\b/i.test(panel.name);
    if (role && dims[1] < 2) gaps.push(`${panel.name} is ${dims[1].toFixed(2)} inches wide`);
  }
  for (const cut of plan.cutList) {
    if (/\b(?:foot|glide)\b/i.test(cut.name)) continue;
    const item = getCatalogItem(cut.id.split("|")[0]);
    if (!item || item.formFactor !== "sheet") continue;
    if (!planed(cut.thicknessIn, item.dims.thickness ?? 0)) {
      gaps.push(`${cut.name} is cut ${cut.thicknessIn} thick from ${item.id}`);
      break;
    }
  }
  for (const cut of plan.cutList) {
    if (!(cut.edgeStrips && cut.edgeStrips > 1)) continue;
    const panel = project.panels.find((item) => item.name === cut.name || cut.partIds?.includes(item.id));
    const id = panel?.materialId;
    if (!id?.startsWith("lumber-")) continue;
    const item = getCatalogItem(id);
    const need = cut.lengthIn * cut.edgeStrips * Math.max(1, cut.quantity);
    const bought = plan.bom.filter((line) => line.catalogId === id).reduce((sum, line) => sum + line.quantity, 0) * (item?.dims.length ?? 96);
    if (bought + 1 < need) {
      gaps.push(`${cut.name} is edge-glued and the Buy is short`);
      break;
    }
  }
  if (outdoorClass(prompt)) {
    const interior = project.panels.find((panel) => panel.materialId.startsWith("plywood-") && !panel.materialId.includes("exterior"));
    if (interior) gaps.push(`${interior.name} is interior plywood on an outdoor build`);
    const posts = project.panels.some((panel) => /\bpost\b/i.test(panel.name));
    const buy = plan.bom.map((line) => line.name).join(" ");
    if (posts && /glide/i.test(buy)) gaps.push("outdoor posts sit on furniture glides");
    if (posts && !/anchor/i.test(buy)) gaps.push("outdoor posts need anchors");
  }
  const spans = project.panels.filter((panel) => /\brun \d+\b/i.test(panel.name) && /beam|rafter/i.test(panel.name));
  const supports = project.panels.filter((panel) => /\b(?:post|support)\b/i.test(panel.name));
  for (const span of spans) {
    const axes = [
      { len: span.size.width, a0: span.position.x, a1: span.position.x + span.size.width, key: "x" as const },
      { len: span.size.height, a0: span.position.y, a1: span.position.y + span.size.height, key: "y" as const },
      { len: span.size.depth, a0: span.position.z, a1: span.position.z + span.size.depth, key: "z" as const },
    ].sort((a, b) => b.len - a.len)[0];
    const overall = axes.key === "x" ? project.overall.width : axes.key === "z" ? project.overall.depth : project.overall.height;
    for (const end of [axes.a0, axes.a1]) {
      if (end < 4 || end > overall - 4) continue;
      const held = supports.some((panel) => {
        const p0 = axes.key === "x" ? panel.position.x : axes.key === "z" ? panel.position.z : panel.position.y;
        const pLen = axes.key === "x" ? panel.size.width : axes.key === "z" ? panel.size.depth : panel.size.height;
        return end >= p0 - 4 && end <= p0 + pLen + 4;
      });
      if (!held) {
        gaps.push(`${span.name} is spliced with no support under the joint`);
        break;
      }
    }
  }
  if (project.panels.some((panel) => /caster/i.test(panel.name)) && !plan.bom.some((line) => /caster/i.test(line.name))) gaps.push("casters are missing from the Buy");
  if (/\bswings?\b/i.test(prompt)) {
    const buy = plan.bom.map((line) => line.name).join(" ");
    if (!/\b(?:chain|rope)\b/i.test(buy) || !/eye/i.test(buy)) gaps.push("a swing needs chain or rope and eye bolts in the Buy");
  }
  const waste = sheetOverbuy(plan);
  if (waste) gaps.push(waste);
  const short = buyShortfall(plan);
  if (short) gaps.push(short);
  const priced = catalogPriceGap(plan);
  if (priced) gaps.push(priced);
  const covered = accessCover(prompt, project);
  if (covered) gaps.push(covered);
  const hasLid = project.panels.some((panel) => /\blid\b/i.test(panel.name));
  if (!hasLid && plan.bom.some((line) => /piano hinge|lid stay/i.test(line.name))) gaps.push("lid hardware was bought for an object with no lid");
  const sizes = typedSizes(prompt);
  const depthTyped = sizes.some((row) => row.axis === "D" || row.axis === "L") || /\bdeep\b/i.test(prompt);
  if (/\bisland\b/i.test(prompt) && !depthTyped && project.overall.depth > 30.5) gaps.push("an assumed island depth is over 30 inches");
  const cutIds = new Set(plan.cutList.map((cut) => cut.id.split("|")[0]));
  for (const line of plan.bom) {
    const item = line.catalogId ? getCatalogItem(line.catalogId) : undefined;
    if (!item || item.formFactor !== "sheet") continue;
    if (!cutIds.has(line.catalogId ?? "")) gaps.push(`Buy sheet ${line.name} is not a cut-list stock`);
  }
  for (const note of project.notes ?? []) {
    if (/^Asked for /i.test(note)) continue;
    for (const word of note.match(/\b(?:cedar|pine|oak|walnut|maple|cherry|birch|poplar|redwood|polycarbonate|acrylic|pressure-treated)\b/gi) ?? []) {
      if (!buyListsStock(plan.bom, word)) gaps.push(`a note names ${word} and the Buy does not`);
    }
  }
  if (outdoorClass(prompt)) {
    const interior = plan.bom.find((line) => /#8|wood screw/i.test(line.name) && !/exterior|coated|stainless|structural|lag|concrete/i.test(line.name));
    if (interior) gaps.push(`${interior.name} is an interior screw on an outdoor build`);
  }
  gaps.push(...movingHardwareGaps(project, plan));
  gaps.push(...askedFeatureGaps(prompt, project, plan));
  for (const cut of plan.cutList) {
    const id = cut.id.split("|")[0];
    const item = getCatalogItem(id);
    if (!item || (item.formFactor !== "sheet" && item.formFactor !== "board")) continue;
    const species = speciesOfBoardLabel(cut.material);
    const stocked = plan.bom.some((line) => line.catalogId === id);
    const named = !species || buyListsStock(plan.bom, species.display) || buyListsStock(plan.bom, species.id);
    if (!stocked || !named) {
      gaps.push(`decline to the engine: ${cut.name} is cut from ${cut.material || item.name} and the Buy does not stock it`);
      break;
    }
  }
  const shown = plan.feasibility?.summary?.match(/~\$([\d,.]+)/);
  if (shown) {
    const sum = plan.bom.reduce((total, line) => total + (line.estimatedCost ?? 0), 0);
    if (Math.abs(Number(shown[1].replace(/,/g, "")) - sum) > 0.51) gaps.push("decline to the engine: the summary price is not the Buy total");
  }
  const budget = prompt.match(/\b(?:under|below|less than)\s*\$\s*(\d+(?:\.\d+)?)/i);
  if (budget && plan.totals.estCostUsd > Number(budget[1]) + 0.01) {
    gaps.push(`decline to the engine: the Buy is over the $${budget[1]} budget`);
  }
  const nameWords = (project.name ?? "").trim().split(/\s+/).filter(Boolean);
  const dangling = /^(?:to|for|of|and|or|somewhere|something|wide|tall|deep)$/i;
  if (nameWords.length && (dangling.test(nameWords[nameWords.length - 1] ?? "") || nameWords.every((word) => dangling.test(word)))) {
    gaps.push("decline to the engine: the name is not a complete noun");
  }
  if (/birdhouse|bird house/i.test(prompt)) {
    const hole = project.panels.some((panel) => panel.polygon?.holes?.some((item) => item.r * 2 > 1.2 && item.r * 2 < 1.6));
    const framed = project.panels.some((panel) => /\b(?:jamb|header)\b/i.test(panel.name));
    if (!hole || framed) gaps.push("a birdhouse entrance is a drilled 1.375 inch hole, not a framed opening");
  }
  if (/sandbox|sand box/i.test(prompt) && project.panels.some((panel) => /\b(?:floor|bottom)\b/i.test(panel.name))) gaps.push("a sandbox has no solid wood floor");
  if (moveOf(prompt) === "sorter" && !plan.bom.some((line) => /bag|bin/i.test(line.name))) gaps.push("a laundry sorter needs its bags or bins in the Buy");
  if (moveOf(prompt) === "stool") {
    const sides = project.panels.filter((panel) => /stretcher/i.test(panel.name)).length;
    if (sides < 4) gaps.push("a stool needs a stretcher on all four sides");
  }
  if (/cold frame/i.test(prompt)) {
    const lid = project.panels.find((panel) => /\blid\b/i.test(panel.name));
    const item = lid ? getCatalogItem(lid.materialId) : undefined;
    const thick = lid?.blank?.thicknessIn ?? 0;
    const cut = plan.cutList.find((line) => /lid/i.test(line.name));
    if (!lid || !item || !/polycarbonate/i.test(item.id) || !/polycarbonate/i.test(item.name) || thick < 0.1 || thick > 0.26) gaps.push("cold frame glazing must be polycarbonate about 1/4 inch");
    if (cut && (!/polycarbonate/i.test(cut.material) || cut.thicknessIn > 0.3 || cut.thicknessIn < 0.1)) gaps.push("the cold frame cut list does not name the polycarbonate sheet");
    const front = project.panels.find((panel) => /front wall/i.test(panel.name));
    const back = project.panels.find((panel) => /back wall/i.test(panel.name));
    const sloped = project.panels.filter((panel) => /left wall|right wall/i.test(panel.name));
    const taper = sloped.length >= 2 && sloped.every((panel) => /taper/i.test(panel.cutNote ?? "")) && !!front && !!back && front.size.height + 3 < back.size.height;
    if (!taper) gaps.push("a cold frame's sides taper, with the front lower than the back");
  }
  return gaps;
}

/**
 * Shape a carpenter would reject, checked before the judge and not by projectGrade.
 * Swing, stairs, ladders, a lemonade stand, a butcher top, and a laundry sorter
 * decline on the first build when they miss. Cornhole and a wide bed stay repairable.
 */
const SHELTER = /\b(?:coops?|chicken tractors?|dog ?houses?|playhouses?|birdhouses?|bird houses?|treehouses?|sheds?)\b/i;

/** A class with an explicit structural rule. Anything else needs both judges. */
export function hasDefinedStructure(prompt: string): boolean {
  if (moveOf(prompt) != null || SHELTER.test(prompt)) return true;
  return /\b(?:box(?:es)?|chests?|shel(?:f|ves)|bookcases?|bookshel(?:f|ves)|cabinets?|dressers?|desks?|tables?|benches|stools?|beds?|planters?|sandbox|sand box|pergolas?|swings?|stairs?|ladders?|cornhole|sorters?|laundry|counters?|lemonade|cold frames?|hives?|phone stands?|easels?|guitar)\b/i.test(prompt);
}

/** A judge rejection counts only when the reason names a part and a defect. "Board" or "Top" does not. */
export function concreteDefect(reason: string): boolean {
  const words = reason.trim().split(/\s+/).filter(Boolean);
  if (words.length < 5) return false;
  return /\b(?:missing|wrong|short|instead|without|too|not a|is not|isn't|does not|doesn't|no seat|no box|no frame)\b/i.test(reason);
}

/** A hanging build buys chain, rope, or a hook. A wall-mounted build buys a cleat and anchors. */
export function hardwareServeGaps(prompt: string, plan: BuildPlan, mount = ""): string[] {
  const buy = plan.bom.map((line) => line.name).join("\n");
  const steps = plan.instructions.map((step) => `${step.title} ${step.description}`).join("\n");
  const gaps: string[] = [];
  if (wantsSuspended(prompt, mount)) {
    const line = /\b(?:chain|rope)\b/i.test(buy) && /\b(?:eye(?:\s*bolt)?|hook|screw\s*eye)\b/i.test(buy);
    const step = /\b(?:chain|rope)\b/i.test(steps) && /\b(?:eye(?:\s*bolt)?|hook|screw\s*eye)\b/i.test(steps);
    if (!line || !step) gaps.push("decline to the engine: a hanging build needs chain or rope and an eye bolt, hook, or screw eye");
  } else if (wantsWallMount(prompt, mount)) {
    const bought = /\bcleats?\b/i.test(buy) && /\banchors?\b/i.test(buy);
    const used = /\bcleats?\b/i.test(steps) && /\banchors?\b/i.test(steps);
    if (!bought || !used) gaps.push("decline to the engine: a wall-mounted build needs a cleat and anchors in the Buy and in a step");
  }
  if (/\bcasters?\b|\bon wheels\b|\brolling\b/i.test(prompt)) {
    if (!/\bcaster/i.test(buy) || !/\bcaster/i.test(steps)) gaps.push("decline to the engine: casters must be bought and used in a step");
  }
  return gaps;
}

/** A tip or stability warning means the build is not served. */
export function stabilityGaps(project: YardProject, plan: BuildPlan): string[] {
  const text = [...(project.notes ?? []), ...plan.instructions.map((step) => `${step.title} ${step.description}`)].join("\n");
  if (/will tip unless it is held|stability warning|will tip forward/i.test(text)) return ["decline to the engine: the build carries a tip warning"];
  return [];
}

export function structuralGaps(prompt: string, project: YardProject, plan: BuildPlan, mount = ""): string[] {
  const gaps: string[] = [];
  const names = project.panels.map((panel) => panel.name).join("\n");
  if (moveOf(prompt) === "gable" || SHELTER.test(prompt)) {
    gaps.push("decline to the engine: a shelter needs a pitched roof and walls that close above the opening");
  }
  if (/cornhole/i.test(prompt)) gaps.push("decline to the engine: cornhole is not an honest class yet");
  if (/cold frame/i.test(prompt)) gaps.push("decline to the engine: a cold frame is not an honest class yet");
  if (/\bbanquette\b/i.test(prompt)) {
    const seat = project.panels.find((panel) => /\b(?:seat|top)\b/i.test(panel.name));
    const height = seat ? seat.position.y + seat.size.height : 0;
    const framed = project.panels.some((panel) => /\b(?:side|rail|frame|apron|front)\b/i.test(panel.name) && !/\b(?:leg|post)\b/i.test(panel.name));
    if (!seat || height < 16 || height > 22 || !framed) gaps.push("decline to the engine: a banquette needs a seat box or frame with the seat at about 18 inches");
  }
  if (moveOf(prompt) === "stairs") {
    const stringers = project.panels.filter((panel) => /stringer/i.test(panel.name));
    const inclined = stringers.length > 0 && stringers.every((panel) => {
      const long = Math.max(panel.size.width, panel.size.height, panel.size.depth);
      return panel.size.height > 12 && panel.size.height > long * 0.4;
    });
    const treads = project.panels.filter((panel) => /tread/i.test(panel.name));
    const treadRun = treads.length ? Math.min(...treads.map((panel) => panel.size.depth)) : 0;
    if (!inclined || (/deck stair/i.test(prompt) && treadRun < 9)) gaps.push("decline to the engine: stairs need inclined stringers and treads at least 9 inches deep");
  }
  if (moveOf(prompt) === "ladder") {
    const rails = project.panels.filter((panel) => /rail/i.test(panel.name));
    const rungs = project.panels.filter((panel) => /rung/i.test(panel.name));
    const upright = rails.length >= 2 && rails.every((panel) => panel.size.height >= panel.size.width && panel.size.height >= panel.size.depth);
    if (!upright || rungs.length < 2) gaps.push("decline to the engine: a ladder needs two upright rails and rungs");
  }
  if (/\bswings?\b/i.test(prompt)) {
    const seat = project.panels.find((panel) => /\bseat\b/i.test(panel.name));
    const top = seat ? seat.position.y + seat.size.height : 0;
    const buy = plan.bom.map((line) => line.name).join(" ");
    const hung = !!seat && top >= 16 && top <= 20 && /\b(?:chain|rope)\b/i.test(names) && /\bback\b/i.test(names) && /\barm\b/i.test(names);
    const hardware = /\b(?:chain|rope)\b/i.test(buy) && /eye/i.test(buy);
    if (!hung || !hardware) gaps.push("decline to the engine: a swing hangs at about 18 inches on chains, with a back and arms");
  }
  if (/butcher/i.test(prompt)) {
    const slab = project.panels.find((panel) => /\btop\b/i.test(panel.name));
    if (!slab || !/butcher-block/i.test(slab.materialId)) gaps.push("decline to the engine: a butcher block top needs butcher-block stock");
  }
  if (/\btreehouses?\b|\bplay structures?\b|\bplatform decks?\b/i.test(prompt) && project.overall.height > 30) {
    const guard = project.panels.filter((panel) => /\b(?:guard|rail)\b/i.test(panel.name) && panel.position.y > 12).length;
    const climb = project.panels.some((panel) => /\b(?:ladder|stair|rung)\b/i.test(panel.name));
    if (guard < 2 || !climb) gaps.push("decline to the engine: an elevated platform needs guard rails and a ladder or stairs");
  }
  if (/lemonade|counter stand|butcher/i.test(prompt)) {
    const top = project.panels.find((panel) => /\b(?:top|counter)\b/i.test(panel.name));
    const surface = top ? top.position.y + top.size.height : 0;
    const sides = /\bleft\b/i.test(names) && /\bright\b/i.test(names);
    if (!(top && surface >= 34 && surface <= 44 && sides)) {
      gaps.push(/butcher/i.test(prompt) ? "decline to the engine: butcher countertop" : "decline to the engine: a counter needs a 36 to 42 inch top and two sides");
    }
  }
  if (/fishing rod|rod holder/i.test(prompt)) gaps.push("decline to the engine: a rod holder is not an honest class yet");
  if (/\bcasters?\b/i.test(prompt) || project.panels.some((panel) => /caster/i.test(panel.name))) {
    for (const leg of project.panels) {
      if (!/\b(?:leg|post)\b/i.test(leg.name) || /caster/i.test(leg.name)) continue;
      const dims = [leg.size.width, leg.size.height, leg.size.depth].sort((a, b) => a - b);
      if (dims[2] < dims[1] * 3) {
        gaps.push("decline to the engine: casters mount on the base, not on a stub leg");
        break;
      }
    }
  }
  gaps.push(...hardwareServeGaps(prompt, plan, mount));
  gaps.push(...stabilityGaps(project, plan));
  if (moveOf(prompt) === "sorter") {
    const rail = project.panels.find((panel) => /top rail/i.test(panel.name));
    const base = project.panels.some((panel) => /\bbase\b/i.test(panel.name));
    const height = rail ? rail.position.y + rail.size.height / 2 : 0;
    const bags = plan.bom.some((line) => /bag/i.test(line.name));
    if (!rail || height < 23 || height > 31 || !base || !bags) gaps.push("decline to the engine: a laundry sorter needs top rails at 24 to 30 inches, a base, and bags");
  }
  if (/\bbed\b/i.test(prompt) && !/dog bed|flower bed|seed bed|bedside|bunk/i.test(prompt) && project.overall.width > 36 && !project.panels.some((panel) => /center rail/i.test(panel.name))) {
    gaps.push("a bed wider than 36 inches needs a center rail under the slats");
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

/** A door, lid, or drawer has to buy its moving hardware and use it in a step. */
export function movingHardwareGaps(project: YardProject, plan: BuildPlan): string[] {
  const buy = plan.bom.map((line) => line.name).join("\n");
  const steps = plan.instructions.map((step) => `${step.title} ${step.description}`).join("\n");
  const gaps: string[] = [];
  const doors = project.panels.filter((panel) => /\bdoors?\b/i.test(panel.name) && !/\b(?:opening|jamb|header|hole)\b/i.test(panel.name));
  if (doors.length) {
    if (!/\bhinge/i.test(buy) || !/\bhinge/i.test(steps)) gaps.push(`${doors[0].name} needs hinges in the Buy and in a step`);
    if (!/\b(?:pull|catch|knob|latch)\b/i.test(buy) || !/\b(?:pull|catch|knob|latch)\b/i.test(steps)) gaps.push(`${doors[0].name} needs a pull or a catch in the Buy and in a step`);
  }
  const lids = project.panels.filter((panel) => /\blid\b/i.test(panel.name));
  if (lids.length) {
    if (!/\bhinge/i.test(buy) || !/\bhinge/i.test(steps)) gaps.push(`${lids[0].name} needs hinges in the Buy and in a step`);
    if (!/\b(?:stay|lid support)\b/i.test(buy) || !/\bstay\b/i.test(steps)) gaps.push(`${lids[0].name} needs a stay or support in the Buy and in a step`);
  }
  const drawers = project.panels.filter((panel) => /\bdrawer\b/i.test(panel.name));
  if (drawers.length && (!/\b(?:slide|runner)\b/i.test(buy) || !/\b(?:slide|runner)\b/i.test(steps))) {
    gaps.push(`${drawers[0].name} needs slides or a runner in the Buy and in a step`);
  }
  return gaps;
}

const OVERLAP_LIMIT = 0.1;

/** Overlap deeper than a tenth of an inch fails. A peg, rung, or tenon in a hole is a joint. */
export function partCollisionGaps(project: YardProject): string[] {
  const joint = /\b(?:peg|hook|rung|tenon|dowel)\b/i;
  const solid = project.panels.filter((panel) => !joint.test(panel.name) && !/\b(?:caster|glide|mesh)\b/i.test(panel.name));
  const gaps: string[] = [];
  for (let i = 0; i < solid.length; i++) {
    for (let j = i + 1; j < solid.length; j++) {
      const a = solid[i];
      const b = solid[j];
      const ox = Math.min(a.position.x + a.size.width, b.position.x + b.size.width) - Math.max(a.position.x, b.position.x);
      const oy = Math.min(a.position.y + a.size.height, b.position.y + b.size.height) - Math.max(a.position.y, b.position.y);
      const oz = Math.min(a.position.z + a.size.depth, b.position.z + b.size.depth) - Math.max(a.position.z, b.position.z);
      const splice = /run \d+/i.test(a.name) && /run \d+/i.test(b.name) && a.name.replace(/run \d+/i, "") === b.name.replace(/run \d+/i, "");
      if (splice) continue;
      if (ox > OVERLAP_LIMIT && oy > OVERLAP_LIMIT && oz > OVERLAP_LIMIT) {
        gaps.push(`${a.name} passes through ${b.name}`);
        if (gaps.length >= 4) return gaps;
      }
    }
  }
  return gaps;
}

/** Features the person named. A missing one is not an optional extra. */
export function askedFeatureGaps(prompt: string, project: YardProject, plan: BuildPlan): string[] {
  const text = [
    project.shopJoin ?? "",
    ...(project.notes ?? []),
    ...project.panels.map((panel) => panel.name),
    ...plan.bom.map((line) => line.name),
    ...plan.instructions.map((step) => `${step.title} ${step.description}`),
  ].join("\n");
  const gaps: string[] = [];
  if (/\bdovetails?\b/i.test(prompt) && !/dovetail/i.test(text)) gaps.push("the ask names dovetails and the build has none");
  if (/\bdrawers?\b/i.test(prompt) && !/\bdrawer/i.test(text)) gaps.push("the ask names drawers and the build has none");
  if (/play\s*kitchen/i.test(prompt) && !(/\bcooktop\b|\bstove\b/i.test(text) && /\bsink\b/i.test(text) && /\bknob/i.test(text))) gaps.push("a play kitchen needs a cooktop, a sink, and knobs");
  if (/\bwith a lid\b|\blidded\b|\bhinged lid\b/i.test(prompt) && !/\blid\b/i.test(text)) gaps.push("the ask names a lid and the build has none");
  if (/\bon casters\b|\bcasters?\b/i.test(prompt) && !/\bcaster/i.test(text)) gaps.push("the ask names casters and the build has none");
  return gaps;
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
