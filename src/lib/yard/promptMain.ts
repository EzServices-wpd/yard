import { STOP, headPhrase, sentenceCase, typedHeadNoun } from "./headNoun";
import { seedIds } from "../stableId";
import { partsAboveStatedHeight } from "./partsWithinHeight";
import { carriesBind, classAxisBind } from "./classAxisBind";
import { hollowDrawers } from "./hollowDrawers";
import { withFeatureNotes } from "./typedFeatures";
import { withFeatureContract } from "./featureContract";
import { resolvePurpose } from "./purposeForms";
import { canonicalMeasures, rewritesMeasures } from "./measureText";
import { readLengths, releaseReads } from "./lengthReader";
import { hangingDepthRefusal, hangingTalk, rodCountRefusal, supportHangingBays, withRodPairs } from "./hangingClearance";
import { explainEmptyBuild, shelfCountRefusal, tooSmallRefusal } from "./tooSmall";
import { largestBuilding, largestScale, MAX_PARTS, scaledSizes, TooManyParts } from "./partCeiling";
import { suspensionRatioRefusal } from "./formLandmarks";
import { withArticle } from "./article";
import { sizePhrases } from "./sizePhrases";
import { buildUnitItem, unitItemAsk } from "./unitItems";
import { boundPrompt } from "./promptLimits";
import { builderOwnText, READ_MODIFIER } from "./builderName";
import { FORM_NEUTRAL, genericBoxOverAsk } from "./genericBox";
import { genericFormMark } from "./formOwnership";
import { findRecipe } from "./recipes";
import { buildRecipe, exteriorBoards, typedSize } from "./recipeBuild";
import { stabilizeOpenFrame } from "./openFrame";
import { withFoldingLegs } from "./foldingLegs";
import { frontCueNotes } from "./fittedShared";
import { typedAxisNumber, typedSpan, typedDepth } from "./typedAxis";
import { acrossLength, isCircularPrompt } from "./classAxisBind";
import { withFrontCuesBuilt } from "./cueRules";
import { buildBoxFigure, buildPetBed, classAnatomy } from "./classAnatomy";
import { withPairedLeafReveals } from "./pairedLeaves";
import { hooksShowInModel } from "./boughtHardware";
import { bedCourses, CASTER_H, mobilityAsk, takesCasters, withCasters, withMount } from "./typedModifiers";
import { spokenJoin } from "./shopJoin";
import { projectBoxes } from "./contact";
import { buildJobFurniture, wantsJobFurniture, wantsRealStockDefault, mustNotBeCraft, realStockFor, REAL_STOCK_NOTE, wantsRealShelterDefault, REAL_SHELTER_NOTE } from "./jobFurniture";
import { solveModel } from "./solve";
import { createId } from "@/lib/utils";
import { FORGE_CATALOG, getCatalogItem } from "./catalog";
import { boxPhrase, inchFrac, parseInch } from "./inchText";
import { autoSupportSpans, spanWarningNote, supportClearSpans } from "./spanCheck";
import { separateSpanSupports, withLegFrameBraces, withShelfSpanSupports } from "./shelfSpan";
import { fixedProfile, isWholeStock, toPrimitive } from "./geometry";
import { graphToInstances, rotationForDirection, type StructureGraph } from "./structureGraph";
import { buildLatticeTowerGraph } from "./structures/latticeTower";
import { buildClosetFromPrompt } from "./closet";
import { parsePocket, buildPocket, looksLikePocket } from "./pocket";
import { looksLikeFitted, parseBrief, buildFitted } from "./fitted";
import { buildOddShape, isOddShapePrompt } from "./oddShapes";
import { climbIdentityLabel, detectHouseFamily, isAvTower, isBedsideShelf, isHouseMediaCarcase, isPlatformBed, isWallMediaLedge, isPictureLedge , isAdirondackChair, isPorchSwingFrame, isLoungeChair, isRockingChair, isOttoman, isSeatingLoungeClass, namesSitChair, identityTitleStem, wantsShoes, isUseNamedArmoire } from "./family";
import { climbRiseRun, climbStepCount, isAccessRamp, figureWordModifiesHead, detectWeekendFamily, detectWeekendMech, isClimbSingleStep, isClimbStepStool, isLauncherRamp, launcherRampLengthIn, mediaTipTalk, mediaHoldHeldLabel, wantsMediaTipHold, wantsClimbHandrail, weekendUsesLatticeGraph } from "./weekendFamily";
import { classifyAnatomy } from "./anatomy";
import { publishAssumedSize, typedAxisFlags } from "./assumedRecord";
import { plainMakerTalk } from "./plainMakerTalk";
import { normalizeUserPrompt, strangerPlainShopTalk, stripSizeStamp } from "./voiceHonesty";
import { axisOrderNote, enforceHonesty, typedExtents } from "./honesty";
import { cutsToSpans, enforceWeekendHonesty, applyNamedLumberPrimaryHonesty, applyExplicitBoardCarcase, applyExplicitSheetCarcase, applyPartBoundStock, keepsThinCraftSheet, seatThickness, seatSwitchedThickness, structuralPlywoodCarcass, thinCarcassFloorNote, trueThinFloorNote, typedStockKeptNote, wholeBuildThinSheet, withSpeciesTitle, withPlainStockNotes } from "./weekendStockHonesty";
import { applyTypedAsk, buildBoardSlab, isFlatBoardPrompt } from "./typedAsk";
import { peelStockThickness } from "./stockThicknessRead";
import { notesNameRealStock } from "./noteRealStock";
import { pickWindow, buildWindowProject, looksLikeDoorFrame, buildDoorProject } from "./windows";
import { withHome } from "./assembly";
import { detectForm, engineOwnsForm, isLockedForm, landmarkAspect, subjectFromPrompt, withAspect, type FormRecipe } from "./form";
import { buildFormGraph } from "./buildGraph";
import { analyzePieces, finishGraph } from "./connect";
import { pruneTopology } from "./topo";
import { landmarkTitle } from "./formLandmarks";
import { pickPrimitive, looksLikeFallback, fallbackNote, primitiveNotes, primitivePrompt, isToyScaleBed, petSurfaceHeight, tidyNotes } from "./fallbackPrimitive";
import { buildToyBedFrame } from "./toyBed";
import type { BuildScale, CatalogItem, JoinMethod, Panel, StructureKind, YardInstance, YardProject } from "./types";
import { stockScope, stockPhrases } from "./partBoundStock";
import { detectStructure, detectMaterial, parseSize, toProject, defaultSizeFor, isWireStock, hasExplicitSize, stripLumberStock, hasExplicitStock } from "./promptHelpers";
import { bodyStockClauses, CATALOG_LUMBER_BIND, dropNegatedSpeciesSheets, namedLumberFromPrompt, negatedSpeciesWords, promptTypedSheet, speciesBesideSheet } from "./namedLumberSpecies";
import { pricedBoardId } from "./pricedStock";
import { attachFunction } from "./function";
import { wantsSheetBox, buildSheetBox, wantsUnmatchedSheetShell, buildTypedSheetShell, wantsContainerBox } from "./sheetBox";
import { memberView, recastPanelsAsStock, type MemberView } from "./memberStock";
import { restSeatedFrame } from "./frameFloor";
import { isSeatedPipeFrame } from "./pipeRackFrame";
import { detectFlatPrompt, buildFlatProject } from "./flatLayout";
import { detectShapeClass, materializeShape, shapeSummary, RIDE_HANDLE_STOCK } from "./shapeTemplates";
import { buildTemplate, detectTemplate, typedSizeIn, type TemplateBuild, type TemplateClassId } from "./formTemplates";
import { blockKit, buildBlocks, defaultBlockStock, detectBlockSubject, pieceBounds, stripStockSizes } from "./blocks";
import { composeProducts } from "./compose";
import { applySpokenFace } from "./face";
import { hasProductDrawing, isBareProductPrompt, isSpecProduct, modeledProduct } from "./productModel";
import { heldCollection, heldObjectFor, heldPhrase, namedBuildClass, stripPetUse, type HeldObject } from "./heldObjects";
import { buildHeldStand, buildTieredPlantStand, plantStandTiers } from "./heldStand";
import { buildClimb, climbKind } from "./climb";
import { fitSheetPartsOntoBoughtBoards } from "./boughtStockFit";
import { buildRealObject, isCarryTote, realObjectKind } from "./realObjects";
import { buildRoundFrame, isRoundFrame } from "./roundFrame";
import { dollhouseTyped, isDollhouse, PLY_THICKNESS } from "./dollhouse";
import { buildOutdoorFrame, outdoorFrameKind } from "./outdoorFrames";
import { positiveSentence } from "./positiveWording";
import { purposeOf, titleWithPurpose } from "./purpose";
import { isTrellis, poleFrameKind, wantsFullSizeFrame } from "./poleFrames";

const REAL_POLE_NOTE = "No material typed, so this builds from 2×2 lumber at full size, the way it stands in a garden. Type dowels or popsicle sticks to build a model.";
const wantsFullSizePoleFrame = (prompt: string) => Boolean(poleFrameKind(prompt) || isTrellis(prompt)) && wantsFullSizeFrame(prompt);
import { buildAccessRamp, buildPetEnclosure, buildScratchingPost, isPetEnclosure, isScratchingPost } from "./petGear";
import { localStockQuery } from "./stockQuery";
import { placeCutOrder } from "./cutOrder";
import { rememberCatalogItem } from "./foundStock";
import { isOutdoorPrompt, outdoorBuild, withOutdoorNotes } from "./outdoor";
import { notesWithFinishedDepth } from "./modelSize";
import { buildSpec } from "./spec";

export function emptyProject(): YardProject {
  return {
    id: createId("proj"),
    name: "Untitled",
    prompt: "",
    kind: "tower",
    overall: { width: 36, height: 36, depth: 36 },
    instances: [],
    panels: [],
    primaryMaterialId: "wire-frame",
    notes: [],
    assumptions: {
      load: "medium",
      units: "inches",
      installMode: "freestanding",
      wallType: "wood_stud",
    },
  };
}

function withWireNote(project: YardProject, item: CatalogItem): YardProject {
  if (!isWireStock(item)) return project;
  const tip =
    "Wire frame — no stock was named. Open Stock and pick popsicle, PVC, straw, lumber… to build this form from it.";
  return {
    ...project,
    notes: [tip, ...project.notes.filter((n) => !n.startsWith("Wire frame"))],
  };
}


function honestHouse(project: YardProject, prompt: string, honorUnit = false, materialOverride?: string, primitive = false): YardProject {
  return finishHouse(project, prompt, honorUnit, materialOverride, primitive);
}

/** The stock the user just asked for: a catalog pick, else the last "from …" clause. */
function requestedStock(prompt: string, materialOverride?: string): CatalogItem | null {
  const picked = materialOverride ? getCatalogItem(materialOverride) : undefined;
  if (picked && !isWireStock(picked)) return picked;
  const named = detectMaterial(prompt);
  if (isWireStock(named)) return null;
  // A species that only names one part ("oak plywood doors", "1 inch thick oak top") is not the carcase stock.
  if (named.id === CATALOG_LUMBER_BIND && !namedLumberFromPrompt(prompt) && stockPhrases(prompt).some((p) => p.species)) return null;
  // "from plywood" already wins inside detectMaterial. A leading sheet word is the same ask.
  if (bodyStockClauses(prompt).length) return named;
  if (named.formFactor === "sheet" || named.category === "cardboard" || named.category === "sheet_goods") return named;
  // A named member (dowel, pipe, stick, tube, roll, block) is the stock even without "from".
  // A house noun must not put that ask back on sheet goods. Species boards stay on the species path.
  if (named.formFactor === "dowel" || named.formFactor === "pipe" || named.formFactor === "tube" || named.formFactor === "stick" || named.formFactor === "block" || named.formFactor === "roll") return named;
  // A named board section is the member stock even without "from". The species default is not a section.
  if (named.category === "lumber" && named.formFactor === "board" && named.id !== CATALOG_LUMBER_BIND) return named;
  return null;
}

/**
 * A dollhouse's sheet: a switched or typed 1/2" or 3/4" plywood, else 1/2" plywood (what dollhouse kits use). Thinner
 * plywood takes no screws, so it builds in 1/2" and says so; a craft or board ask keeps its own build.
 */
function dollhouseStock(prompt: string, materialOverride?: string): CatalogItem | null {
  const typed = hasExplicitStock(prompt) ? detectMaterial(prompt) : null;
  if (typed && !/^plywood-/.test(typed.id)) return null;
  const ok = (id?: string) => (id && /^plywood-(?:1-2|3-4)-/.test(id) ? getCatalogItem(id) ?? null : null);
  return ok(materialOverride) ?? ok(typed?.id) ?? getCatalogItem("plywood-1-2-4x8") ?? null;
}

/**
 * The stock a fitted form was chosen in, before a material switch. A "from …" clause is the switch's
 * own words, so it is set aside and the noun's stock decides: a named species is its 1×4, a named
 * sheet or board is that stock, and a bare prompt is the stock the default build actually uses
 * (a bench's 2×4, not a ¾" plywood guess). A sheet under ½" (and anything that is not a carcase
 * stock) is not a span rating — the existing thin-sheet path still owns that switch.
 */
function formSpanStock(prompt: string, overrideId: string): { id: string; thick: number } | null {
  const item = getCatalogItem(overrideId);
  if (!item) return null;
  const oThick = item.dims.thickness ?? item.dims.diameter ?? item.dims.height ?? 0;
  if (!carcaseKind(item) || oThick < 0.4) return null;
  const clauses = bodyStockClauses(prompt);
  let bare = prompt;
  for (let i = clauses.length - 1; i >= 0; i--) {
    const c = clauses[i];
    bare = `${bare.slice(0, c.start)} ${bare.slice(c.end)}`;
  }
  bare = bare.replace(/\s+/g, " ").trim();
  if (namedLumberFromPrompt(bare) && !promptTypedSheet(bare)) return { id: CATALOG_LUMBER_BIND, thick: 0.75 };
  const named = requestedStock(bare);
  if (named && carcaseKind(named)) {
    const thick = named.dims.thickness ?? named.dims.height ?? 0.75;
    if (thick < 0.4) return null;
    return { id: named.id, thick };
  }
  const carried = carriedFormFor(prompt);
  if (carried) return carried;
  return { id: "plywood-3-4-4x8", thick: 0.75 };
}

/** Words the build is keyed by, the same normalization generateSeeded applies before a span rating. */
function intakeKey(prompt: string): string {
  const phrased = sizePhrases(boundPrompt(canonicalMeasures(prompt)).prompt).prompt;
  return normalizeUserPrompt(resolvePurpose(phrased)?.prompt ?? phrased);
}

/**
 * While a real switch is generating, the carcase the bare prompt builds in. Set only for that
 * generation. Null stock means the default is not a carcase (the ¾" fallback stays).
 */
let inStockSwitch = false;
let carriedForm: { key: string; stock: { id: string; thick: number } | null } | null = null;

function carriedFormFor(prompt: string): { id: string; thick: number } | null {
  if (!carriedForm?.stock) return null;
  if (prompt !== carriedForm.key && intakeKey(prompt) !== carriedForm.key) return null;
  return carriedForm.stock;
}

function defaultFormStock(project: YardProject): { id: string; thick: number } | null {
  const item = getCatalogItem(project.primaryMaterialId);
  if (!item || !carcaseKind(item)) return null;
  const thick = item.dims.thickness ?? item.dims.diameter ?? item.dims.height ?? 0;
  if (thick < 0.4) return null;
  return { id: item.id, thick };
}

function carcaseKind(item: CatalogItem | null): "board" | "sheet" | null {
  if (!item) return null;
  if (item.formFactor === "sheet" || item.category === "sheet_goods" || item.category === "cardboard") return "sheet";
  if (item.category === "lumber" && item.formFactor === "board") return "board";
  return null;
}

/**
 * Typed framing stock drives the members of a panel build that has its own recipe stock (a step stool's
 * plywood treads and 2×2 posts, a gate's 1×6 boards): board parts take the typed board at its real
 * thickness, and the parts that keep their stock get one note saying which and why.
 */
function withTypedBoardStock(project: YardProject, prompt: string, materialOverride?: string): YardProject {
  const stock = requestedStock(prompt, materialOverride);
  if (!stock || carcaseKind(stock) !== "board" || !project.panels.length || project.primaryMaterialId === stock.id) return project;
  return applyExplicitBoardCarcase(project, stock);
}

/**
 * House carcase, then the stock the user actually switched to.
 * A species clause still binds solid 1×4. A later plywood / 2×4 / 1×4 / 4×10 clause replaces it.
 * A stick, pipe, or brick keeps the same carcase and tiles every face in that stock.
 */
function finishHouse(
  project: YardProject,
  prompt: string,
  honorUnit: boolean,
  materialOverride?: string,
  primitive = false,
): YardProject {
  const stock = requestedStock(prompt, materialOverride);
  const kind = carcaseKind(stock);
  const allowSpecies = !stock || stock.id === CATALOG_LUMBER_BIND;
  let next = allowSpecies ? applyNamedLumberPrimaryHonesty(project, prompt) : project;
  next = enforceHonesty(next, {
    rebuild: (spec) => {
      const built = buildFitted(spec, prompt, primitive, materialOverride);
      return allowSpecies ? applyNamedLumberPrimaryHonesty(built, prompt) : built;
    },
    honorUnit,
  });
  // Sticks tile whatever faces exist, so a slat or a shaker stile has to be a
  // panel before the recast. Sheet and board carcases are faced after the
  // interference solve, once doors have been pulled onto the front.
  const recastCraft = Boolean(stock && !kind && next.panels.length);
  // A whole-build sheet under 1/2" is not carcass stock (sheetWallT keeps those walls at 3/4").
  // A stock-picker switch still owns the thin-sheet path. A 1/4" back stays a part phrase.
  // A small organizer, caddy, tray or sorter under 24" keeps the thin sheet.
  const thinAsk = materialOverride ? null : wholeBuildThinSheet(prompt);
  const floorThin = !!thinAsk && structuralPlywoodCarcass(next) && !keepsThinCraftSheet(next, prompt);
  const thinSheet = (stock?.dims.thickness ?? 1) < 0.5;
  if (recastCraft && stock) next = applySpokenFace(next, prompt);
  if (recastCraft && stock) {
    next = recastPanelsAsStock(next, stock);
  } else if (kind === "board" && stock && next.primaryMaterialId !== stock.id) {
    next = applyExplicitBoardCarcase(next, stock);
  } else if (kind === "sheet" && stock && stock.id !== materialOverride && stockScope(prompt, stock.id) === "parts") {
    // The part pass cuts this sheet onto the named part. The carcase stays the default (a chip pick is the carcase, never this).
  } else if (kind === "sheet" && stock && !(floorThin && thinSheet) && (stock.id !== next.primaryMaterialId || stock.id !== "plywood-3-4-4x8")) {
    const already =
      stock.id === next.primaryMaterialId &&
      stock.id === "plywood-3-4-4x8" &&
      next.panels.every((p) => !/^plywood-3-4-4x10|^plywood-1-2/.test(p.materialId ?? ""));
    if (!already) next = applyExplicitSheetCarcase(next, stock);
  }
  if (floorThin && thinAsk) {
    const note = thinCarcassFloorNote(thinAsk.said);
    if (!(next.notes ?? []).includes(note)) next = { ...next, notes: [...(next.notes ?? []), note] };
  }
  // The sheet keeps the species in the title. Buy then prices a verified species
  // sheet, or says the generic sheet is not the species that was asked for.
  if (kind === "sheet" && speciesBesideSheet(prompt)) next = withSpeciesTitle(next, prompt);
  return next;
}

/**
 * The stock a build uses: the chip's pick, else the named stock, else popsicle sticks.
 * No build ships stockless — a cut list and a Buy list always exist. ("wire" typed stays wire.)
 */
function buildStock(prompt: string, materialOverride?: string): CatalogItem {
  const picked = materialOverride ? getCatalogItem(materialOverride) : undefined;
  if (picked) return picked;
  const named = detectMaterial(prompt);
  if (isWireStock(named) && !/\bwire\b/i.test(prompt)) {
    // No stock typed: a build a child rides, a cat climbs, or that holds books or soil defaults to real
    // lumber (2x4 for a rocker, 3/4" plywood for the rest); craft pieces default to popsicle sticks.
    // Human climb / step stool is weight-bearing — never silent popsicle densify.
    if (detectWeekendMech(prompt) === "climb" && (isClimbStepStool(prompt) || wantsClimbHandrail(prompt))) {
      return getCatalogItem("plywood-3-4-4x8") || named;
    }
    // A parts-block subject with its own natural stock (a pull wagon is plywood) uses it.
    const blockStock = defaultBlockStock(prompt);
    if (blockStock && getCatalogItem(blockStock)) return getCatalogItem(blockStock)!;
    const use = detectShapeClass(prompt)?.profile.use;
    const fn = use === "rocker" ? "lumber-2x4-8" : use || detectTemplate(prompt) === "platform-tower" ? "plywood-3-4-4x8" : null;
    if (fn && getCatalogItem(fn)) return getCatalogItem(fn)!;
    // An outdoor birdhouse is real 1×6 board at real size.
    if (wantsRealShelterDefault(prompt) && getCatalogItem("lumber-1x6-8")) return getCatalogItem("lumber-1x6-8")!;
    // Furniture and human-use pieces (seats, tables, beds, benches) are real lumber at real size.
    if (wantsRealStockDefault(prompt) && getCatalogItem("lumber-2x4-8")) return getCatalogItem("lumber-2x4-8")!;
    // Garden pole frames and trellises are full-size 2×2 builds unless a model is asked for.
    if (wantsFullSizePoleFrame(prompt) && getCatalogItem("lumber-2x2-8")) return getCatalogItem("lumber-2x2-8")!;
    return getCatalogItem("popsicle-standard") || named;
  }
  return named;
}

/** Default size for an animal with a use, when none is typed: a bookend is book height, a planter a patio pot. */
const USE_DEFAULT_SIZE: Record<string, { length?: number; height?: number }> = {
  bookend: { height: 9 },
  planter: { length: 24 },
  shelf: { length: 30 },
  rocker: { height: 24 },
  hooks: { length: 36 },
};

/**
 * Every build says which axes it assumed, from the built box (assumedRecord.ts).
 * Fitted builds read typed axes from typedExtents. Anything else: a typed axis is kept,
 * and the axes the person did not type are still said — a length no longer hides the
 * depth and height the builder filled in. A prompt with digits but no axis that landed
 * (a lumber size, "3 foot", a window call size) stays as it was. Bench edits are typed facts.
 */
function withAssumedAxes(project: YardProject, args: Parameters<typeof generateRaw>): YardProject {
  const [prompt = "", , formOverride, opts] = args;
  if (formOverride || opts?.sizeOverride || opts?.fittedOverride || opts?.pocketOverride || opts?.honorUnit) return project;
  let typed = { width: false, height: false, depth: false };
  if (project.fitted) {
    typed = typedExtents(prompt)?.labeled ?? typed;
  } else {
    const flags = typedAxisFlags(prompt, project);
    const any = flags.width || flags.height || flags.depth;
    // A builder that already wrote an Assumed axis note owns that record (a free-standing
    // frame's depth). Adding another here would rewrite the pinned step text. A build that
    // wrote none — a tote with only a length — gets the record for every untyped axis.
    const recorded = (project.notes ?? []).some((n) => /^Assumed\s+\d/i.test(n));
    const counts = /\b\d+\s*-?\s*(?:legs?|doors?|drawers?|shel(?:f|ves)|cubb(?:y|ies)|hooks?|pegs?|steps?|treads?|tiers?|rows?|bottles?|slots?|bins?|arms?|rungs?|lids?|brackets?)\b/g;
    const sized = /\d/.test(stripLumberStock(prompt.toLowerCase()).replace(counts, " ")) ||
      /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s*-?\s*(?:ft|foot|feet|inch|inches)\b/i.test(prompt);
    if ((!any || recorded) && sized) return project;
    typed = flags;
    return publishAssumedSize(project, prompt, typed, sized);
  }
  return publishAssumedSize(project, prompt, typed);
}

/** A front feature typed both ways resolved by one rule (later cue wins): the note says which won. */
function withFrontCueNotes(project: YardProject, prompt: string): YardProject {
  if (!project.fitted) return project;
  const extra = [...frontCueNotes(prompt), ...(project.fitted.cueNotes ?? [])].filter((n) => !(project.notes ?? []).includes(n));
  return extra.length ? { ...project, notes: [...extra, ...(project.notes ?? [])] } : project;
}

/** A bare "8x6x7" says which order it was read in, right under the size line. */
function withAxisOrderNote(project: YardProject, args: Parameters<typeof generateRaw>): YardProject {
  const [prompt = "", , formOverride, opts] = args;
  if (formOverride || opts?.sizeOverride || opts?.fittedOverride || opts?.pocketOverride) return project;
  const note = axisOrderNote(prompt, project.overall);
  if (!note) return project;
  const notes = project.notes ?? [];
  return { ...project, notes: [...notes.slice(0, 1), note, ...notes.slice(1)] };
}

/**
 * Notes about the engine's own workings (topology pruning, stock tiling "resolution", the queried wire,
 * weld counts) stay inside; the person reads what to build and how.
 */
const ENGINE_NOTE =
  /^Topology(?:-lite)? ·|^Resolution ·|^Form: .*(?:queried wire|stock is mapped)|^Proportions from the form query|· stock mapped onto the form, not a hull\.$|^Parametric form\.|^Crossings split into end-to-end joints|^Braces stay on the form|^Frame first\. Braces stay on the form|^\d+ nodes · \d+ members before stock cuts$|^Connected structure · \d+ joints/i;

/**
 * A stock switch on a framed lumber build swaps the skin, never the form: every 3/4" board (slat, picket,
 * siding board) comes from the switched stock (strips ripped from a sheet, or the switched board); the frame stays.
 */
function typedStockId(prompt: string): string | undefined {
  return hasExplicitStock(prompt) ? detectMaterial(prompt).id : undefined;
}

/** Stock switch: a stock the build can't use is refused in plain words, never ignored silently. */
function refuseUnusedStock(project: YardProject, ask?: string, force = false, pick?: string): YardProject {
  const item = ask && getCatalogItem(ask);
  if (!item || (!force && (/^lumber-/.test(item.id) || (project.panels ?? []).some((p) => p.materialId === ask)))) return project;
  const kept = getCatalogItem(project.primaryMaterialId ?? "")?.name ?? "its stock";
  const note = `${item.name} can't build this ${project.name.toLowerCase().replace(/\s+\d.*$/, "")}, so it stays ${kept} at the same size. Pick ${pick ?? (force ? "a sheet stock" : "a lumber stock")} to switch it.`;
  return { ...project, notes: [...(project.notes ?? []), note] };
}

function withSwitchedSkin(project: YardProject, materialOverride?: string): YardProject {
  const to = materialOverride && getCatalogItem(materialOverride);
  if (!to || !/^(?:plywood|lumber-1x)/.test(to.id)) return project;
  const skin = (p: Panel) => /^lumber-1x/.test(p.materialId ?? "") && Math.abs(Math.min(p.size.width, p.size.height, p.size.depth) - 0.75) < 0.01;
  if (!project.panels.some(skin)) return project;
  return { ...project, panels: project.panels.map((p) => (skin(p) ? { ...p, materialId: to.id } : p)) };
}

/** Board faces a 3/4" strip is cut from, narrowest first. */
const BOARDS: [number, string][] = [[1.5, "lumber-1x2-8"], [2.5, "lumber-1x3-8"], [3.5, "lumber-1x4-8"], [5.5, "lumber-1x6-8"]];

/**
 * With no stock typed, a member is cut from the board its face fits: a 3/4" strip (rail, apron, slat, rung,
 * box-post side) is a 1× board, and only wide parts (seat, top, deck, wall) stay sheet. A carcase standing
 * on its own sides keeps its sheet parts; a build on lumber legs or an open frame takes boards.
 */
function withLumberMembers(project: YardProject): YardProject {
  const panels = project.panels ?? [];
  const onLegs = panels.some((p) => /^lumber-/.test(p.materialId ?? "") && /\b(?:leg|post)s?\b/i.test(p.name));
  if (!panels.length || ((project.kind === "closet" || project.kind === "opening") && !onLegs)) return project;
  let changed = false;
  const next = panels.map((p) => {
    if (!/^plywood-3-4/.test(p.materialId ?? "") || p.type === "door" || p.type === "drawer") return p;
    const [t, face, len] = [p.size.width, p.size.height, p.size.depth].sort((a, b) => a - b);
    if (Math.abs(t - 0.75) > 0.01 || len < 3 * face) return p;
    const board = BOARDS.find(([w]) => face <= w + 0.01);
    if (!board) return p;
    changed = true;
    return { ...p, materialId: pricedBoardId(board[1]) };
  });
  return changed ? { ...project, panels: next } : project;
}

const TWO_BY: Record<string, string> = { "lumber-1x4-8": "lumber-2x4-8", "lumber-1x6-8": "lumber-2x6-8" };

/**
 * A frame that carries a heavy load (a bed, a workbench, a coop) is 2× lumber: its 1×4 / 1×6 rails and aprons
 * become 2×4 / 2×6 of the same face, thickened toward the middle so the outside faces stay where they were.
 */
function withHeavyFrame(project: YardProject): YardProject {
  if (project.assumptions?.load !== "heavy" || !project.panels?.length) return project;
  const o = project.overall;
  let changed = false;
  const panels = project.panels.map((p) => {
    const to = TWO_BY[p.materialId ?? ""];
    if (!to || !/\b(?:rails?|aprons?|stretchers?)\b/i.test(p.name)) return p;
    const axes = (["width", "height", "depth"] as const).filter((a) => Math.abs(p.size[a] - 0.75) < 0.01);
    if (axes.length !== 1) return p;
    const a = axes[0];
    const k = a === "width" ? "x" : a === "height" ? "y" : "z";
    const inward = p.position[k] + 0.375 < o[a] / 2 ? 0 : -0.75;
    changed = true;
    return { ...p, materialId: to, size: { ...p.size, [a]: 1.5 }, position: { ...p.position, [k]: p.position[k] + inward } };
  });
  return changed ? { ...project, panels } : project;
}

const OUTDOOR_SEAT_CLASS = /\b(?:adirondack|picnic\s+table|park\s+bench|lawn\s+chair|deck\s+chair|chaise)\b/;
const SEAT_OR_TABLE = /\b(?:chairs?|benche?s?|tables?|swings?|loungers?|sofas?|settees?|adirondack|chaise)\b/;
const OUTDOOR_STOCK: [RegExp, string][] = [
  [/\b(?:arms?|armrests?)\b/i, "lumber-1x6-8"],
  [/\b(?:seat|back|slats?|deck|top)\b/i, "lumber-1x4-8"],
  [/\b(?:legs?|rails?|posts?|aprons?|stretchers?|supports?|stringers?)\b/i, "lumber-2x6-8"],
];

/**
 * Outdoor furniture with no stock typed is built the way it is outdoors: 1× slats for the seat, back and top,
 * 1×6 arms, 2×6 legs and rails, joined with exterior screws. The form stays the same; only the stock changes.
 */
function withOutdoorFurnitureStock(project: YardProject, prompt: string): YardProject {
  const lower = prompt.toLowerCase();
  if (!SEAT_OR_TABLE.test(lower) || !(OUTDOOR_SEAT_CLASS.test(lower) || isOutdoorPrompt(lower))) return project;
  // An outdoor frame build (picnic table, deck) already chose exterior stock per member: never re-pick it by name
  // (a "Top cleat" is not a top slat, and a table has no arms).
  if ((project.notes ?? []).some((n) => /\bpressure-treated\b/i.test(n))) return project;
  const pick = (label: string) => {
    const id = OUTDOOR_STOCK.find(([re]) => re.test(label))?.[1];
    return id ? pricedBoardId(id) : undefined;
  };
  let changed = false;
  const instances = (project.instances ?? []).map((i) => {
    if (i.catalogId !== "lumber-2x4-8") return i;
    const to = pick(i.role ?? "");
    if (!to) return i;
    changed = true;
    return { ...i, catalogId: to };
  });
  const panels = (project.panels ?? []).map((p) => {
    if (p.materialId !== "lumber-2x4-8") return p;
    const to = pick(p.name);
    if (!to) return p;
    changed = true;
    return { ...p, materialId: to };
  });
  if (!changed) return project;
  const note = "Built for outdoors: 1× slats on the seat, back and top, 1×6 arms, 2×6 legs and rails, all joined with exterior screws.";
  return { ...project, instances, panels, primaryMaterialId: "lumber-2x6-8", notes: [...(project.notes ?? []), note] };
}

/** A span part the stock's own reach adds. Dropping one is a different build; adding one is the noted reach. */
const SPAN_ADDED = /^(?:Center support|Center divider|Front rail|Back rail)\b/;

function partThick(p: Panel): number {
  return Math.min(p.size.width, p.size.height, p.size.depth);
}

/**
 * A recut is the part's own thickness, the new stock, whole layers of that stock, or a face that
 * stayed on 3/4" or 1/4" (a back, or a laminate the switch left at one ply). A made-up thickness is not.
 */
function realRecut(now: number, was: number, stock: number): boolean {
  if (Math.abs(now - was) < 0.05) return true;
  if (Math.abs(now - 0.75) < 0.05 || Math.abs(now - 0.25) < 0.05) return true;
  if (stock > 0 && Math.abs(now - stock) < 0.05) return true;
  if (stock > 0) for (let k = 2; k <= 4; k++) if (Math.abs(now - k * stock) < 0.05) return true;
  return false;
}

/** Drawer sides thin inward: the box's outside width stays, and the back and bottom still meet both sides. */
function keepDrawerOuterFaces(was: Panel[], now: Panel[]): Panel[] {
  const next = now.map((p) => ({ ...p, position: { ...p.position }, size: { ...p.size } }));
  const ids = [...new Set(was.filter((p) => p.drawerId && p.drawerPart === "side").map((p) => p.drawerId!))];
  for (const id of ids) {
    const oldSides = was.filter((p) => p.drawerId === id && p.drawerPart === "side");
    const newSides = next.filter((p) => p.drawerId === id && p.drawerPart === "side");
    if (!oldSides.length || oldSides.length !== newSides.length) continue;
    const oldRight = oldSides.reduce((a, b) => (a.position.x > b.position.x ? a : b));
    const newRight = newSides.reduce((a, b) => (a.position.x > b.position.x ? a : b));
    const oldOuter = oldRight.position.x + oldRight.size.width;
    const delta = oldOuter - (newRight.position.x + newRight.size.width);
    if (Math.abs(delta) < 0.02) continue;
    const oldInner = newRight.position.x;
    newRight.position = { ...newRight.position, x: newRight.position.x + delta };
    for (const p of next) {
      if (p.drawerId !== id || p === newRight) continue;
      if (Math.abs(p.position.x + p.size.width - oldInner) < 0.08) p.size = { ...p.size, width: p.size.width + delta };
    }
  }
  return next;
}

/**
 * A sheet carcase can be recut in board or sheet stock at least 1/2" and at most 1 1/2".
 * Thinner sheet, stock over 1 1/2", cardboard, and a lumber frame stay on the build that already owns them.
 */
function sheetCarcaseCanKeep(bare: YardProject, item: CatalogItem): boolean {
  if (!bare.panels.length) return false;
  const primary = getCatalogItem(bare.primaryMaterialId ?? "");
  if (!primary || primary.category === "cardboard" || item.category === "cardboard") return false;
  if (primary.formFactor !== "sheet" && primary.category !== "sheet_goods") return false;
  const kind = carcaseKind(item);
  if (kind !== "board" && kind !== "sheet") return false;
  const thick = item.dims.thickness ?? item.dims.height ?? 0;
  return thick >= 0.5 && thick <= 1.5;
}

/**
 * The regeneration kept every member and only recut thickness, or it only stood the span parts
 * (a center support, a front rail) the thinner stock needs. A dropped member, a new shelf, or a
 * thickness that is not the stock is a second choice of form.
 */
function switchKeptMembers(bare: YardProject, legacy: YardProject, item: CatalogItem): boolean {
  if ((bare.instances?.length ?? 0) !== (legacy.instances?.length ?? 0)) return false;
  const stock = item.dims.thickness ?? item.dims.height ?? item.dims.diameter ?? 0;
  const pool = bare.panels.map((p) => ({ p, used: false }));
  const names = new Set(bare.panels.map((p) => p.name));
  const extra: string[] = [];
  for (const p of legacy.panels) {
    const i = pool.findIndex((q) => !q.used && q.p.name === p.name);
    if (i < 0) {
      extra.push(p.name);
      continue;
    }
    if (!realRecut(partThick(p), partThick(pool[i].p), stock)) return false;
    pool[i].used = true;
  }
  if (pool.some((q) => !q.used)) return false;
  // A second copy of a shelf the form already had is the span split, not a new program.
  return extra.every((n) => SPAN_ADDED.test(n) || names.has(n));
}

/** The same members, recut in the picked stock. The form is the one already built. */
function restockMembers(bare: YardProject, item: CatalogItem): YardProject {
  const recut = carcaseKind(item) === "board" ? applyExplicitBoardCarcase(bare, item) : stampStockThickness(applyExplicitSheetCarcase(bare, item), true);
  // A span sentence the default wrote names the default's stock. The rules below write it again for the stock now cut.
  const told = (recut.notes ?? []).filter((n) => !/^Center (?:divider under the shelves|support under the)\b/.test(n));
  let next = { ...recut, notes: told, panels: keepDrawerOuterFaces(bare.panels, recut.panels) };
  const held = defaultFormStock(bare);
  // Housed shelves (a carcase) and shelves on a leg frame both take the span rule in the recut stock.
  next = withShelfSpanSupports(next, bare.prompt ?? "", held ?? undefined, false);
  next = withShelfSpanSupports(next, bare.prompt ?? "", held ?? undefined, true);
  // A top or seat over the recut stock's reach gets the supports a fresh build stands under it (once: supports the
  // default already stood are kept, not stood again).
  if (!next.panels.some((p) => /^Center support\b/.test(p.name))) next = separateSpanSupports(supportClearSpans(autoSupportSpans(next, bare.prompt ?? ""), bare.prompt ?? ""));
  const open = spanWarningNote(next);
  const has = (next.notes ?? []).some((n) => /long span|long reach|no middle support|wants that thickness held/i.test(n));
  const spanned = open && !has ? { ...next, notes: [...(next.notes ?? []), open] } : next;
  // The recut changed the parts after the note was written. The note names the stock now cut.
  return notesNameRealStock(spanned);
}

function withCarriedForm(prompt: string, bare: YardProject, run: () => YardProject): YardProject {
  carriedForm = { key: intakeKey(prompt), stock: defaultFormStock(bare) };
  inStockSwitch = true;
  try {
    return run();
  } finally {
    inStockSwitch = false;
    carriedForm = null;
  }
}

/** Built → solved. A sized weekend build then lands on the three numbers, same as a closet. */
let idDepth = 0;
/**
 * I25: part ids come from a stream seeded by the outermost call's own input, so the same prompt gives identical
 * parts and steps on every run (nested calls share the outer stream). A generated project id (proj-…) stays fresh
 * per call so the workspace still sees each build as new; a form's own fixed id is kept.
 */
/**
 * The title never names a species the prompt rules out ("no birch plywood cabinet" is a plywood cabinet, not a Birch one).
 * Applied once, on the finished build, so every class that echoes typed words is covered.
 */
function withoutNegatedSpeciesInTitle(p: YardProject, prompt: string): YardProject {
  const words = negatedSpeciesWords(prompt);
  if (!words.length || !p.name) return p;
  const kept = namedLumberFromPrompt(prompt)?.display.toLowerCase();
  let name = p.name;
  for (const w of words) {
    if (w === kept) continue;
    name = name.replace(new RegExp(`\\b${w.replace(/\s+/g, "\\s+")}\\b\\s*`, "i"), "");
  }
  name = name.replace(/\s+/g, " ").trim().replace(/^./, (c) => c.toUpperCase());
  if (!name || name === p.name) return p;
  const swap = (n: string) => n.split(p.name).join(name);
  return { ...p, name, notes: p.notes?.map(swap), fitted: p.fitted ? { ...p.fitted, name } : p.fitted };
}

export function generateFromPrompt(...args: Parameters<typeof generateRaw>): YardProject {
  const built = generateFromPromptBuilt(...args);
  return idDepth === 0 ? withoutNegatedSpeciesInTitle(built, args[0] ?? "") : built;
}

function generateFromPromptBuilt(...args: Parameters<typeof generateRaw>): YardProject {
  // Selecting the stock the build already uses is not a switch: the same words, the same parts.
  // A real switch keeps that build. Regenerating is kept only when it recuts the same members
  // (or stands the span parts the thinner stock needs). A regeneration that chooses other members
  // is discarded, and the built project is recut in the picked stock.
  if (idDepth === 0 && args[1] && !inStockSwitch) {
    const prompt = args[0] ?? "";
    const bare = args[2] == null && args[3] == null
      ? generateFromPrompt(prompt)
      : generateFromPrompt(prompt, undefined, args[2], args[3]);
    if (bare.primaryMaterialId === args[1]) return bare;
    const item = getCatalogItem(args[1]);
    const legacy = () => withCarriedForm(prompt, bare, () => generateFromPrompt(...args));
    if (item && sheetCarcaseCanKeep(bare, item)) {
      const rebuilt = legacy();
      if (switchKeptMembers(bare, rebuilt, item)) return rebuilt;
      // Recutting the built members only holds at the same thickness: a thicker or thinner board or sheet moves
      // every joint, so that switch stays the build the switch path makes (seated and joined for its stock).
      const formT = getCatalogItem(bare.primaryMaterialId ?? "")?.dims.thickness ?? 0.75;
      const pickT = item.dims.thickness ?? item.dims.height ?? 0;
      return Math.abs(pickT - formT) < 0.05 ? restockMembers(bare, item) : rebuilt;
    }
    return legacy();
  }
  if (idDepth === 0) seedIds(args);
  const typedAtIntake = args[0] ?? "";
  idDepth++;
  try {
    // A fixed-ratio bridge typed with a length and a height that disagree is refused, naming both sizes that build.
    const ratio = idDepth === 1 && !args[2] && !args[3]?.sizeOverride ? suspensionRatioRefusal(typedAtIntake) : null;
    if (ratio) return explainEmptyBuild({ ...emptyProject(), name: ratio.name, prompt: typedAtIntake, kind: "bridge", primaryMaterialId: (args[1] && getCatalogItem(args[1])?.id) || detectMaterial(typedAtIntake).id, refused: ratio.why, cardNote: ratio.why });
    // Every drawer leaves the engine as a hollow five-part box (the finished model, once, at the outermost call).
    // 5a: the typed head noun picks the class. A build named for a word before it is built again without that word.
    // The choice is read on the raw build. A size with no axis, and a lift out of craft stock, then run on the class that was kept.
    const firstRaw = generateSeeded(...args);
    const modifiers = idDepth === 1 ? modifierNamedWords(typedAtIntake, firstRaw) : [];
    // A use word on an armoire ("pantry armoire") is not a droppable modifier: the bare "armoire" retry is a clothes armoire.
    const retryPrompt = modifiers.length && !isUseNamedArmoire(typedAtIntake.toLowerCase()) ? withoutHeadPhraseWords(typedAtIntake, modifiers) : null;
    const retry = retryPrompt ? generateSeeded(retryPrompt, ...(args.slice(1) as [])) : null;
    const nounSwap = !!(retry && retryPrompt && headNounClass(retry, typedAtIntake));
    const first = nounSwap && retry ? { ...retry, prompt: firstRaw.prompt } : firstRaw;
    const intakeText = nounSwap && retryPrompt ? retryPrompt : typedAtIntake;
    // 5b: a size typed with no axis binds the class's own axes (lead axis alone, the plan for a pair).
    const axisBind = idDepth === 1 ? classAxisBind(intakeText, first) : null;
    const rebound = axisBind?.prompts.map((q) => ({ q, p: generateSeeded(q, ...(args.slice(1) as [])) })).find((x) => carriesBind(x.p, axisBind));
    const seeded0 = rebound ? { ...rebound.p, prompt: first.prompt } : first;
    // Craft sticks are a default only for a model. A build that came out in craft stock with none typed, for
    // something load-bearing, outdoors or sized for a person, is built again in real stock (boards outdoors,
    // ¾" plywood indoors). A sheet that would also change the build's kind is built in 1×4 boards instead.
    // The lift rebuilds the prompt that carries the bind, so a typed size survives the stock change.
    const craftBuilt = (p: YardProject) => /^(?:popsicle|craft|toothpick|bamboo-skewer|straw|balsa|cardboard|chipboard)/.test(p.primaryMaterialId ?? "");
    const liftPrompt = rebound?.q ?? intakeText;
    // A sheet rebuild that comes back as a closed shell of a different kind changed the form, not the stock
    // (a stick bicycle routed into a plywood shell). Boards keep that kind. A shell of the same kind stays
    // the sheet the stock rule asked for (an armoire keeps its typed width).
    const closedShell = (p: YardProject) => (p.notes ?? []).some((n) => /closed shell of the typed envelope/i.test(n));
    const liftStock = () => {
      const prefer = realStockFor(intakeText);
      const inStock = (stock: string) => {
        const built = generateSeeded(liftPrompt, stock, ...(args.slice(2) as []));
        if (axisBind && !carriesBind(built, axisBind)) return null;
        return liftPrompt === intakeText ? built : { ...built, prompt: first.prompt };
      };
      const sheet = inStock(prefer);
      if (sheet && prefer !== "lumber-1x4-8" && closedShell(sheet) && !closedShell(seeded0) && sheet.kind !== seeded0.kind) {
        const boards = inStock("lumber-1x4-8");
        if (boards && !closedShell(boards) && boards.kind === seeded0.kind) return boards;
      }
      return sheet;
    };
    // releaseReads text (an arch, a comma, a hyphenated inch) keeps the build release's readers made, stock
    // included. Rebuilding it in another stock re-reads the span (a 2-foot garden arch became a 64" portal).
    // split-X: a lift is kept only where it comes out a real build of the asked form. A lift that lands on a generic
    // stand-in (a closed shell of the typed envelope, the stick-lattice model builder (a note or the lattice kind), an unmatched body, the fallback box over another ask) keeps the
    // build release made, with its own honest note, so craft sticks are never swapped for a pricier wrong object.
    // A dedicated scale-model builder (a wheels-block vehicle, a towers-block castle or fort) keeps its model form in any
    // stock: re-stocking it gives a toy at model scale in boards (a 12" fort with $200 of screws), never the real build.
    const MODEL_BUILDER_KINDS = new Set<string>(["vehicle", "castle"]);
    const liftWanted = idDepth === 1 && !args[1] && craftBuilt(seeded0) && mustNotBeCraft(intakeText) && !releaseReads(intakeText);
    const lifted = liftWanted ? liftStock() : null;
    const standInLift = !!lifted && (!!genericFormMark(lifted) || !!lifted.standIn || !!lifted.unmatched || closedShell(lifted) || seeded0.kind === "lattice" || MODEL_BUILDER_KINDS.has(seeded0.kind) || (lifted.notes ?? []).some((n) => /built from short sticks braced together/i.test(n)) || genericBoxOverAsk(intakeText, lifted));
    const seededBuilt = (() => {
      if (!lifted || standInLift) return seeded0;
      const marked = {
        ...lifted,
        craftLifted: { kind: seeded0.kind, panels: seeded0.panels.length, instances: seeded0.instances.length, overall: seeded0.overall },
      };
      const stated = withinStatedHeight(marked);
      if (!axisBind || carriesBind(stated, axisBind)) return stated;
      return carriesBind(marked, axisBind) ? marked : seeded0;
    })();
    // Only a class of the head noun's own replaces the build; a head noun with no class keeps it (5c, unknown nouns).
    const seeded = nounSwap ? retitledEcho(seededBuilt, typedAtIntake, modifiers, firstRaw.prompt) : seededBuilt;
    const raw0 = idDepth === 1 ? withFeatureNotes(withFeatureContract(hollowDrawers(seeded), args[0] ?? ""), args[0]) : seeded;
    // I38: a typed size too small to hold its parts is refused, naming the smallest size that builds (tooSmall.ts).
    const rebuild = (q: string) => generateFromPrompt(q, ...(args.slice(1) as []));
    // Row 438: a typed rod count over the finished bays is built as double hang, trimmed to the count.
    const raw = (idDepth === 1 ? withRodPairs(raw0, args[0] ?? "", (q) => withFeatureNotes(withFeatureContract(hollowDrawers(rebuild(q)), args[0] ?? ""), args[0])) : null) ?? raw0;
    const small = idDepth === 1 ? tooSmallRefusal(raw, args[0] ?? "", rebuild) : null;
    const shelves = !small && idDepth === 1 ? shelfCountRefusal(raw, args[0] ?? "", rebuild) : null;
    // A clothes rod in a box a hanger cannot use is refused, naming the depth that hangs; so is a typed rod count that does not fit (row 433).
    const hung = idDepth === 1 ? hangingDepthRefusal(small ?? shelves ?? raw, args[0] ?? "") ?? rodCountRefusal(small ?? shelves ?? raw, args[0] ?? "") : null;
    const built0 = hung ?? small ?? shelves ?? raw;
    // I35: the engine reads "24 1/2" as 24.5; the prompt bar keeps showing the words typed (fractions, never decimals).
    const typed = args[0] ?? "";
    const built1 = idDepth === 1 && !built0.typedPrompt && rewritesMeasures(typed) ? { ...built0, typedPrompt: typed } : built0;
    // One spec object per prompt (spec.ts), built once here at intake; a bench edit types every axis.
    const o = args[3];
    const override = !!(o?.sizeOverride || o?.fittedOverride || o?.pocketOverride || o?.honorUnit);
    const built = idDepth === 1 ? { ...built1, spec: buildSpec(built1, typed, { override }) } : built1;
    const out = idDepth === 1 && /^proj-/.test(built.id) ? { ...built, id: `proj-${Math.random().toString(36).slice(2, 9)}` } : built;
    // Seating drops the shelf panels, so a "no shelves" note would be false. The case is listed, not rewritten.
    const seated = !isSeatedPipeFrame(out)
      ? out
      : (() => {
          const notes = (out.notes ?? []).filter((n) => !(/^You asked for\b/i.test(n) && /\bshel/i.test(n)));
          return notes.length === (out.notes ?? []).length ? out : { ...out, notes };
        })();
    // Notes that named the builder's default stock now name the stock the parts are cut from.
    return idDepth === 1 ? explainEmptyBuild(notesNameRealStock(seated)) : seated;
  } catch (e) {
    if (idDepth !== 1 || !(e instanceof TooManyParts)) throw e;
    return explainEmptyBuild(partsRefusal(args, e));
  } finally {
    idDepth--;
  }
}

/**
 * Over the part ceiling (partCeiling.ts): nothing is built, and the note names the largest size that builds: the typed
 * size words scaled down, or, for a bench edit or follow-on ("make it taller") that sent a size, that W x D x H.
 */
function partsRefusal(args: Parameters<typeof generateRaw>, err?: TooManyParts): YardProject {
  const [prompt = "", mat, form, o] = args;
  let stock: string | undefined;
  const builds = (q: string, opts = o) => {
    try {
      const p = generateFromPrompt(q, mat, form, opts);
      if (p.refused) return false;
      stock ??= p.primaryMaterialId;
      return true;
    } catch (x) {
      if (x instanceof TooManyParts) return false;
      throw x;
    }
  };
  const ov = o?.sizeOverride;
  const down = (b: { width: number; height: number; depth: number }, k: number) => {
    const f = (n: number) => Math.max(1 / 16, Math.floor(n * k * 16 + 1e-6) / 16);
    return { width: f(b.width), height: f(b.height), depth: f(b.depth) };
  };
  const said = (b: { width: number; height: number; depth: number }) => [`${inchFrac(b.width)}" wide`, `${inchFrac(b.depth)}" deep`, `${inchFrac(b.height)}" tall`];
  let typed: string[] | undefined;
  let fit: string[] | null;
  if (ov) {
    typed = said(ov);
    const k = largestScale((k) => builds(prompt, { ...o, sizeOverride: down(ov, k) }));
    fit = k == null ? null : said(down(ov, k));
  } else {
    typed = scaledSizes(prompt, 1)?.words;
    // No size typed: the default build is over the ceiling, so name the tallest typed height that builds.
    const asked = typed ? prompt : `${prompt} ${inchFrac(err?.height && err.height > 1 ? Math.ceil(err.height) : 1200)}" tall`;
    fit = largestBuilding(asked, (q) => builds(q));
  }
  const item = getCatalogItem(stock ?? mat ?? "") ?? detectMaterial(prompt);
  const name = (subjectFromPrompt(/\bcastle\b/i.test(prompt) && !releaseReads(prompt) ? canonicalMeasures(prompt) : prompt) || "this build").replace(/\b\w/g, (c) => c.toUpperCase());
  const sized = typed ? ` at ${typed.join(", ")}` : "";
  const why = `Yard builds up to ${MAX_PARTS.toLocaleString("en-US")} parts in one plan, and ${withArticle(name)} in ${item.name.replace(/\s*\(.*?\)/g, "").toLowerCase().replace(/s?$/, "s")}${sized} needs more, so nothing is built. ${fit ? `It builds up to ${fit.join(", ")}: type ${fit.join(", ")} or smaller.` : "Type a smaller size to build it."}`;
  return { ...emptyProject(), name, prompt, kind: "custom", primaryMaterialId: item.id, notes: [why], refused: why, cardNote: why };
}

function generateSeeded(...args: Parameters<typeof generateRaw>): YardProject {
  // Every pass after the build reads the same words the build read ("2x4x8 bench" → "2x4 bench").
  const said = args[0] ?? "";
  // C2: size phrases are parsed and stripped before any noun match, then said back as typed axes.
  // C1: a purpose ("something to hang my keys") resolves to the form built for it before any noun match.
  // I35: every typed size is read one way first ("24 1/2", "24½", "2' 1/2\"", "2 ft 6 in" → decimal inches).
  const phrased = sizePhrases(boundPrompt(canonicalMeasures(said)).prompt).prompt;
  args[0] = normalizeUserPrompt(resolvePurpose(phrased)?.prompt ?? phrased);
  const prompt = args[0];
  // F47: a unit item is built at its real size; the furniture passes below (lumber members, 1/16" snapping) never touch it.
  // The bench may carry the last build's stock forward; only a different stock (a switch) skips this.
  const unitAsk = unitItemAsk(prompt);
  if (unitAsk && (!args[1] || args[1] === unitAsk.unit.catalogId || !hasExplicitStock(prompt)) && !args[2] && !args[3]?.sizeOverride && !args[3]?.fittedOverride) {
    const unitItem = buildUnitItem(prompt);
    if (unitItem) return said !== prompt ? { ...unitItem, typedPrompt: said } : unitItem;
  }
  // C13: a typed mobility word ("rolling", "on casters") is a modifier, not part of the noun: build the noun, then
  // put it on casters. A build that cannot take casters (a toy, a landmark, something hung) is built as typed.
  // The rolling ask rides every rebuild: the bar's build options (scale, cut mode), a stock switch and a size step
  // (C19 keeps what does not follow from size, so the casters stay). A size override is the overall size on the
  // casters, so the base is built 3" shorter. Only a given form or a fitted/pocket hole skips this.
  const reshaped = !!(args[3]?.fittedOverride || args[3]?.pocketOverride);
  const roll = !args[2] && !reshaped && !findRecipe(prompt) ? mobilityAsk(prompt) : null;
  if (roll) {
    const size = args[3]?.sizeOverride;
    const opts = args[3] && size ? { ...args[3], sizeOverride: { ...size, height: Math.max(1, size.height - CASTER_H) } } : args[3];
    const base = generateSeeded(roll.base, args[1], undefined, opts);
    if (takesCasters(base)) return withCasters(base, prompt);
  }
  let typedBuild = withMount(hooksShowInModel(withFoldingLegs(generateTyped(...args), prompt)), prompt);
  // A stock switch never changes the form: a sheet-cutout figure switched to a stock that would rebuild it
  // as a stick figure keeps the cutout from its typed sheet, and says so.
  if (args[1] && typedBuild.kind === "figure" && !(typedBuild.panels ?? []).length && hasExplicitStock(prompt)) {
    const asTyped = generateTyped(prompt);
    if (asTyped.kind === "figure" && (asTyped.panels ?? []).length) typedBuild = hooksShowInModel(withFoldingLegs(refuseUnusedStock(asTyped, args[1], true), prompt));
  }
  const members0 = args[1] || hasExplicitStock(prompt) ? typedBuild : primaryFromParts(withOutdoorFurnitureStock(withHeavyFrame(withLumberMembers(typedBuild)), prompt));
  // Outdoors, flat parts are exterior boards, never plywood (unless plywood was typed).
  const members = outdoorBuild(members0, prompt) && !promptTypedSheet(prompt) && !args[1] && (members0.panels ?? []).some((p) => /^plywood/.test(p.materialId)) ? (() => { const panels = (members0.panels ?? []).map((p) => ({ ...p })); exteriorBoards(panels); return { ...members0, panels }; })() : members0;
  // Fit sheet parts onto the board stock already in the build before any per-part sheet purchase.
  const fittedBoards = fitSheetPartsOntoBoughtBoards(members);
  // Before the assumed-size notes, so an untyped depth that was deepened is the depth those notes name.
  const recipe = findRecipe(prompt);
  const stood0 = stabilizeOpenFrame(fittedBoards, prompt, args[3]?.sizeOverride, recipe ? typedSize(prompt, recipe) : undefined);
  const stoodHeld = args[1] && stood0.fitted ? formSpanStock(prompt, args[1]) : null;
  const stood = withShelfSpanSupports(withLegFrameBraces(stood0), prompt, stoodHeld ?? undefined, true);
  const asked = trueThinFloorNote(applyTypedAsk(applyPartBoundStock(stood), prompt));
  const done = withAxisOrderNote(
    withPlainStockNotes(withFrontCueNotes(typedStockKeptNote(withAssumedAxes(asked, args), prompt), prompt), prompt),
    args,
  );
  // The prompt box keeps the person's own words; every build's notes are tidied the same way.
  // Engine-internal notes (topology pruning) stay inside; a member count is the pieces on the bench.
  const pieces = done.instances?.length ?? 0;
  // A named landmark keeps the name people know it by ("Big Ben", not its family "Clock tower").
  const landmark = done.historic ? landmarkTitle(prompt) : null;
  const tidy = {
    ...done,
    ...(landmark ? { name: landmark } : {}),
    notes: tidyNotes(done.notes ?? [])
      .filter((n) => !ENGINE_NOTE.test(n))
      .map((n) => n.replace(/^(\d+ glue joints?) hold \d+ pieces?$/, (_m, j: string) => `${j} hold ${pieces} piece${pieces === 1 ? "" : "s"}`))
      .map(positiveSentence)
      // Notes are said in plain shop words, the same as the steps ("the carcase" → "the main box",
      // "from the model's joints" → "where the parts meet").
      .map(strangerPlainShopTalk)
      .map(plainMakerTalk)
      .filter(Boolean),
  };
  const built = done.typedPrompt ? { ...tidy, typedPrompt: said } : tidy;
  // Title rule: the species reaches the title when a lumber size was typed ("cedar 1x6", any builder) or
  // the noun matched no recipe (the title is only the typed words). A named recipe on species alone
  // ("pine step stool") keeps its builder's own title; notes, cut list and Buy still carry the species.
  const sized = built.primaryMaterialId !== CATALOG_LUMBER_BIND && getCatalogItem(built.primaryMaterialId)?.category === "lumber";
  // A switched stock replaces the typed species: the species leaves the title.
  // A species typed against a sheet form ("cedar plywood") stays in the title. Buy says whether that sheet is the species.
  const speciesSheet = speciesBesideSheet(prompt) && (built.panels ?? []).some((p) => /^plywood-/.test(p.materialId ?? ""));
  return withOutdoorPosts(withPurposeTitle(!args[1] && (sized || built.unmatched || speciesSheet) ? withSpeciesTitle(built, prompt) : built, prompt), prompt);
}

/**
 * Outdoors, an upright post or leg over about 48" carries wind and weight on a 4x4, never a single 1x or
 * 2x board. Members are drawn on their centrelines, so the thicker post still meets every joint.
 */
function withOutdoorPosts(project: YardProject, prompt: string): YardProject {
  if (!isOutdoorPrompt(prompt) || !project.instances?.length) return project;
  let changed = 0;
  const instances = project.instances.map((i) => {
    if (!/^(?:leg|post|upright)/i.test(i.role ?? "") || !i.from || !i.to) return i;
    const item = getCatalogItem(i.catalogId);
    if (item?.category !== "lumber" || Math.max(item.dims.width ?? 0, item.dims.height ?? 0, item.dims.thickness ?? 0) >= 3.5 && Math.min(item.dims.width ?? 9, item.dims.height ?? item.dims.thickness ?? 9) >= 3.5) return i;
    const rise = Math.abs(i.to.y - i.from.y), len = Math.hypot(i.to.x - i.from.x, rise, i.to.z - i.from.z);
    if (len < 48 || rise < 0.8 * len) return i;
    changed++;
    return { ...i, catalogId: "lumber-4x4-8", section: undefined };
  });
  if (!changed) return project;
  return { ...project, instances, notes: [...(project.notes ?? []), `Posts over 48" are 4x4: ${changed} upright${changed === 1 ? "" : "s"} carry the frame outdoors.`] };
}

/** The stored item names the build ("Broom closet", "Record console"): title and headline note keep its word. */
function withPurposeTitle(project: YardProject, prompt: string): YardProject {
  const purpose = purposeOf(prompt);
  if (!purpose || project.unmatched) return project;
  const name = titleWithPurpose(project.name, purpose);
  if (name === project.name) return project;
  const stem = (s: string) => s.replace(/\s*\d[\s\S]*$/, "").trim();
  const [first, ...rest] = project.notes ?? [];
  const bare = (s: string) => s.replace(/^[A-Z][a-z]+\s+(?=[A-Z])/, "");
  const from = [stem(project.name), bare(stem(project.name))].find((f) => f && first?.startsWith(f));
  const to = from === stem(project.name) ? stem(name) : bare(stem(name));
  const notes = first && from ? [`${to}${first.slice(from.length)}`, ...rest] : project.notes;
  return { ...project, name, notes };
}

function generateTyped(...args: Parameters<typeof generateRaw>): YardProject {
  const core = generateCore(...args);
  const prompt = args[0] ?? "";
  const noun = prompt
    .replace(/\d+(?:\.\d+)?\s*(?:"|in(?:ch(?:es)?)?)?\s*(?:wide|tall|high|deep)/gi, " ")
    // A bare size ("coaster 4 inch") is not the head noun.
    .replace(/\s\d+(?:\.\d+)?\s*(?:"|inch(?:es)?|in\b|ft\b|foot|feet|')\s*$/i, " ")
    .replace(/\s+/g, " ")
    .trim();
  const stockTyped = Boolean(args[1]) || !isWireStock(detectMaterial(prompt)) || /\bwire\b|\b(from|out of|made of|made from|with)\b|sticks?\b|ply|cardboard|lumber|2x\d|1x\d|pallet|bamboo|pvc|acrylic|metal|pipe/i.test(prompt);
  const toyBed = isToyScaleBed(noun);
  // Toy-scale beds: dedicated stick bed frame (legs + rails + deck) — never the house
  // platform-bed panel recipe recast into a sprawling craft lattice.
  if (toyBed) {
    const woodLift = /\b(?:plywood|lumber|2x\d|1x\d|pallet)\b/i.test(prompt) || (args[1] && /plywood|lumber|2x|1x/.test(String(args[1])));
    if (!woodLift) {
      const craftId =
        args[1] && getCatalogItem(args[1]) && !isWireStock(getCatalogItem(args[1])!)
          ? args[1]
          : !isWireStock(detectMaterial(prompt))
            ? detectMaterial(prompt).id
            : "popsicle-standard";
      const item = getCatalogItem(craftId) ?? getCatalogItem("popsicle-standard")!;
      const prim = pickPrimitive(noun);
      const sized = parseSize(prompt.toLowerCase());
      // The scale word sets the target size: a doll bed fits an 18" doll, a Barbie bed an 11 1/2" one
      // (1.1× the figure long, 0.6× wide). Dollhouse / mini / fairy beds stay one-stick models.
      const lowerP = prompt.toLowerCase();
      const figure = /\bbarbie\b/.test(lowerP) ? 11.5 : /\b(?:doll|toy)\b/.test(lowerP) && !/dollhouse|\bmini|fairy/.test(lowerP) ? 18 : 0;
      const size = {
        width: /wide/i.test(prompt) ? sized.width : figure ? Math.round(figure * 1.1) : (prim?.size[0] ?? 4.5),
        height: /(?:tall|high)/i.test(prompt) ? sized.height : figure ? Math.round(figure * 0.5) / 2 : (prim?.size[1] ?? 2.5),
        depth: /deep/i.test(prompt) ? sized.depth : figure ? Math.round(figure * 0.6) : (prim?.size[2] ?? 3.5),
      };
      const subject = subjectFromPrompt(noun).replace(/^\w/, (c) => c.toUpperCase());
      const framed = buildToyBedFrame(prompt, item, size, subjectFromPrompt(noun));
      const o = framed.overall;
      const built = figure
        ? {
            ...framed,
            name: `${subject} ${boxPhrase(o.width, o.depth, o.height)}`,
            notes: [`${subject} for ${figure === 18 ? "an 18\" doll" : "an 11 1/2\" fashion doll"}: ${inchFrac(o.width)}" long and ${inchFrac(o.depth)}" wide so the doll lies flat, rails lapped from whole sticks.`, ...framed.notes],
          }
        : framed;
      return hooksShowInModel(craftDisplay(built, prompt));
    }
  }
  // Toy-scale beds always consider the bed primitive — craft stock typed must not leave a figure or full mattress.
  // A figure word that only modifies the head noun ("craft stick bird feeder") still gets the head's
  // primitive, in the stock that was typed.
  // Only when the build found no recipe for the head ("dog bed from a pallet" keeps its pallet bed).
  const modifier = figureWordModifiesHead(noun) && (Boolean(core.unmatched) || core.kind === "figure");
  // A pet's feeding surface built at people scale (a 42" counter, a 40" table) is rebuilt at the pet's scale.
  const o = core.overall;
  const petScale = petSurfaceHeight(noun) != null && (o.height > 20 || Math.max(o.width, o.depth) > 36);
  // A body with no class is the weakest build: a head noun with a primitive builds that primitive in the typed stock.
  const unmatchedBody = Boolean(core.unmatched);
  // A flat board is a slab before the unmatched stick body (serving board, a typed board with no recipe).
  if (isFlatBoardPrompt(prompt) && looksLikeFallback(core, noun)) return buildBoardSlab(prompt);
  const p = stockTyped && !toyBed && !modifier && !petScale && !unmatchedBody ? null : pickPrimitive(noun);
  if (!p || (!petScale && !looksLikeFallback(core, noun))) return core;
  let remapped = primitivePrompt(p, prompt);
  if (stockTyped && (modifier || petScale || unmatchedBody)) {
    const subject = new Set(subjectFromPrompt(noun).toLowerCase().split(/\s+/));
    remapped = `${noun.split(/\s+/).filter((w) => !subject.has(w.toLowerCase())).join(" ")} ${remapped}`.trim();
  }
  // Keep craft stock for toy beds (popsicle when none typed); never silently lift them to plywood.
  if (toyBed && !args[1] && !/\b(?:plywood|lumber|2x\d|1x\d|pallet)\b/i.test(prompt)) {
    const craft =
      prompt.match(/\b(?:jumbo\s+)?(?:popsicle|craft)\s*sticks?\b|\bbamboo\s+skewers?\b|\btoothpicks?\b|\bbalsa\b/i)?.[0] ??
      "popsicle sticks";
    remapped = `${craft} ${remapped}`;
  }
  const built = generateCore(remapped, args[1], args[2], { ...(args[3] ?? {}), primitiveStandIn: true });
  const subject = subjectFromPrompt(noun).replace(/\b\w/g, (c) => c.toUpperCase());
  // The title names the model's size, like every other build's.
  const size = built.overall;
  const title = `${subject} ${boxPhrase(size.width, size.depth, size.height)}`;
  // The bench builds from the primitive; the prompt box keeps the person's own words.
  // The primitive's size was Yard's pick, so a "You typed" line only stays when a size was typed.
  const saidSize = /\d+(?:\.\d+)?\s*(?:"|in(?:ch(?:es)?)?|ft|foot|feet|')?\s*(?:wide|tall|high|deep|long)|\d+(?:\.\d+)?\s*(?:"|inch|in\b|ft\b|foot|feet|')/i.test(prompt);
  const ownNotes = (built.notes ?? []).filter((n) => saidSize || !/^You typed\b/.test(n));
  return { ...built, name: title, typedPrompt: prompt, standIn: true, notes: [fallbackNote(noun.toLowerCase(), p.label), ...primitiveNotes(ownNotes, p, subject, noun)] };
}

export const UNVERIFIED = "Unverified: Yard learned this build but it has not passed review yet. Check every part before you cut.";

const CRAFT_STICK_OWNED = new Set(["bird-feeder", "jewelry-box"]);

function generateCore(...args: Parameters<typeof generateRaw>): YardProject {
  // A named object with a saved recipe builds from its defining parts (spec 001), never a template; the
  // recipe build is already sized, so only the outdoor package is added to it.
  // A carry head (tote, caddy, trug, toolbox) is that open box. A learned recipe for an earlier word does not win.
  if (isCarryTote(args[0] ?? "")) return engineCore(...args);
  const found = !args[2] && !args[3]?.fittedOverride && !args[3]?.pocketOverride ? findRecipe(normalizeUserPrompt(args[0])) : null;
  // A craft-stick model ("craft stick bird feeder") is the engine's stick build, never the full-size wood recipe.
  const recipe = found && /\b(?:craft|popsicle|lolly)\s*sticks?\b/i.test(args[0]) && CRAFT_STICK_OWNED.has(found.key) ? null : found;
  // A learned recipe never replaces a built-in shape: when the engine itself builds the noun (a fitted
  // medicine cabinet, a locked family), the engine's build wins and the recipe is ignored.
  const engine = recipe?.learned ? engineCore(...args) : null;
  if (engine && builtInShape(args[0], engine, recipe!.key.replace(/-/g, " "))) return engine;
  if (recipe) {
    const p = bedCourses(withOutdoorNotes(buildRecipe(recipe, normalizeUserPrompt(args[0]), args[1], args[3]?.sizeOverride).project, args[0]), args[0]);
    // A held recipe never builds silently: it says plainly that review is still pending.
    return recipe.held ? { ...p, notes: [UNVERIFIED, ...p.notes] } : p;
  }
  return engineCore(...args);
}

/** A learned recipe the engine shadows: the engine builds its noun itself, so the recipe never builds. */
export function shadowsBuiltIn(recipe: { key: string; learned?: boolean }, prompt = recipe.key.replace(/-/g, " ")): boolean {
  return !!recipe.learned && builtInShape(prompt, engineCore(normalizeUserPrompt(prompt)), recipe.key.replace(/-/g, " "));
}

/** The engine owns this noun outright: its own build is named for it (a fitted medicine cabinet), never a
 * stand-in or a nearby family ("Table" for a router table, "Planter box" for a window box). */
export function builtInShape(prompt: string, p: YardProject, noun: string): boolean {
  return !p.standIn && !p.unmatched && (!!p.fitted || isLockedForm(p.kind)) && engineOwnsForm(prompt, p) && p.name.toLowerCase().replace(/-/g, " ").startsWith(noun);
}

function engineCore(...args: Parameters<typeof generateRaw>): YardProject {
  const built = (a: Parameters<typeof generateRaw>) => {
    const solved = solveModel(generateRaw(...a));
    return solved.panels.length ? applySpokenFace(solved, a[0], "body") : solved;
  };
  const override = args[3]?.sizeOverride;
  let project: YardProject;
  try {
    project = built(args);
  } catch (e) {
    // A whole-stick module ignores a bare typed size ('toothpick pyramid 12"'), and its default can be over the part
    // ceiling when the typed size is not: build at the typed size, as the fit below would have.
    const box = e instanceof TooManyParts && !override ? e.box : undefined;
    const want = box && typedEnvelope(args[0], box);
    if (!box || !want || !misses(box, want)) throw e;
    project = built([args[0], args[1], args[2], { ...(args[3] ?? {}), sizeOverride: typedTarget(want, box) }]);
  }
  // A size the builder missed: rebuild at the typed envelope (module counts follow), then fit.
  const rebuild = (box: Box3) => fitWeekendSize(built([args[0], args[1], args[2], { ...(args[3] ?? {}), sizeOverride: box }]), args[0], box, undefined, undefined, true);
  const natural = () => {
    const bare = stripEnvelopeWords(args[0]);
    if (!bare || bare === args[0]) return null;
    // The no-size build only lends its proportions: over the part ceiling it lends none, and the typed build stands.
    try { return built([bare, args[1], args[2], args[3]]); } catch (e) { if (e instanceof TooManyParts) return null; throw e; }
  };
  const sized = addFigureBookend(fitWeekendSize(project, args[0], override, override ? undefined : rebuild, natural), args[0]);
  const tabled0 = honorTableTriple(sized, args[0]);
  // A furniture piece built in 2×4 because no stock was typed says so.
  const defaulted =
    !args[1] && isWireStock(detectMaterial(args[0])) && !/\bwire\b/i.test(args[0]) && wantsRealStockDefault(args[0]) &&
    tabled0.primaryMaterialId === "lumber-2x4-8" && !(tabled0.notes ?? []).includes(REAL_STOCK_NOTE);
  const poleDefaulted =
    !args[1] && isWireStock(detectMaterial(args[0])) && !/\bwire\b/i.test(args[0]) && wantsFullSizePoleFrame(args[0]) &&
    tabled0.primaryMaterialId === "lumber-2x2-8" && !(tabled0.notes ?? []).includes(REAL_POLE_NOTE);
  const shelterDefaulted =
    !args[1] && isWireStock(detectMaterial(args[0])) && !/\bwire\b/i.test(args[0]) && wantsRealShelterDefault(args[0]) &&
    tabled0.primaryMaterialId === "lumber-1x6-8" && !(tabled0.notes ?? []).includes(REAL_SHELTER_NOTE);
  const stockNote = defaulted ? REAL_STOCK_NOTE : poleDefaulted ? REAL_POLE_NOTE : shelterDefaulted ? REAL_SHELTER_NOTE : null;
  const tabled = withFrontCuesBuilt(stockNote ? { ...tabled0, notes: [...(tabled0.notes ?? []), stockNote] } : tabled0, args[0]);
  const finished = tabled.panels.length && !tabled.pocket ? { ...tabled, notes: notesWithFinishedDepth(tabled.notes ?? [], tabled.panels, tabled.overall.depth) } : tabled;
  const joined = spokenJoin(args[0]);
  const stamped = joined ? { ...finished, shopJoin: joined } : finished;
  // A door style frames each front only after its slab size, reveal and position are final, so a style
  // switch changes the face construction and nothing else.
  const framedFronts = (p: YardProject) => (p.panels.length ? applySpokenFace(p, args[0], "fronts") : p);
  // A material switch on a fitted form keeps that form's bays and supports. Span is rated on the stock
  // the form was chosen in; the switch only recuts thickness. A fresh prompt, including one that names
  // its stock, is unchanged.
  const held = args[1] && stamped.fitted ? formSpanStock(args[0] ?? "", args[1]) : null;
  const spanned = (p: YardProject) => hangingTalk(supportHangingBays(separateSpanSupports(supportClearSpans(autoSupportSpans(withShelfSpanSupports(p, args[0], held ?? undefined), args[0]), args[0]))), args[0]);
  // On a switch, span the form's thickness first (the bays the form chose), then recut that
  // thickness into the new stock. A fresh build still stamps first, so a typed 1/2" sheet
  // takes the supports its own thickness needs.
  const body = pipeHouse(craftDisplay(stamped, args[0]), args[0]);
  const spannedBody = spanned(stampStockThickness(body, !!args[1]));
  // A switch that leaves a span over this stock's limit keeps the same warning a fresh build shows.
  const openSpan = args[1] ? spanWarningNote(spannedBody) : null;
  const hasSpanNote = (spannedBody.notes ?? []).some((n) => /long span|long reach|no middle support|wants that thickness held/i.test(n));
  const ordered = openSpan && !hasSpanNote ? { ...spannedBody, notes: [...(spannedBody.notes ?? []), openSpan] } : spannedBody;
  return settleOnFloor(hooksShowInModel(framedFronts(withPairedLeafReveals(withOutdoorNotes(ordered)))));
}

/** The header names the stock the frame is cut from: a sheet primary on a mostly-lumber build (a ply seat or
 * deck on a 2x frame) gives way to the frame lumber, 2x4 when the frame uses it. A 1x build keeps its sheet. */
function primaryFromParts(p: YardProject): YardProject {
  // A recipe build already names the stock it is mostly made of (by volume), not the stock with most parts.
  if (getCatalogItem(p.primaryMaterialId)?.category === "lumber" || p.id.startsWith("recipe-")) return p;
  const n = new Map<string, number>();
  for (const x of p.panels) if (x.materialId) n.set(x.materialId, (n.get(x.materialId) ?? 0) + 1);
  const lumber = [...n].filter(([id]) => /^lumber-[24]x\d/.test(id)).sort((x, y) => y[1] - x[1]);
  const sheet = (n.get(p.primaryMaterialId) ?? 0);
  const frame = lumber.reduce((t, [, c]) => t + c, 0);
  const oneBy = [...n].filter(([id]) => /^lumber-1x/.test(id)).reduce((t, [, c]) => t + c, 0);
  // A 2x frame means 2x4 or heavier present and the 2x parts outnumber the 1x rails: a ply top on 2x2 legs
  // (folding, round coffee table) or a ply seat on mostly 1x rails (bar stool) stays a plywood build.
  if (!lumber.some(([id]) => /^lumber-(?:2x(?:[4-9]|1\d)|4x)/.test(id)) || frame <= sheet || frame <= oneBy || p.primaryMaterialId !== "plywood-3-4-4x8") return p;
  return { ...p, primaryMaterialId: n.has("lumber-2x4-8") ? "lumber-2x4-8" : lumber[0][0] };
}

/**
 * A freestanding build rests on its lowest part. A body or model drawn above the floor with nothing
 * reaching down (a model plane on its wings, a coaster) is lowered until that part sits on the floor.
 */
function settleOnFloor(project: YardProject): YardProject {
  // A seated pipe frame, wall-hung or not, rests on the outside of its lowest pipe.
  if (isSeatedPipeFrame(project)) return restSeatedFrame(project);
  if (project.assumptions?.installMode && project.assumptions.installMode !== "freestanding") return project;
  if (project.windowPkg || project.pocket) return project;
  const boxes = projectBoxes(project);
  if (!boxes.length) return project;
  const low = Math.min(...boxes.map((b) => b.c.y - (b.h[0] * Math.abs(b.ax[0].y) + b.h[1] * Math.abs(b.ax[1].y) + b.h[2] * Math.abs(b.ax[2].y))));
  if (!(low > 0.1)) return project;
  const down = <T extends { y: number }>(v: T): T => ({ ...v, y: v.y - low });
  return {
    ...project,
    instances: project.instances.map((i) => ({ ...i, position: down(i.position), ...(i.from ? { from: down(i.from) } : {}), ...(i.to ? { to: down(i.to) } : {}) })),
    panels: project.panels.map((p) => ({ ...p, position: down(p.position) })),
  };
}

/**
 * Sheet faces take the picked stock thickness. A 1/2" sheet is not still cut at 3/4". Backer keeps its own stock.
 * The far face still thins in place (the drawing stays 1/4" under a typed width, row 298). On a switch, a part
 * that met a face that moved is seated back against it, so the joint survives.
 */
function stampStockThickness(project: YardProject, reseat = false): YardProject {
  const item = getCatalogItem(project.primaryMaterialId);
  const thick = item?.dims.thickness;
  if (!thick || Math.abs(thick - 0.75) < 0.02 || !project.panels.length) return project;
  let changed = false;
  const panels = project.panels.map((panel) => {
    if (panel.materialId !== project.primaryMaterialId) return panel;
    const size = panel.size;
    const thin = (["width", "height", "depth"] as const).reduce((a, b) => (size[a] <= size[b] ? a : b));
    if (Math.abs(size[thin] - 0.75) > 0.05 || Math.abs(size[thin] - thick) < 0.02) return panel;
    changed = true;
    return { ...panel, size: { ...size, [thin]: thick } };
  });
  if (!changed) return project;
  // Under 1/2" the thin-sheet path owns the switch: seating those faces would stand supports under a top that stays glue.
  const seat = reseat && thick >= 0.4;
  return { ...project, panels: seat ? seatSwitchedThickness(project.panels, panels, project.overall) : panels };
}

/**
 * "robot bookend": the figure is the class, the bookend is its use. A stick-built figure gets a flat
 * face on one side for the books to lean on, and a base that runs on under the first books so their
 * weight holds it. Same stock and joinery as the figure. Shape templates (animals) carry their own.
 */
function addFigureBookend(project: YardProject, prompt: string): YardProject {
  const lower = (prompt || "").toLowerCase();
  if (!/\bbook\s*-?\s*ends?\b/.test(lower)) return project;
  if (project.kind !== "figure" || project.panels.length || !project.instances.length) return project;
  if (project.instances.some((i) => i.role === "base" || i.role === "bookend face")) return project;
  const counts = new Map<string, number>();
  for (const i of project.instances) counts.set(i.catalogId, (counts.get(i.catalogId) ?? 0) + 1);
  const catId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const item = getCatalogItem(catId);
  if (!item) return project;
  const prim = toPrimitive(item);
  const w = Math.max(0.25, prim.width);
  const t = Math.max(0.1, prim.height);
  const pts = project.instances.flatMap((i) => [i.from ?? i.position, i.to ?? i.position]);
  const minX = Math.min(...pts.map((p) => p.x)) - w / 2;
  const maxX = Math.max(...pts.map((p) => p.x)) + w / 2;
  const minY = Math.min(...pts.map((p) => p.y)) - w / 2;
  const maxY = Math.max(...pts.map((p) => p.y)) + w / 2;
  const minZ = Math.min(...pts.map((p) => p.z)) - w / 2;
  const maxZ = Math.max(...pts.map((p) => p.z)) + w / 2;
  const lift = t - minY;
  const up = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y + lift, z: p.z });
  const lifted: YardInstance[] = project.instances.map((i) => ({
    ...i,
    position: up(i.position),
    from: i.from ? up(i.from) : i.from,
    to: i.to ? up(i.to) : i.to,
    home: i.home ? up(i.home) : i.home,
  }));
  const r = (n: number) => Math.round(n * 1000) / 1000;
  const mk = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, role: string, face: { x: number; y: number; z: number }): YardInstance => {
    const [rx, ry, rz] = rotationForDirection(a, b, false);
    return {
      id: createId("bkend"),
      catalogId: catId,
      position: { x: r((a.x + b.x) / 2), y: r((a.y + b.y) / 2), z: r((a.z + b.z) / 2) },
      rotation: { x: rx, y: ry, z: rz },
      cutLength: Math.round(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * 16) / 16,
      role,
      join: "screw",
      from: a,
      to: b,
      face,
    };
  };
  const zSpan = Math.max(maxZ - minZ, 2 * w);
  const n = Math.max(2, Math.ceil(zSpan / w));
  const z0 = (minZ + maxZ) / 2 - (n * w) / 2 + w / 2;
  const figH = maxY - minY;
  const faceH = Math.round(Math.min(10, Math.max(6, figH * 0.45)) * 2) / 2;
  const bookRun = Math.round(Math.max(5, Math.min(8, (maxX - minX) * 0.75)) * 2) / 2;
  const faceX = maxX + t / 2;
  const baseX0 = minX - 0.5;
  const baseX1 = faceX + t / 2 + bookRun;
  const added: YardInstance[] = [];
  for (let k = 0; k < n; k++) {
    const z = r(z0 + k * w);
    added.push(mk({ x: r(baseX0), y: r(t / 2), z }, { x: r(baseX1), y: r(t / 2), z }, "base", { x: 0, y: 1, z: 0 }));
    added.push(mk({ x: r(faceX), y: r(t), z }, { x: r(faceX), y: r(t + faceH), z }, "bookend face", { x: 1, y: 0, z: 0 }));
  }
  const stock = item.name.replace(/\s*\(.*?\)\s*/g, " ").trim();
  const label = project.name.replace(/\s+bookends?$/i, "");
  const name = /bookend/i.test(project.name) ? project.name : `${label} bookend`;
  const notes = [
    `${name}: the ${label.toLowerCase()} is the figure, the bookend is its use. ${n} upright ${stock} pieces ${inchFrac(faceH)}" tall make a flat face on its right side for the books to lean on; ${n} more lie flat as a base that runs ${inchFrac(bookRun)}" past the face, under the first books — their weight keeps the bookend from sliding.`,
    "Screw the face pieces down into the base, then stand the figure on the base and screw up through it. Stick felt pads under the base so it does not scratch the shelf.",
    ...project.notes,
  ];
  return {
    ...project,
    name,
    instances: [...lifted, ...added],
    notes,
    overall: {
      width: Math.round((baseX1 - Math.min(minX, baseX0)) * 16) / 16,
      height: Math.round(Math.max(figH + t, t + faceH) * 16) / 16,
      depth: Math.round(Math.max(maxZ - minZ, n * w) * 16) / 16,
    },
  };
}

/** Each typed axis keeps its typed value; only untyped axes take the form's default. */
function keepTypedAxes(box: { width: number; height: number; depth: number }, prompt: string) {
  const t = stripStockSizes(prompt);
  return {
    width: typedSpan(t) ?? box.width,
    height: typedAxisNumber(t, "height") ?? box.height,
    depth: typedDepth(t) ?? box.depth,
  };
}

function axisLabeled(prompt: string): boolean {
  const l = prompt.toLowerCase();
  return /(?:wide|width)\b/.test(l) && /(?:tall|high|height)\b/.test(l) && /(?:deep|depth)\b/.test(l);
}

/** Three typed numbers on a table or bench are width × depth × height. */
function honorTableTriple(project: YardProject, prompt: string): YardProject {
  const lower = (prompt || "").toLowerCase();
  if (!/\b(?:tables?|benches|bench)\b/.test(lower)) return project;
  if (/\bfold/.test(lower)) return project;
  if (/\b(?:wide|width|deep|depth|tall|high|height|long|length)\b/.test(lower)) return project;
  const m = lower.match(/(\d+(?:\.\d+)?)\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)/);
  if (!m) return project;
  const width = parseFloat(m[1]);
  const depth = parseFloat(m[2]);
  const height = parseFloat(m[3]);
  if (!(width > 0 && depth > 0 && height > 0)) return project;
  // A trailing stock thickness is not the leg height. The frame was already built at its class height.
  if (peelStockThickness(width, depth, height).thick != null) return project;
  if (Math.abs(project.overall.width - width) < 0.6 && Math.abs(project.overall.depth - depth) < 0.6 && Math.abs(project.overall.height - height) < 0.6) {
    return project;
  }
  const sy = project.overall.height > 0 ? height / project.overall.height : 1;
  const sz = project.overall.depth > 0 ? depth / project.overall.depth : 1;
  const panels = project.panels.map((p) => ({
    ...p,
    position: { x: p.position.x, y: p.position.y * sy, z: p.position.z * sz },
    size: { width: p.size.width, height: p.size.height * (p.size.height > 1 ? sy : 1), depth: p.size.depth * (p.size.depth > 1 ? sz : 1) },
  }));
  const fitted = project.fitted
    ? { ...project.fitted, unit: { ...project.fitted.unit, width, height, depth }, opening: { ...project.fitted.opening, width, height, depth } }
    : project.fitted;
  return {
    ...project,
    panels,
    fitted,
    overall: { width, height, depth },
    name: `${stripSizeStamp(project.name)} ${boxPhrase(width, depth, height)}`.trim(),
  };
}
function bareFigureHeight(prompt: string): number | null {
  const l = prompt.toLowerCase();
  if (/\b(?:wide|width|deep|depth|long|length|tall|high)\b/.test(l)) return null;
  const m = l.match(/(\d+(?:\.\d+)?)\s*(?:in|inch|inches)\b/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return n > 0 ? n : null;
}

type Box3 = { width: number; height: number; depth: number };
const AXES = ["width", "height", "depth"] as const;

/**
 * The typed envelope of a weekend / craft build: labeled axes from typedExtents (a triple, W / H / D words,
 * "long" on the width), else one bare size ("18 inches") on the build's longest axis.
 */
function typedEnvelope(prompt: string, overall: Box3): Partial<Box3> | null {
  const ext = typedExtents(prompt);
  const out: Partial<Box3> = {};
  for (const a of AXES) if (ext?.labeled?.[a] && Number.isFinite(ext[a]) && (ext[a] as number) > 0) out[a] = ext[a] as number;
  if (Object.keys(out).length) return out;
  const said = typedSizeIn(prompt);
  if (said.height) return { height: said.height };
  if (said.length) {
    // A bare size goes on the axis the builder already gave it; else on the long axis.
    const near = AXES.find((a) => Math.abs(overall[a] - said.length!) <= Math.max(0.5, 0.1 * said.length!));
    if (near) return { [near]: said.length };
    const long = AXES.reduce((m, a) => (overall[a] > overall[m] ? a : m), "width" as (typeof AXES)[number]);
    return { [long]: said.length };
  }
  return null;
}

/** Sizes, not stock: the same prompt with its typed envelope words taken out (natural proportions). */
function stripEnvelopeWords(prompt: string): string {
  const N = String.raw`\d+(?:\.\d+)?(?:\s+\d+\/\d+)?`;
  const U = String.raw`(?:\s*(?:"|″|in(?:ch(?:es)?)?\b|ft\b|feet\b|foot\b|'))?`;
  return prompt
    .replace(new RegExp(String.raw`(?<![\w/.])(?![124]\s*[x×]\s*(?:2|3|4|6|8|10|12)\b)${N}${U}\s*[x×]\s*${N}${U}(?:\s*[x×]\s*${N}${U})?`, "gi"), " ")
    .replace(new RegExp(String.raw`(?<![\w/.])${N}${U}\s*-?\s*(?:wide|width|tall|high|height|deep|depth|long|length|across|around|in diameter|diameter|dia)\b`, "gi"), " ")
    .replace(new RegExp(String.raw`\b(?:dia(?:meter)?|width|height|depth|length)\s*(?:of\s*)?${N}${U}`, "gi"), " ")
    .replace(new RegExp(String.raw`(?<![\w/.])${N}\s*(?:"|″|in(?:ch(?:es)?)?\b|ft\b|feet\b|foot\b)(?!\s*(?:x|×|plywood|ply|skewers?|dowels?|sticks?|boards?|hole|diameter|dia|photo|picture|opening|entrance|pipe|pvc))`, "gi"), " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Whole craft sticks are glued as bought: their length is the module, never stretched to a size. */
function wholeStickBuild(project: YardProject): boolean {
  const item = getCatalogItem(project.primaryMaterialId);
  if (!item || !isWholeStock(item)) return false;
  const own = project.instances.filter((i) => i.catalogId === project.primaryMaterialId);
  // Long craft stock cut to its spans (12" skewers, giant sticks) is still a stick module that reads no bare size (row 622).
  return own.length > 0 && (own.every((i) => i.cutLength == null) || cutsToSpans(project, item));
}

const misses = (o: Box3, want: Partial<Box3>, slack = 0.04) =>
  AXES.some((a) => want[a] != null && Math.abs(o[a] - want[a]!) > Math.max(0.5, slack * want[a]!));
const missBy = (o: Box3, want: Partial<Box3>) =>
  AXES.reduce((s, a) => s + (want[a] != null ? Math.abs(Math.log(Math.max(o[a], 0.1) / want[a]!)) : 0), 0);

function realSizeNote(project: YardProject, want: Partial<Box3>): YardProject {
  const item = getCatalogItem(project.primaryMaterialId);
  const stick = (item?.name ?? "stick").replace(/\s*\(.*?\)\s*/g, " ").trim();
  const word = { width: "wide", height: "tall", depth: "deep" } as const;
  const asked = AXES.filter((a) => want[a] != null).map((a) => `${inchFrac(want[a]!)}" ${word[a]}`).join(" × ");
  const o = project.overall;
  const built = `${inchFrac(o.width)}" wide × ${inchFrac(o.height)}" tall × ${inchFrac(o.depth)}" deep — the closest the stick allows.`;
  // Pieces already cut to their spans (12" skewers, giant sticks): never call them whole or offer "cut the sticks" (row 653).
  const cut = project.instances.some((i) => i.catalogId === project.primaryMaterialId && i.cutLength != null);
  const note = cut
    ? `You typed ${asked}. ${stick}s cut to their spans build it ${built}`
    : `You typed ${asked}. Whole ${stick}s build it ${built} Type "cut the sticks" to build it to the exact size.`;
  return { ...project, notes: [note, ...(project.notes ?? []).filter((n) => !/^You typed .* the closest the stick allows/.test(n))] };
}

function fitWeekendSize(
  project: YardProject,
  prompt: string,
  override?: Box3,
  rebuild?: (box: Box3) => YardProject,
  natural?: () => YardProject | null,
  /** The caller weighs this rebuild against the first build and writes the size note itself. */
  quiet = false,
): YardProject {
  if (project.fitted || project.pocket || project.windowPkg || project.climb || project.sizedByBuilder || project.kind === "closet" || project.kind === "opening") {
    return project;
  }
  if (!project.instances.length && !project.panels.length) return project;
  const bare = bareFigureHeight(prompt);
  if (project.kind === "figure" && bare && Math.abs(project.overall.height - bare) > 0.5) {
    const k = bare / project.overall.height;
    return scaleToBox(project, { width: project.overall.width * k, height: bare, depth: project.overall.depth * k });
  }
  const whole = wholeStickBuild(project);
  if (override) {
    if (!(override.width > 0) || !(override.height > 0) || !(override.depth > 0)) return project;
    // A whole-stick build was rebuilt at this size by its own module count; it is never stretched.
    if (whole) return quiet || !misses(project.overall, override) ? project : realSizeNote(project, override);
    return scaleToBox(project, override);
  }
  if (axisLabeled(prompt) && !whole) {
    const box = parseSize(prompt.toLowerCase());
    if (!(box.width > 0) || !(box.height > 0) || !(box.depth > 0)) return project;
    return scaleToBox(project, box);
  }
  // Partly typed sizes are the builder's own business, except whole craft sticks (their module ignores
  // them) and unmatched nouns (no builder read them).
  if (!whole && !project.unmatched) return project;
  const want0 = typedEnvelope(prompt, project.overall);
  if (!want0) return project;
  // Whole sticks: a round build's 'across' is its width. The stick module sets the other axes, and a
  // diameter pinned on a second axis would stretch a face that stands up (a wall clock, a mirror).
  const acrossIn = whole && isCircularPrompt(prompt) ? acrossLength(prompt) : null;
  const want = acrossIn != null && want0.width != null && want0.depth != null && Math.abs(want0.width - want0.depth) < 0.25 && Math.abs(want0.width - acrossIn) < 0.25
    ? { ...want0, depth: undefined }
    : want0;
  // Untyped axes keep the build's own proportions (from the same prompt with no size), scaled with the typed ones.
  const nat = whole ? natural?.() : null;
  const base = nat && nat.kind === project.kind && nat.overall.width > 0.2 ? nat.overall : project.overall;
  const typedAxes = AXES.filter((a) => want[a] != null);
  const target = typedTarget(want, base);
  const proportionsOff = whole && typedAxes.length < 3 && misses(project.overall, target, 0.25);
  if (!misses(project.overall, want) && !proportionsOff) return project;
  if (!whole) return scaleToBox(project, target);
  const r = rebuild?.(target);
  const pick = r && missBy(r.overall, want) <= missBy(project.overall, want) + 1e-6 ? r : project;
  return misses(pick.overall, want) ? realSizeNote(pick, want) : pick;
}

/** The typed axes, and the untyped ones scaled from `base` by the typed ones (to 1/16"). */
function typedTarget(want: Partial<Box3>, base: Box3): Box3 {
  const typedAxes = AXES.filter((a) => want[a] != null);
  const k = Math.exp(typedAxes.reduce((s, a) => s + Math.log(want[a]! / Math.max(base[a], 0.1)), 0) / typedAxes.length);
  const r2 = (n: number) => Math.round(n * 16) / 16;
  return { width: r2(want.width ?? base.width * k), height: r2(want.height ?? base.height * k), depth: r2(want.depth ?? base.depth * k) };
}

/** Parts already inside the typed box — envelope padding is not a reason to shrink them. */
function partsAlreadyInside(
  project: YardProject,
  box: { width: number; height: number; depth: number },
): boolean {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  let n = 0;
  for (const panel of project.panels) {
    n += 1;
    minX = Math.min(minX, panel.position.x);
    minY = Math.min(minY, panel.position.y);
    minZ = Math.min(minZ, panel.position.z);
    maxX = Math.max(maxX, panel.position.x + panel.size.width);
    maxY = Math.max(maxY, panel.position.y + panel.size.height);
    maxZ = Math.max(maxZ, panel.position.z + panel.size.depth);
  }
  for (const inst of project.instances) {
    const pts = [inst.position, inst.from, inst.to].filter(Boolean) as { x: number; y: number; z: number }[];
    for (const pt of pts) {
      n += 1;
      minX = Math.min(minX, pt.x);
      minY = Math.min(minY, pt.y);
      minZ = Math.min(minZ, pt.z);
      maxX = Math.max(maxX, pt.x);
      maxY = Math.max(maxY, pt.y);
      maxZ = Math.max(maxZ, pt.z);
    }
  }
  if (!n) return false;
  const slack = 0.75;
  return maxX - minX <= box.width + slack && maxY - minY <= box.height + slack && maxZ - minZ <= box.depth + slack;
}

function scaleToBox(
  project: YardProject,
  box: { width: number; height: number; depth: number },
): YardProject {
  const o = project.overall;
  if (!o || o.width < 0.2 || o.height < 0.2 || o.depth < 0.2) return project;
  const sx = box.width / o.width;
  const sy = box.height / o.height;
  const sz = box.depth / o.depth;
  if (![sx, sy, sz].every((n) => Number.isFinite(n) && n > 0 && n < 40)) return project;
  if (Math.abs(sx - 1) < 0.03 && Math.abs(sy - 1) < 0.03 && Math.abs(sz - 1) < 0.03) return project;
  // Typed outside size wins. Padding on overall (roof clearance, battlement margin) must not shrink parts that already fit.
  const shrinking = sx < 0.97 || sy < 0.97 || sz < 0.97;
  const growing = sx > 1.03 || sy > 1.03 || sz > 1.03;
  if (shrinking && !growing && partsAlreadyInside(project, box)) {
    const fmt = (n: number) => inchFrac(n);
    const note = `Sized to ${inchFrac(box.width)}" wide × ${inchFrac(box.height)}" high × ${inchFrac(box.depth)}" deep.`;
    return {
      ...project,
      overall: { width: box.width, height: box.height, depth: box.depth },
      notes: [note, ...(project.notes ?? []).filter((n) => !n.startsWith("Sized to "))],
    };
  }
  const s = (p: { x: number; y: number; z: number }) => ({ x: p.x * sx, y: p.y * sy, z: p.z * sz });
  const dist = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
    Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const instances = project.instances.map((i) => {
    const from = i.from ? s(i.from) : undefined;
    const to = i.to ? s(i.to) : undefined;
    return {
      ...i,
      from,
      to,
      position: s(i.position),
      cutLength: from && to ? r1(dist(from, to)) : i.cutLength,
    };
  });
  // Stock keeps its thickness: a ¾" sheet stays ¾" when the build is stretched or squeezed.
  // Only the face of each panel follows the new size.
  const panels = project.panels.map((p) => {
    const thinAxis = p.size.width <= p.size.height && p.size.width <= p.size.depth ? "x" : p.size.height <= p.size.depth ? "y" : "z";
    const k = { x: thinAxis === "x" ? 1 : sx, y: thinAxis === "y" ? 1 : sy, z: thinAxis === "z" ? 1 : sz };
    const c0 = { x: p.position.x + p.size.width / 2, y: p.position.y + p.size.height / 2, z: p.position.z + p.size.depth / 2 };
    const size = { width: p.size.width * k.x, height: p.size.height * k.y, depth: p.size.depth * k.z };
    const c1 = s(c0);
    return {
    ...p,
    position: { x: c1.x - size.width / 2, y: thinAxis === "y" && p.position.y < 0.01 ? 0 : c1.y - size.height / 2, z: c1.z - size.depth / 2 },
    size,
    polygon: p.polygon
      ? {
          ...p.polygon,
          pts: p.polygon.pts.map(([a, b]) =>
            (p.polygon!.plane === "xy" ? [a * sx, b * sy] : [a * sx, b * sz]) as [number, number],
          ),
          holes: p.polygon.holes?.map((h) =>
            p.polygon!.plane === "xy"
              ? { x: h.x * sx, y: h.y * sy, r: h.r * Math.min(sx, sy) }
              : { x: h.x * sx, y: h.y * sz, r: h.r * Math.min(sx, sz) },
          ),
        }
      : p.polygon,
  };
  });
  const fmt = (n: number) => inchFrac(n);
  const note = `Sized to ${inchFrac(box.width)}" wide × ${inchFrac(box.height)}" high × ${inchFrac(box.depth)}" deep.`;
  const steps = Math.max(1, climbStepCount(project.prompt || ""));
  const fixRise = (s: string) =>
    s.replace(
      /(\d+(?:\.\d+)?)" rise × (\d+(?:\.\d+)?)" run/g,
      `${fmt(box.height / steps)}" rise × ${fmt(box.depth / steps)}" run`,
    );
  let notes = project.notes.map(fixRise);
  const openW = Number(project.shape?.params?.openW);
  const openH = Number(project.shape?.params?.openH);
  let params = project.shape?.params;
  if (Number.isFinite(openW) && Number.isFinite(openH) && openW > 0 && openH > 0) {
    const ow = r1(openW * sx);
    const oh = r1(openH * sy);
    params = { ...params, openW: ow, openH: oh };
    notes = notes.map((n) => n.replace(/opening [^×]+× [^("]+/, `opening ${fmt(ow)}" × ${fmt(oh)}"`));
  }
  // Part sizes written into the notes follow the new size: scaled when the build grew or shrank evenly;
  // when it was stretched one way, the cut list carries the real lengths and the old numbers drop out.
  const even = Math.max(sx, sy, sz) / Math.min(sx, sy, sz) < 1.04;
  const k = (sx + sy + sz) / 3;
  const inchNum = /(\d+(?:\.\d+)?(?: \d+\/\d+)?|\d+\/\d+)"/g;
  notes = notes
    .filter((n) => n.startsWith("Sized to ") || even || !/\d"/.test(n))
    .map((n) => (n.startsWith("Sized to ") || !even ? n : n.replace(inchNum, (_m, v: string) => `${inchFrac(parseInch(v) * k)}"`)));
  notes = [note, ...notes.filter((n) => !n.startsWith("Sized to "))];
  return {
    ...project,
    name: fixRise(project.name),
    instances,
    panels,
    overall: { width: r1(box.width), height: r1(box.height), depth: r1(box.depth) },
    shape: project.shape && params ? { ...project.shape, params } : project.shape,
    notes,
  };
}



/** A board they already own stays that board. Not a catalog default, not a figure. */
function placeOwnedBoard(prompt: string): YardProject | null {
  const item = localStockQuery(prompt);
  if (!item || item.unitCostUsd !== 0) return null;
  rememberCatalogItem(item);
  const length = item.dims.length ?? 0;
  const width = item.dims.width ?? 0;
  const thick = item.dims.height ?? 0;
  if (length < 0.5 || width < 0.5) return null;
  const scraper = /boot scraper|scraper/i.test(prompt);
  const name = scraper ? `Boot scraper from your ${item.name}` : item.name;
  const pos = { x: 0, y: thick / 2, z: 0 };
  const kept = `${inchFrac(thick)}" × ${inchFrac(width)}" × ${inchFrac(length)}"`;
  const note = item.notes
    ? `${item.notes} Kept at your board's own ${kept}.`
    : `Kept at your board's own ${kept}.`;
  return {
    id: createId("proj"),
    name,
    prompt,
    kind: "custom",
    overall: { width: length, height: thick, depth: width },
    instances: [
      {
        id: createId("inst"),
        catalogId: item.id,
        position: pos,
        rotation: { x: 0, y: 0, z: 0 },
        cutLength: length,
        role: "member",
        home: pos,
      },
    ],
    panels: [],
    primaryMaterialId: item.id,
    notes: [note],
    assumptions: {
      load: "light",
      units: "inches",
      installMode: "freestanding",
      wallType: "wood_stud",
    },
  };
}


/**
 * A stand, riser, shelf, or holder FOR a held object keeps that object on a deck sized to it.
 * Only when no build class matched (animal / figure / template / weekend / climb), and only when the
 * held phrase names a real object: a class-default held object (microwave, aquarium, TV…) or a
 * product with a drawing (cooler, bottle). An unknown noun never becomes a tiny placeholder.
 */
/** Nouns that are plural in form but one object (a pair of pliers). A language rule, not routing. */
const PAIR_NOUN = /\b(?:pliers|scissors|shears|tongs|goggles|glasses|sunglasses|binoculars|headphones|earbuds|clippers|tweezers|pants|jeans|skis|chopsticks)$/;

/** The held phrase names many things: a count above two, or a plural head noun. */
function holdsMany(phrase: string): boolean {
  const p = phrase.trim().replace(/\s+(?:collection|set)$/, "");
  if (/^(?:\d+|three|four|five|six|seven|eight|nine|ten|twelve|dozen|several|many|lots of|all)\b/.test(p) && !/^\d+(?:\.\d+)?\s*(?:lb|lbs|pound|gallon|gal|qt|quart|oz|inch|in|"|ft|foot|feet)\b/.test(p)) return true;
  const head = p.split(/\s+/).pop() ?? "";
  if (PAIR_NOUN.test(head)) return false;
  return /[a-z]{3,}s$/.test(head) && !/(?:ss|us|is|ics)$/.test(head);
}

function placeHeldProduct(prompt: string): YardProject | null {
  const lower = prompt.toLowerCase();
  if (!/\b(stands?|holders?|cradles?|racks?|shel(?:f|ves)|risers?|carts?)\b/.test(lower)) return null;
  // One precedence rule. A known build class wins (cat tree, any animal, robot, frame, and the house
  // furniture identities: shoe rack, bookcase, ladder / floating / utility shelving, printer stand…).
  if (namedBuildClass(prompt)) return null;
  // A shelf / tier count is a property of shelving furniture, never of a stand around one object.
  if (/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:shel(?:f|ves)|tiers?|levels?)\b/.test(lower)) return null;
  // "shelf for my X collection" is a display shelf: X is what it shows.
  if (heldCollection(lower)) return null;
  // A shelf or rack for a stored item the purpose table knows (tumblers, LPs, shoes) is shelving sized for it.
  if (purposeOf(prompt) && !/\b(stands?|holders?|cradles?|risers?|carts?)\b/.test(lower)) return null;
  const phrase = heldPhrase(stripPetUse(lower));
  if (!phrase) return null;
  const held = heldObjectFor(phrase);
  if (!held) {
    // Many of X (a count or a plural: "12 bottles", "jars", "my shoes") is storage furniture for X.
    if (holdsMany(phrase)) return null;
    // ‘<X> shelf / rack’ (no "for") names shelving for X — a jar shelf, a corner shelf — unless the
    // class table knows X as one object (microwave shelf). Stand / holder / riser / cradle / cart keep X.
    if (!/\bfor\b/.test(lower) && !/\b(stands?|holders?|cradles?|risers?|carts?)\b/.test(lower)) return null;
  }
  const titleFor = (label: string) => {
    const noun = (lower.match(/\b(stand|riser|shelf|holder|cradle|cart|rack)\b/)?.[1] ?? "stand");
    const art = /^(?:one|two|three|four|\d+\s+\w+s)\b/i.test(label) && !/^\d+\s*(?:gallon|inch|″|")/i.test(label) ? "" : /^(?:[aeiou]|8\b|11\b|18\b)/i.test(label) ? "an " : "a ";
    return `${noun.charAt(0).toUpperCase()}${noun.slice(1)} for ${art}${label}`;
  };
  if (held) return buildHeldStand(prompt, held, titleFor(held.label));
  // A named product with a listing or usual-family size keeps that envelope.
  if (!hasProductDrawing(phrase)) return null;
  const item = modeledProduct(phrase);
  if (!item?.shape) return null;
  const round = ["bottle", "can", "jar", "tank", "cup", "bucket", "roll", "ball"].includes(item.shape);
  const dia = item.dims.diameter ?? item.dims.width ?? 4;
  const w = round ? dia : (item.dims.length ?? 8);
  const d = round ? dia : (item.dims.width ?? 4);
  const h = round ? (item.dims.length ?? 8) : (item.dims.height ?? 4);
  const holdsWater = ["bottle", "can", "jar", "cup", "bucket"].includes(item.shape) || /cooler/.test(phrase);
  const pounds = Math.max(2, Math.round(((w * d * h) / 1728) * 30));
  const raw = prompt.slice(lower.indexOf(phrase), lower.indexOf(phrase) + phrase.length) || phrase;
  const product: HeldObject = {
    label: raw,
    width: w,
    depth: d,
    height: h,
    pounds,
    water: holdsWater,
    count: 1,
    standHeight: standHeightFor(phrase, w, d, h),
    note: item.notes || `${item.name} at its usual size.`,
    item,
  };
  return buildHeldStand(prompt, product, titleFor(raw));
}

/**
 * A stand's deck height comes from what it holds: a cup or tumbler sits on a low riser a few inches up
 * (the frame's own apron plus the deck), a cooler at a seat-side 18", a gas cylinder on a low cradle base so
 * it never stands top-heavy; anything else at the 24" class stand height.
 */
function standHeightFor(phrase: string, w: number, d: number, h: number): number {
  if (/\b(?:propane|gas|helium|co2|oxygen)\b|\btanks?\b|\bcylinders?\b/.test(phrase)) return 4.25;
  if (/\bcoolers?\b/.test(phrase)) return 18;
  if (Math.max(w, d) <= 6 && h <= 10) return 4.25;
  return 24;
}

/** A named product is the piece, not a carcase that happens to mention a bottle. */
function placeNamedProduct(prompt: string): YardProject | null {
  if (!isBareProductPrompt(prompt)) return null;
  // A subject the build path has a block for (a figure stance, a weekend family) builds from stock,
  // unless it is a listed spec product (Dasani, CamelBak…).
  if (!isSpecProduct(prompt)) {
    const a = classifyAnatomy(prompt);
    if ((a.anatomy === "figure" && a.kind === "figure") || detectWeekendFamily(prompt.toLowerCase())) return null;
  }
  const item = modeledProduct(prompt);
  if (!item?.shape) return null;
  rememberCatalogItem(item);
  const tall = item.dims.length ?? 8;
  const across = item.dims.diameter ?? item.dims.width ?? 3;
  const deep = item.dims.height ?? item.dims.diameter ?? across;
  const pos = { x: 0, y: tall / 2, z: 0 };
  return {
    id: createId("proj"),
    name: item.name,
    prompt,
    kind: "custom",
    overall: { width: across, height: tall, depth: deep },
    instances: [
      {
        id: createId("inst"),
        catalogId: item.id,
        position: pos,
        rotation: { x: 0, y: 0, z: 0 },
        cutLength: tall,
        role: "member",
        home: pos,
      },
    ],
    panels: [],
    primaryMaterialId: item.id,
    notes: [item.notes || `${item.name} at its usual size.`],
    assumptions: {
      load: "light",
      units: "inches",
      installMode: "freestanding",
      wallType: "wood_stud",
    },
  };
}

function generateRaw(
  prompt: string,
  materialOverride?: string,
  formOverride?: FormRecipe,
  opts: {
    includeSpine?: boolean;
    joinMethod?: JoinMethod;
    scale?: BuildScale;
    sizeOverride?: { width: number; height: number; depth: number };
    cutStock?: boolean;
    fittedOverride?: import("./types").FittedSpec;
    /** A pocket whose hole or share was edited on the bench: rebuild that hole, in the chosen stock. */
    pocketOverride?: import("./types").PocketSpec;
    honorUnit?: boolean;
    noCompose?: boolean;
    /** The fallback rebuilt this as a storage-unit stand-in for another noun. It stays an empty carcase. */
    primitiveStandIn?: boolean;
  } = {},
): YardProject {
  prompt = normalizeUserPrompt(prompt);
  if (opts.pocketOverride) {
    return finishHouse(enforceHonesty(buildPocket(opts.pocketOverride, prompt)), prompt, false, materialOverride);
  }
  if (!opts.noCompose && !opts.fittedOverride && !formOverride) {
    const composed = composeProducts(prompt, (clause) =>
      generateRaw(clause, materialOverride, undefined, { ...opts, noCompose: true }),
    );
    if (composed) return composed;
  }
  const lower = prompt.toLowerCase().trim();
  // F47: one curated craft item (or a chain, stack or bracelet of them) builds at its real size from the unit table.
  if (!formOverride && !opts.fittedOverride && !opts.sizeOverride && !materialOverride) {
    const unitItem = buildUnitItem(prompt);
    if (unitItem) return unitItem;
  }
  // A dollhouse is the real open-front house in sheet stock; a switch to a stock it can't use keeps the house and says so.
  if (!formOverride && !opts.fittedOverride && isDollhouse(prompt)) {
    // A W x D x H size is never a stock ("36x14x40" holds "4x4").
    // "ply" is plywood: the head-noun reader takes "dollhouse 3/4 ply" as a dollhouse, so the stock reader does too.
    const bare = prompt.replace(/\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?/g, " ").replace(/\bply\b/gi, "plywood");
    // The typed thickness is read as a number ("3/4", "0.5", ".25"): a 4×8 plywood of that thickness is the typed
    // sheet; one not on the list (1/8", 5/8") is said, never swapped silently, and thinner than 1/2" builds in 1/2",
    // like 1/4". A picker switch to 1/2" or 3/4" wins; any other switch keeps the typed sheet and says so.
    // A mixed number is one thickness ("1 1/2" is 1.5, I35); a whole inch count is a thickness only as 1" or 2" with its
    // unit ("1 inch", "2\""): a bare "2" is a count, and "21 inch" or "36\"" is the house's size (PLY_THICKNESS).
    // A whole count over 2 before "plywood" that the size reader did not take as the height ("dollhouse 36 tall 3 inch
    // plywood") can only be a thickness: it is said, never dropped silently.
    const lw = bare.toLowerCase();
    // Release's reading for releaseReads text (NR-1 r3).
    const rw = releaseReads(lw) ? lw.match(/(?<![\d./])(\d+)\s*(?:"|-?\s*in(?:ch(?:es)?)?\b)\s*(?:thick\s+)?plywood\b/) : null;
    const whole = rw ? { value: Number(rw[1]), num: rw[1] } : releaseReads(lw) ? undefined : readLengths(lw).find((l) => l.unit === "in" && /^\s*(?:thick\s+)?plywood\b/.test(lw.slice(l.end)));
    const tm = lw.match(PLY_THICKNESS)?.[1] ?? (whole && whole.value !== dollhouseTyped(prompt).height ? whole.num : null);
    const num = (s: string) => s.trim().split(/\s+/).reduce((a, w) => a + (w.includes("/") ? Number(w.split("/")[0]) / Number(w.split("/")[1]) : Number(w)), 0);
    const tIn = tm ? num(tm.replace(/\s*\/\s*/g, "/")) : NaN;
    const typed = Number.isFinite(tIn);
    const listed = typed ? FORGE_CATALOG.find((i) => /^plywood-.*-4x8$/.test(i.id) && Math.abs((i.dims?.thickness ?? -1) - tIn) < 1e-3) : undefined;
    const fits = (i?: CatalogItem | null) => (i && /^plywood-(?:1-2|3-4)-/.test(i.id) ? i : null);
    const route = dollhouseStock(bare, materialOverride);
    const typedSheet = typed ? fits(listed) ?? getCatalogItem(tIn < 0.5 ? "plywood-1-2-4x8" : "plywood-3-4-4x8") ?? null : dollhouseStock(bare);
    const stock = route && (fits(materialOverride ? getCatalogItem(materialOverride) : null) ?? typedSheet);
    const built = stock && buildTemplateProject(prompt, stock, opts, "dollhouse");
    const ask = materialOverride ?? (typed ? listed?.id : typedStockId(bare));
    if (built && ask && ask !== stock.id) return refuseUnusedStock(built, ask, true, `1/2" or 3/4" plywood`);
    // Said the way a builder writes it: a mixed fraction in 16ths ("1 1/2", "5/8"; "1.5" is 1 1/2), else as typed ("15/32").
    const said = (() => { const n = Math.round(tIn * 16); if (Math.abs(tIn * 16 - n) > 1e-6) return tm!.replace(/\s*\/\s*/g, "/").trim(); const w = Math.floor(n / 16), r = n % 16, g = (a: number, b: number): number => (b ? g(b, a % b) : a), k = g(r, 16); return r ? `${w ? `${w} ` : ""}${r / k}/${16 / k}` : `${w}`; })();
    if (built && !materialOverride && typed && !listed)
      return { ...built, notes: [...(built.notes ?? []), `${said}" plywood isn't on the stock list, so this dollhouse is cut from ${stock.name}. Pick 1/2" or 3/4" plywood to switch it.`] };
    if (built) return built;
  }
  // A human climb (step stool, kitchen steps, library/loft ladder) is one panel model with real treads
  // at the typed height. A craft or toy stock pick stays on its craft path.
  {
    const climb = climbKind(prompt);
    const ask = climb ? requestedStock(prompt, materialOverride) : null;
    // Leaning ladders stay parked on their old path until the step writer reads sloped stringer blanks.
    if (climb === "stool" && (!ask || carcaseKind(ask) || /^(?:lumber|plywood)-/.test(ask.id))) {
      return withTypedBoardStock(buildClimb(prompt, climb, opts.sizeOverride), prompt, materialOverride);
    }
  }
  // A deck, garden gate or swing set builds at real scale in lumber; craft stock or a model word keeps the stick model.
  if (!formOverride && !opts.fittedOverride) {
    // Round / circular frames are one family: a ring of the stated diameter, before a rectangular
    // mirror, a flat picture frame, or an unmatched body can take the same words.
    if (!opts.noCompose && isRoundFrame(prompt, materialOverride)) return withSwitchedSkin(buildRoundFrame(prompt, opts.sizeOverride), materialOverride);
    // The head noun wins: a tote, caddy or trug is the carry box before a frame word in front of it (a sawbuck) can.
    const tote = realObjectKind(prompt, materialOverride);
    if (tote === "tote") return buildRealObject(prompt, tote, opts.sizeOverride, materialOverride);
    const frame = outdoorFrameKind(prompt, materialOverride);
    if (frame) return refuseUnusedStock(withSwitchedSkin(buildOutdoorFrame(prompt, frame, opts.sizeOverride, materialOverride), materialOverride), materialOverride ?? typedStockId(prompt));
    // A real-scale lumber frame switched (or typed) to a stock it can't be built from keeps its form and says so.
    const frame0 = outdoorFrameKind(prompt);
    const ask = materialOverride ?? typedStockId(prompt);
    if (frame0 && ask && !/popsicle|craft|cardboard|dowel|balsa|skewer|toothpick|straw|paper|foam|clay/.test(ask)) {
      return refuseUnusedStock(buildOutdoorFrame(prompt, frame0, opts.sizeOverride), ask);
    }
    // A real object named by its head noun (framed mirror, baby gate, firewood rack, sandbox cover) builds at real size.
    const real = realObjectKind(prompt, materialOverride);
    // A typed-stock towel / blanket ladder keeps its weekend ladder build.
    if (real) return withSwitchedSkin(buildRealObject(prompt, real, opts.sizeOverride), materialOverride);
  }
  // Head noun last: "dog ramp for the couch" is a ramp, "cat scratching post" a post — never the animal.
  // An animal word before a furniture head ("bunny hutch") makes it the animal's enclosure.
  if (!formOverride && !opts.fittedOverride && isPetEnclosure(lower)) return withTypedBoardStock(buildPetEnclosure(prompt, opts.sizeOverride), prompt, materialOverride);
  if (!formOverride && !opts.fittedOverride && !opts.sizeOverride) {
    if (isAccessRamp(lower)) return withTypedBoardStock(buildAccessRamp(prompt), prompt, materialOverride);
    if (isScratchingPost(lower)) return withTypedBoardStock(buildScratchingPost(prompt), prompt, materialOverride);
  }
  // A known build class (cat tree, any animal, robot, figure, frame, catapult…) beats owned-board and
  // named-product routing. A material plus a size is never a product.
  const buildClass = namedBuildClass(prompt);
  const owned = buildClass ? null : placeOwnedBoard(prompt);
  if (owned && !formOverride) return owned;
  // Stock, a count and a length with no subject is a cut order: build the pieces, not a creature.
  const cut = buildClass || formOverride ? null : placeCutOrder(prompt);
  if (cut) return cut;
  const placed = buildClass ? null : placeNamedProduct(prompt);
  if (placed && !formOverride) return placed;
  const held = placeHeldProduct(prompt);
  if (held && !formOverride) return held;
  // A spoken tier count on a plant stand builds N stepped tiers in lumber, not a single craft riser.
  // A craft stock pick (popsicle, dowel…) stays craft.
  if (!formOverride && !opts.fittedOverride) {
    const tiers = plantStandTiers(lower);
    const ask = tiers ? requestedStock(prompt, materialOverride) : null;
    if (tiers && (!ask || carcaseKind(ask) || /^lumber-/.test(ask.id))) return buildTieredPlantStand(prompt, tiers);
  }
  const size = parseSize(lower);
  const kindHint = detectStructure(lower);
  const scale = opts.scale ?? "full";
  const grain = scale === "weekend" ? 1.85 : 1;

  // A subject the shared parts blocks build (neck, wheels, tube, perched body, figure, towers) owns its build.
  if (!formOverride && !opts.fittedOverride) {
    const blocked = buildBlocksProject(prompt, buildStock(prompt, materialOverride), opts);
    if (blocked) return blocked;
  }
  // An animal with a use (shelf, bookend, planter, rocker) is the animal template first — never a storage unit.
  if (detectShapeClass(prompt)?.profile.use && !formOverride) {
    const shaped = buildShapeProject(prompt, buildStock(prompt, materialOverride), opts);
    if (shaped) return shaped;
  }
  // Climb/step stool identity beats a stolen Bench fittedOverride from house-brief / Measure.
  // Linen/closet with climb step-shelf still accepts fitted (climbIdentityLabel is null).
  // A stick/pipe pick (popsicle, PVC, dowel) is not a plywood carcase — fall through and densify.
  const stockAsk = requestedStock(prompt, materialOverride);
  const craftAsk = !!stockAsk && !carcaseKind(stockAsk);
  if (opts.fittedOverride && !climbIdentityLabel(lower)) {
    return honestHouse(buildFitted(opts.fittedOverride, prompt, false, materialOverride), prompt, !!opts.honorUnit, materialOverride);
  }

  // Odd-shape pack beats window/door/pocket steals ("shelves around a window", "corner cabinet with angled front").
  if (isOddShapePrompt(prompt) && !climbIdentityLabel(lower)) {
    return honestHouse(buildOddShape(null, prompt), prompt, false, materialOverride);
  }

  if (kindHint === "opening" && !craftAsk) {
    if (looksLikeDoorFrame(lower) && !/\bwindows?\b/.test(lower)) return buildDoorProject(prompt);
    return buildWindowProject(pickWindow(prompt), prompt);
  }
  const climbPrimary = !!climbIdentityLabel(lower);
  const weekendMech = detectWeekendMech(prompt);
  // Launcher / media-hold stay craft. Climb-primary stools stay craft.
  // House carcase + climb step-shelf (linen) still fitted via detectHouseFamily.
  // House media ledge / shelf / stereo / AV tower / platform bed / bedside shelf beat weekend steals.
  const houseMedia =
    !!detectHouseFamily(prompt) ||
    isWallMediaLedge(lower) ||
    isPictureLedge(lower) ||
    isHouseMediaCarcase(lower) ||
    isAvTower(lower) ||
    isPlatformBed(lower) ||
    isBedsideShelf(lower);
  if (
    !climbPrimary &&
    !isAdirondackChair(lower) &&
    (!namesSitChair(lower) || isSeatingLoungeClass(lower)) &&
    weekendMech !== "launcher" &&
    weekendMech !== "pot-hold" &&
    (weekendMech !== "media-hold" || houseMedia) &&
    (kindHint === "closet" || looksLikeFitted(prompt) || houseMedia) &&
    // A garden arch "from paper towel" is still an arch. Weekend forms are not carcases.
    !detectWeekendFamily(prompt)
  ) {
    // Wonky pocket before parseBrief — the original survey is a trapezoid, not a fitted rectangle.
    if (looksLikePocket(prompt)) {
      const pocket = parsePocket(prompt);
      if (pocket) return finishHouse(enforceHonesty(buildPocket(pocket, prompt)), prompt, false, materialOverride);
    }
    const brief = parseBrief(prompt);
    if (brief) return honestHouse(buildFitted(brief, prompt, !!opts.primitiveStandIn, materialOverride), prompt, false, materialOverride, !!opts.primitiveStandIn);
    return finishHouse(enforceHonesty(buildClosetFromPrompt(prompt, size)), prompt, false, materialOverride);
  }

  // Flat-frame template (picture frames) owns its build before the 2D paper layouts.
  if (detectTemplate(prompt) === "flat-frame") {
    const fItem = buildStock(prompt, materialOverride);
    const framed = buildTemplateProject(prompt, fItem, opts, "flat-frame");
    if (framed) return framed;
  }
  // Phase B: prompt-native 2D paper layouts (kids / printable)
  const flatIntent = detectFlatPrompt(prompt);
  if (flatIntent && !formOverride) {
    const item = (materialOverride && getCatalogItem(materialOverride)) || detectMaterial(prompt);
    return enforceWeekendHonesty(withWireNote(buildFlatProject(prompt, item, flatIntent), item));
  }

  if (wantsJobFurniture(prompt, materialOverride)) {
    const job = buildJobFurniture(prompt);
    // Typed or switched plywood / lumber: the same form, every part from that stock.
    const typed = materialOverride ?? (hasExplicitStock(prompt) ? detectMaterial(prompt).id : undefined);
    // A board chair is already built from its typed board.
    if (!typed || !/^(?:plywood|lumber)-/.test(typed) || (/^lumber-1x/.test(job.primaryMaterialId ?? "") && !materialOverride)) return job;
    return { ...job, primaryMaterialId: typed, panels: job.panels.map((p) => ({ ...p, materialId: typed })) };
  }
  const item = buildStock(prompt, materialOverride);
  // Subject-class shape templates (quadruped…) are deterministic: they beat any LLM form override.
  if (detectShapeClass(prompt) && !weekendMech) {
    const shaped = buildShapeProject(prompt, item, opts);
    if (shaped) return shaped;
  }
  const tmpl = detectTemplate(prompt);
  if (tmpl) {
    const built = buildTemplateProject(prompt, item, opts, tmpl);
    if (built) return built;
  }
  const recipe0 = formOverride ?? detectForm(prompt, size);
  let box = defaultSizeFor(recipe0.kind, size, prompt);
  // Size vs stock: a typed size, or a build being stock-switched (stock arrives as an override, the words
  // are unchanged), keeps its size. Only a fresh prompt that names its stock and no size takes a
  // stock-scaled default, so a 2x4 tower stands taller than a popsicle one.
  if (!opts.sizeOverride && !formOverride && !hasExplicitSize(prompt) && hasExplicitStock(prompt) && recipe0.kind === "eiffel") {
    const sid = detectMaterial(prompt).id;
    const k = /^lumber-(?:2x|4x)/.test(sid) ? 3 : /^lumber-1x/.test(sid) ? 2 : 1;
    if (k > 1) box = { width: box.width * k, height: box.height * k, depth: box.depth * k };
  }
  if (opts.sizeOverride) {
    box = {
      width: opts.sizeOverride.width || box.width,
      height: opts.sizeOverride.height || box.height,
      depth: opts.sizeOverride.depth || box.depth,
    };
  }
  // A named landmark keeps its published plan proportions on every untyped axis.
  const aspect = !opts.sizeOverride && !formOverride ? landmarkAspect(prompt) : null;
  if (aspect) box = withAspect(box, prompt, aspect, Math.max(0.5, (toPrimitive(item).width || 1) * 0.55));
  const freeSize = !!opts.sizeOverride || axisLabeled(prompt) || !!aspect;
  const lowerP = prompt.toLowerCase();
  if (!freeSize && /arch|gateway|portal|arbor|arbour|pergola/.test(lowerP) && !formOverride) {
    const H = box.height;
    box = {
      height: H,
      width: Math.max(box.width, Math.min(H * 0.72, 72), 28),
      depth: Math.min(Math.max(box.depth, 12), Math.max(14, H * 0.24)),
    };
  }
  const namedSpan = /golden gate|brooklyn|suspension/.test(lowerP);
  if (!freeSize && /bridge|span|overpass|viaduct/.test(lowerP) && !formOverride && !namedSpan) {
    // A typed span under 24″ is the span. Untyped bridges still start at 24″ (parseSize lifts a blank to 96″).
    const span = box.width < 24 ? Math.max(box.width, 6) : Math.max(box.width, 24);
    box = {
      height: Math.min(Math.max(box.height, 10), Math.max(10, span * 0.32)),
      width: span,
      depth: Math.max(6, Math.min(span * 0.14, 14)),
    };
  }
  // An axis word binds to its axis: a typed axis is never overridden by a form default.
  if (!opts.sizeOverride) box = keepTypedAxes(box, prompt);
  if (scale === "tabletop") {
    const cap = 12;
    const m = Math.max(box.height, box.width, box.depth, 1);
    if (m > cap) {
      const k = cap / m;
      box = { height: box.height * k, width: box.width * k, depth: Math.max(4, box.depth * k) };
    }
  }
  const recipe = formOverride ?? detectForm(prompt, { ...box, free: freeSize, aspectSet: !!aspect });
  const kind = recipe.kind;
  const forceCut = /cut the sticks|cut each stick|cut the stock/.test(lower) || opts.cutStock === true;
  const forceWhole = /don'?t cut|whole sticks|uncut|glue them whole/.test(lower) || opts.cutStock === false;
  const whole = forceCut ? false : forceWhole ? true : isWholeStock(item);
  // A sheet is faces of the typed envelope unless the form is a figure. The bought id stays the sheet.
  const members = memberView(item);
  const formName = stickFurnitureName(prompt, recipe.name);

  // Class anatomy fallback: a pet bed is a low box, a cardboard figure is folded boxes — never a stick lattice.
  const anatomy = formOverride ? null : classAnatomy(prompt, item, kind);
  if (anatomy === "pet-bed") return enforceWeekendHonesty(withWireNote(attachFunction(buildPetBed(prompt, item)), item));
  if (anatomy === "box-figure") return enforceWeekendHonesty(withWireNote(attachFunction(buildBoxFigure(prompt, item, box, recipe.name)), item));
  // An upright figure (robot, person) with no stock typed and only the generic mapped form: the class picks
  // folded cardboard boxes, the easy honest default, and the plan says how to change it.
  const noStockTyped = !materialOverride && isWireStock(detectMaterial(prompt)) && !/\bwire\b/i.test(prompt);
  const cardboard = getCatalogItem("cardboard-corrugated-sheet");
  if (!formOverride && !anatomy && noStockTyped && cardboard && kind === "figure" && /^(?:Robot|Figure)$/.test(recipe.name) && recipe.notes.some((n) => /stock mapped onto the form/.test(n))) {
    const built = buildBoxFigure(prompt, cardboard, box, recipe.name);
    const note = "No material typed, so this builds from cardboard boxes, the easy default. Type a material (plywood, popsicle sticks) to change it.";
    return enforceWeekendHonesty(withWireNote(attachFunction({ ...built, notes: [...built.notes, note] }), cardboard));
  }
  if (wantsUnmatchedSheetShell(item, kind, !!recipe.wholeMembers, recipe.notes) && isDominantLength(box)) {
    const tubed = buildGeneralTubeProject(prompt, item, box, recipe.name);
    if (tubed) return enforceWeekendHonesty(withWireNote(attachFunction(tubed), item));
  }
  if (wantsUnmatchedSheetShell(item, kind, !!recipe.wholeMembers, recipe.notes)) {
    return enforceWeekendHonesty(withWireNote(attachFunction(buildTypedSheetShell(prompt, item, box, recipe.name, !!recipe.unmatched)), item));
  }
  if (wantsContainerBox(prompt, item)) {
    return enforceWeekendHonesty(withWireNote(attachFunction(buildSheetBox(prompt, item, "furniture", box, recipe.name)), item));
  }
  if (wantsSheetBox(prompt, item, kind)) {
    return enforceWeekendHonesty(withWireNote(attachFunction(buildSheetBox(prompt, item, kind, box, recipe.name)), item));
  }

  const weekend = detectWeekendFamily(prompt);
  if (
    weekendUsesLatticeGraph(prompt, kind) &&
    !(formOverride?.strokes && formOverride.strokes.length >= 4)
  ) {
    const eiffelK = kind === "eiffel" || weekend?.override === "eiffel" || /eiffel/.test(lower);
    const latticeAt = (targetHeightIn: number) => {
      const raw = buildLatticeTowerGraph({ targetHeightIn, materialId: item.id, item: members.density, eiffel: eiffelK, platforms: true, grain });
      const finished = finishGraph(raw, members.density, kind, !!opts.includeSpine, grain);
      const topo = pruneTopology(finished.graph, kind, { aggressiveness: kind === "eiffel" ? 0.06 : 0.18 });
      const g = { ...topo.graph, notes: [...topo.graph.notes, topo.note] };
      return finalize(
        attachFunction(projectFromGraph(prompt, members.cut, kind, g, true, finished.offer, opts.joinMethod, undefined, whole, members.section)),
        item,
        box,
        scale,
        members,
      );
    };
    let lat = latticeAt(box.height);
    // Parametric rule (CadQuery / FreeCAD): the typed height is a constraint.
    // Members are drawn on the centreline, so thick stock stands proud and the
    // tower grows. Pull the skeleton in by that overrun. Craft-thin sticks stay
    // on the tuned profile — a popsicle Eiffel is already within an inch.
    const dims = members.density.dims;
    const standOff = dims.diameter ?? Math.min(dims.thickness ?? dims.height ?? dims.width ?? 0, dims.width ?? dims.height ?? 0);
    const over = (lat.overall?.height ?? box.height) - box.height;
    if (over > 1 && (standOff >= 0.7 || freeSize || !eiffelK)) {
      lat = latticeAt(Math.max(6, box.height - over));
    }
    return lat;
  }

  const built = buildFormGraph({ ...recipe, name: formName }, members.density, item.id, { includeSpine: opts.includeSpine, kind, grain });
  const done = finalize(
    attachFunction(
      projectFromGraph(prompt, members.cut, kind, built.graph, !!recipe.historic, built.offer, opts.joinMethod, formName, whole, members.section),
    ),
    item,
    box,
    scale,
    members,
  );
  // An unmatched noun builds a body along its length; it does not claim a class it never matched.
  return recipe.unmatched ? { ...done, kind: "custom", unmatched: true } : done;
}

function buildTemplateProject(
  prompt: string,
  item: CatalogItem,
  opts: { joinMethod?: JoinMethod; sizeOverride?: { width: number; height: number; depth: number }; cutStock?: boolean },
  id: TemplateClassId,
): YardProject | null {
  const lower = prompt.toLowerCase();
  const forceCut = /cut the sticks|cut each stick|cut the stock/.test(lower) || opts.cutStock === true;
  const forceWhole = /don'?t cut|whole sticks|uncut|glue them whole/.test(lower) || opts.cutStock === false;
  const whole = forceCut ? false : forceWhole ? true : isWholeStock(item);
  // Hole / photo / opening sizes are part sizes, not the overall — strip them before reading a typed size.
  const sized = lower.replace(/\d[\d\s\/.x×-]*\s*(?:"|in(?:ch(?:es)?)?)?\s*(?:diameter\s+|dia\.?\s+|round\s+)?(?:entry\s+|entrance\s+)?hole/g, "hole").replace(/(?:for\s+(?:an?\s+)?)?\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?\s*(?:"|in(?:ch(?:es)?)?)?\s*(?:photo|picture|print|pic)/g, "photo");
  const raw = hasExplicitSize(sized) ? parseSize(sized) : undefined;
  const said = (n: number) => (n !== 24 || /\b24\b|\b2\s*-?\s*(?:foot|feet|ft)\b|\btwo\s*-?\s*(?:foot|feet)\b/.test(sized) ? n : undefined);
  const typed = opts.sizeOverride ?? (id === "dollhouse" ? dollhouseTyped(sized) : raw ? { width: said(raw.width), height: said(raw.height), depth: said(raw.depth) } : {});
  const built: TemplateBuild | null = buildTemplate(id, prompt, item, typed, whole);
  if (!built) return null;
  if (built.refused) return { ...emptyProject(), name: built.label, prompt, refused: built.refused, cardNote: built.refused };
  let project: YardProject;
  if (built.segs) {
    const join = (item.preferredJoins && item.preferredJoins[0]) || "glue";
    const nodes: StructureGraph["nodes"] = [];
    const edges: StructureGraph["edges"] = [];
    for (const s of built.segs) {
      const a = createId("n");
      const b = createId("n");
      nodes.push({ id: a, position: s.a, role: "support" }, { id: b, position: s.b, role: "support" });
      edges.push({ id: createId("e"), from: a, to: b, join, role: s.role as StructureGraph["edges"][number]["role"], critical: true, face: s.face });
    }
    const graph: StructureGraph = {
      id: createId("graph"),
      name: built.label,
      envelope: { width: 1, height: 1, depth: 1 },
      materialId: item.id,
      nodes,
      edges,
      assumptions: [],
      notes: [],
      structureClass: "generic",
    };
    project = projectFromGraph(prompt, item, built.kind, graph, false, undefined, opts.joinMethod, built.label, whole);
    // Sheet parts that ride with a stick build (a chipboard backer) keep their own material.
    if (built.panels?.length) project = { ...project, panels: [...project.panels, ...built.panels] };
  } else {
    project = {
      ...emptyProject(),
      name: built.label,
      prompt,
      kind: built.kind,
      panels: built.panels ?? [],
      primaryMaterialId: built.stockId ?? item.id,
      joinMethod: item.category === "cardboard" || built.params?.glueOnly ? "glue" : "screw",
      notes: [],
      assumptions: { load: "light", units: "inches", installMode: "freestanding", wallType: "wood_stud", use: "display" },
    };
  }
  // The overall is the model's own extent: each stick's ends plus its real section (face width across,
  // thickness along the face normal), so the size, the notes and the model are one number.
  const xs: number[] = [];
  const ys: number[] = [];
  const zs: number[] = [];
  const prim = toPrimitive(item);
  const roundStock = item.formFactor === "dowel" || item.formFactor === "tube" || item.formFactor === "pipe";
  for (const i of project.instances) {
    if (!i.from || !i.to) continue;
    const locked = fixedProfile(item);
    const fw = locked ? locked[0] : Math.max(i.section?.width ?? prim.width, 0.1);
    const ft = locked ? locked[1] : Math.max(i.section?.height ?? (roundStock ? prim.width : prim.height), 0.05);
    const d = [i.to.x - i.from.x, i.to.y - i.from.y, i.to.z - i.from.z];
    const dl = Math.hypot(d[0], d[1], d[2]) || 1;
    const u = d.map((c) => c / dl);
    const n = i.face ? [i.face.x, i.face.y, i.face.z] : null;
    const across = n ? [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]] : null;
    const half = [0, 1, 2].map((k) =>
      n && across && Math.hypot(...across) > 0.5
        ? (Math.abs(across[k]) * fw + Math.abs(n[k]) * ft) / 2
        : (Math.sqrt(Math.max(0, 1 - u[k] * u[k])) * Math.max(fw, ft)) / 2,
    );
    for (const q of [i.from, i.to]) {
      xs.push(q.x - half[0], q.x + half[0]);
      ys.push(q.y - half[1], q.y + half[1]);
      zs.push(q.z - half[2], q.z + half[2]);
    }
  }
  for (const p of project.panels) {
    xs.push(p.position.x, p.position.x + p.size.width);
    ys.push(p.position.y, p.position.y + p.size.height);
    zs.push(p.position.z, p.position.z + p.size.depth);
  }
  const r16 = (n: number) => Math.round(n * 16) / 16;
  const overall = {
    width: r16(Math.max(...xs) - Math.min(...xs)),
    height: r16(Math.max(...ys) - Math.min(0, ...ys)),
    depth: r16(Math.max(...zs) - Math.min(...zs)),
  };
  const counts = new Map<string, number>();
  for (const i of project.instances) if (i.role) counts.set(i.role, (counts.get(i.role) ?? 0) + 1);
  for (const p of project.panels) {
    const n = /wall/i.test(p.name) ? "wall" : /roof/i.test(p.name) ? "roof" : p.name.toLowerCase().split(" ").pop()!;
    counts.set(n, (counts.get(n) ?? 0) + 1);
  }
  project = {
    ...project,
    name: built.label,
    overall,
    ...(built.sized ? { sizedByBuilder: true } : {}),
    shape: {
      classId: built.classId,
      subject: built.subject,
      pose: "stand",
      bodyLength: 0,
      parts: [...counts].map(([name, count]) => ({ name: name as never, count })),
      params: built.params,
    },
    notes: [...built.notes, ...project.notes.filter((n) => !/^Form:|^Proportions from/.test(n))],
  };
  return enforceWeekendHonesty(withWireNote(project, item));
}

/**
 * Parts-block build: exact pieces (a disc is a disc, a strip its own width), mixed stocks per piece
 * (axles, wood balls, closet rod), and sheet cutouts as panels. Box figures in thin stock stay humanoid.
 */
function buildBlocksProject(
  prompt: string,
  item: CatalogItem,
  opts: { joinMethod?: JoinMethod; sizeOverride?: { width: number; height: number; depth: number } },
): YardProject | null {
  const subject = detectBlockSubject(prompt);
  if (!subject) return null;
  if (subject.figure === "box" && blockKit(item).kind !== "lumber") return null;
  // Sheet stock builds a closed form as faces of the typed envelope unless the prompt names member features that need the parts-block recipe. A castle is its towers.
  const sheetish = item.formFactor === "sheet" || item.category === "cardboard" || item.category === "sheet_goods";
  const namesMembers = /\b(castles?|towers?|drawbridge|battlements?|keep|turrets?)\b/.test(prompt.toLowerCase());
  if (sheetish && subject.blocks.includes("towers") && !namesMembers) return null;
  const span = opts.sizeOverride ? null : typedSpan(stripStockSizes(prompt));
  const built = buildBlocks(prompt, item, { ...shapeTyped(stripStockSizes(prompt), opts.sizeOverride), ...(span ? { width: span } : {}) });
  if (!built) return null;
  const stockItem = getCatalogItem(built.stockId) ?? item;
  const instances: YardInstance[] = built.pieces.map((p) => {
    const it = getCatalogItem(p.stock);
    const cyl = !p.section && !!it && (it.formFactor === "dowel" || it.formFactor === "tube" || it.formFactor === "pipe");
    const rot = rotationForDirection(p.a, p.b, cyl);
    return {
      id: createId("i"),
      catalogId: p.stock,
      position: { x: (p.a.x + p.b.x) / 2, y: (p.a.y + p.b.y) / 2, z: (p.a.z + p.b.z) / 2 },
      rotation: { x: rot[0], y: rot[1], z: rot[2] },
      ...(p.cut != null ? { cutLength: p.cut } : {}),
      role: p.role,
      join: stockItem.preferredJoins?.[0] ?? "glue",
      from: p.a,
      to: p.b,
      ...(p.face ? { face: p.face } : {}),
      ...(p.section ? { section: p.section } : {}),
      ...(p.round ? { round: p.round } : {}),
    };
  });
  const stats = analyzePieces(instances, stockItem, { full: true });
  const joinMethod = opts.joinMethod ?? (stockItem.category === "cardboard" ? "glue" : stockItem.preferredJoins?.[0]);
  let project: YardProject = instances.length
    ? toProject(prompt, stockItem, built.kind, instances, [], false, { buildStats: stats, joinMethod, name: built.label })
    : {
        ...emptyProject(),
        name: built.label,
        prompt,
        kind: built.kind,
        panels: [],
        primaryMaterialId: stockItem.id,
        joinMethod: stockItem.category === "cardboard" ? "glue" : "screw",
        notes: [],
        assumptions: { load: "light", units: "inches", installMode: "freestanding", wallType: "wood_stud", use: "display" },
      };
  if (built.panels.length) project = { ...project, panels: [...project.panels, ...built.panels] };
  const bb = pieceBounds(built);
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const counts = new Map<string, number>();
  for (const i of project.instances) if (i.role) counts.set(i.role, (counts.get(i.role) ?? 0) + 1);
  for (const p of project.panels) counts.set(p.name.toLowerCase(), (counts.get(p.name.toLowerCase()) ?? 0) + 1);
  const connected = stats.components <= 1 && stats.loose === 0;
  project = {
    ...project,
    name: built.label,
    primaryMaterialId: stockItem.id,
    overall: { width: r1(bb.max.x - bb.min.x), height: r1(bb.max.y), depth: r1(bb.max.z - bb.min.z) },
    shape: {
      classId: "blocks",
      subject: built.subject.subject,
      pose: "stand",
      bodyLength: 0,
      parts: [...counts].map(([name, count]) => ({ name: name as never, count })),
      params: { ...built.params, blocks: built.subject.blocks.join("+") as never },
    },
    notes: [
      ...built.notes,
      ...(instances.length ? [connected ? `Every piece touches another: ${stats.joints} glue joints.` : `Built in ${stats.components} groups: glue each group to the next where they touch.`] : []),
    ],
  };
  return enforceWeekendHonesty(withWireNote(project, stockItem));
}

/** Typed size for a shape template: "tall/high" is height; any other typed size is the length. */
function shapeTyped(prompt: string, sizeOverride?: { width: number; height: number; depth: number }): { length?: number; height?: number } {
  if (sizeOverride) return { length: sizeOverride.width };
  const said = typedSizeIn(prompt);
  if (said.height) return { height: said.height };
  if (said.length) return { length: said.length };
  if (!hasExplicitSize(prompt)) return {};
  const lower = prompt.toLowerCase();
  const s = parseSize(lower);
  if (/tall|high\b|height/.test(lower)) return { height: s.height };
  if (/long|length/.test(lower)) return { length: Math.max(s.width, s.height) };
  return { length: s.height !== 24 ? s.height : s.width };
}

function buildShapeProject(
  prompt: string,
  item: CatalogItem,
  opts: { joinMethod?: JoinMethod; scale?: BuildScale; sizeOverride?: { width: number; height: number; depth: number }; cutStock?: boolean },
): YardProject | null {
  const lower = prompt.toLowerCase();
  const forceCut = /cut the sticks|cut each stick|cut the stock/.test(lower) || opts.cutStock === true;
  const forceWhole = /don'?t cut|whole sticks|uncut|glue them whole/.test(lower) || opts.cutStock === false;
  const whole = forceCut ? false : forceWhole ? true : isWholeStock(item);
  let typed = shapeTyped(prompt, opts.sizeOverride);
  if (opts.scale === "tabletop" && !typed.length && !typed.height) typed = { length: 12 };
  const use = detectShapeClass(prompt)?.profile.use;
  if (use && !typed.length && !typed.height) typed = { ...USE_DEFAULT_SIZE[use] };
  const built = materializeShape(prompt, item, whole, typed);
  if (!built) return null;
  const shape = shapeSummary(built.model);
  const name = built.model.label;
  let project: YardProject;
  if (built.graph) {
    project = projectFromGraph(prompt, item, "figure", built.graph, false, undefined, opts.joinMethod, name, whole);
    // A ridden rocker's handle bar is its own stock (a rounded 2x2), so Buy and the bench show it.
    if (project.instances.some((i) => i.role === "handle") && getCatalogItem(RIDE_HANDLE_STOCK)) {
      const hs = getCatalogItem(RIDE_HANDLE_STOCK)!;
      project = { ...project, instances: project.instances.map((i) => (i.role === "handle" ? { ...i, catalogId: hs.id, cutLength: i.cutLength ?? Math.round(Math.hypot(i.to!.x - i.from!.x, i.to!.y - i.from!.y, i.to!.z - i.from!.z) * 8) / 8 } : i)) };
    }
  } else {
    project = {
      ...emptyProject(),
      name,
      prompt,
      kind: "figure",
      panels: built.panels ?? [],
      primaryMaterialId: item.id,
      joinMethod: "screw",
      notes: [],
      assumptions: { load: "light", units: "inches", installMode: "freestanding", wallType: "wood_stud", use: "display" },
    };
  }
  project = {
    ...project,
    name,
    overall: built.overall,
    shape,
    notes: [...built.notes, ...project.notes.filter((n) => !/^Form:|^Proportions from/.test(n))],
  };
  return enforceWeekendHonesty(withWireNote(project, item));
}

function finalize(
  project: YardProject,
  item: CatalogItem,
  box: { width: number; height: number; depth: number },
  scale: BuildScale,
  members?: MemberView,
): YardProject {
  const notes = [...project.notes];
  if (scale === "tabletop") {
    notes.unshift(`Tabletop scale — about ${box.height.toFixed(0)}" high. Weekend / Full on the bench grow it.`);
  } else if (scale === "weekend") {
    notes.unshift("Weekend density — coarser than Full, still the same form.");
  }
  const prompt = project.prompt ?? "";
  if (detectWeekendMech(prompt) === "launcher" && isLauncherRamp(prompt)) {
    const rampLen = launcherRampLengthIn(prompt);
    const lenTalk = rampLen != null ? `${rampLen}" run` : "typed run length";
    notes.unshift(
      /(?:paper\s*)?plane/.test(prompt.toLowerCase())
        ? `Soft-launch plane ramp ${lenTalk} — side guides + floor ties; paper plane leaves free (not glued on).`
        : `Soft-launch trough channel ${lenTalk} — side guides + floor ties; free projectile leaves the ramp; marble leaves free (not glued on).`,
    );
  }
  if (detectWeekendMech(prompt) === "climb" && isClimbStepStool(prompt)) {
    const rr = climbRiseRun(prompt);
    const n = Math.max(1, climbStepCount(prompt));
    const riseRun = rr != null ? `${rr.rise}" rise × ${rr.run}" run` : "typed rise × run";
    const who = /\badult\b|adult\s+stands|adult\s+tread/.test(prompt.toLowerCase())
      ? "adult stands"
      : "kid stands";
    notes.unshift(
      n >= 2
        ? `${n} weight-bearing human steps (each ${riseRun}) — ${who} on the top tread.`
        : `Weight-bearing climb step at ${riseRun} — ${who} on the tread.`,
    );
    if (wantsClimbHandrail(prompt)) {
      notes.unshift(
        "Handrail — posts rise above the top tread with a grip you hold while climbing; not decorative junk.",
      );
    }
  }
  if (wantsMediaTipHold(prompt)) {
    const tipTalk = mediaTipTalk(prompt);
    const held = mediaHoldHeldLabel(prompt);
    const printTalk = /8\s*[×x]\s*10/.test(prompt) ? "8×10 " : "";
    notes.unshift(
      `Tipped lean at ${tipTalk} with a front lip — holds a real ${printTalk}${held}, never a flat decal.`,
    );
  }
  const pl = prompt.toLowerCase();
  if (isPorchSwingFrame(pl)) {
    notes.unshift(
      `Porch swing frame for a hanging seat, with clear swing room at the typed frame size.`,
    );
  }
  if (isAdirondackChair(pl)) {
    const seatHay = pl.replace(/\b\d\s*[x×]\s*\d+\b/g, " ");
    const seatM = seatHay.match(/(\d+(?:\.\d+)?)\s*(?:in|inch|inches|["″'])?\s*seat\s*height|seat\s*height[^\d]{0,16}(\d+(?:\.\d+)?)/);
    const seat = seatM ? seatM[1] || seatM[2] : null;
    notes.unshift(
      seat
        ? `Adirondack chair with ${seat}" seat height — outdoor seat family.`
        : `Adirondack chair — outdoor seat family.`,
    );
  }
  if (isLoungeChair(pl)) {
    notes.unshift(
      `Lounge chair — sit anatomy (seat + back + legs/frame); honor typed seat height and seat depth. Never Yard House wire.`,
    );
  }
  if (isRockingChair(pl)) {
    notes.unshift(
      `Rocking chair — curved rocker rails under the legs (not skis/sled). Honor typed seat height. Never Yard House wire.`,
    );
  }
  if (isOttoman(pl)) {
    notes.unshift(
      `Ottoman — solid top, square when the width and depth typed are equal, at the typed height.`,
    );
  }
  let next = notes === project.notes ? project : { ...project, notes };
  const sheetFigure = next.kind === "figure" && /sheet|cardboard/.test(item.id);
  if (members?.note && !sheetFigure && !next.notes.includes(members.note)) {
    next = { ...next, notes: [members.note, ...next.notes] };
  }
  if (sheetFigure && next.instances.length > 16) {
    next = {
      ...next,
      instances: next.instances.slice(0, 12),
      notes: ["A sheet figure stays a few faces, not a stack of battens.", ...next.notes.filter((n) => !/Ripped into/.test(n))],
    };
  }
  if (next.instances.length === 0 && next.panels.length === 0) {
    next = neverEmpty(next, item, box);
  }
  if (
    /table|desk|workbench|picnic/.test(next.prompt.toLowerCase()) &&
    !/chair|stool|planter/.test(next.prompt.toLowerCase()) &&
    next.instances.length &&
    !next.panels.length &&
    (item.category === "lumber" || item.formFactor === "board")
  ) {
    next = withTableTop(next, item, box);
  }
  if (
    /table|desk|workbench|picnic/.test(next.prompt.toLowerCase()) &&
    !/chair|stool|planter/.test(next.prompt.toLowerCase()) &&
    next.instances.length &&
    !next.panels.length &&
    item.formFactor === "block"
  ) {
    next = withBrickDeck(next, item);
  }
  return enforceWeekendHonesty(withWireNote(next, item));
}

const KEEP_FORM = new Set([
  "eiffel",
  "lattice",
  "tower",
  "arch",
  "bridge",
  "ladder",
  "frame",
  "figure",
  "furniture",
  "vehicle",
  "vessel",
  "plant",
  "wall",
  "dome",
  "pyramid",
  "custom",
]);

/** A stick-built table/desk/workbench keeps the noun the person typed. */
function stickFurnitureName(prompt: string, recipeName: string): string {
  if (recipeName !== "Table") return recipeName;
  const stem = identityTitleStem(prompt.toLowerCase());
  if (stem && /desk|table|workbench|vanity/i.test(stem)) return stem;
  if (/\bdesk\b/.test(prompt.toLowerCase())) return "Desk";
  if (/\bworkbench\b/.test(prompt.toLowerCase())) return "Workbench";
  return recipeName;
}

function neverEmpty(project: YardProject, item: CatalogItem, box: { width: number; height: number; depth: number }): YardProject {
  const view = memberView(item);
  const assumed = `I don't have a dedicated ${project.name} recipe in ${item.name} yet. This is a close frame. Assumed ${box.width.toFixed(0)}" × ${box.depth.toFixed(0)}" × ${box.height.toFixed(0)}".`;
  if (KEEP_FORM.has(project.kind)) {
    const recipe = detectForm(project.prompt, { ...box, height: Math.max(box.height, 16), width: Math.max(box.width, 16) });
    const built = buildFormGraph(
      { ...recipe, ops: recipe.ops.length ? recipe.ops : [{ op: "box", x: 0, y: box.height / 2, z: 0, w: box.width, h: box.height, d: box.depth, role: "leg" }] },
      view.density,
      item.id,
      { kind: project.kind },
    );
    const retry = projectFromGraph(
      project.prompt,
      view.cut,
      project.kind,
      built.graph,
      false,
      built.offer,
      project.joinMethod,
      project.name,
      isWholeStock(item),
      view.section,
    );
    if (retry.instances.length) {
      return {
        ...retry,
        name: project.name,
        kind: project.kind,
        notes: [view.note ?? assumed, ...retry.notes],
      };
    }
    return {
      ...project,
      notes: [view.note ?? assumed, "Nothing I could place stayed above the stock's minimum length. Name a size or a different stock."],
    };
  }
  if (item.formFactor === "sheet" || item.category === "cardboard" || item.category === "sheet_goods") {
    const shell = buildSheetBox(project.prompt, item, project.kind === "castle" ? "castle" : "house", box, project.name);
    return { ...shell, notes: [assumed, ...shell.notes] };
  }
  const recipe = detectForm(project.prompt, { ...box, height: Math.max(box.height, 16), width: Math.max(box.width, 16) });
  const built = buildFormGraph(
    { ...recipe, ops: recipe.ops.length ? recipe.ops : [{ op: "box", x: 0, y: box.height / 2, z: 0, w: box.width, h: box.height, d: box.depth, role: "leg" }] },
    item,
    item.id,
    { kind: project.kind },
  );
  const retry = projectFromGraph(project.prompt, item, project.kind, built.graph, false, built.offer, project.joinMethod, project.name);
  if (retry.instances.length) {
    return { ...retry, notes: [assumed, ...retry.notes] };
  }
  return {
    ...project,
    notes: [assumed, "Nothing I could place stayed above the stock's minimum length. Name a size or a thinner stock."],
  };
}

function withTableTop(project: YardProject, item: CatalogItem, box: { width: number; height: number; depth: number }): YardProject {
  const sheet = getCatalogItem("plywood-3-4-4x8") ?? item;
  const thick = sheet.dims.thickness ?? 0.75;
  const ys = project.instances.map((i) => (i.to && i.from ? Math.max(i.from.y, i.to.y) : i.position.y));
  const y = Math.max(...ys, box.height);
  return {
    ...project,
    panels: [
      ...project.panels,
      {
        id: createId("top"),
        type: "top",
        name: "Top",
        position: { x: -box.width / 2, y, z: -box.depth / 2 },
        size: { width: box.width, height: thick, depth: box.depth },
        materialId: sheet.id,
      },
    ],
    notes: [...project.notes, `Top: ${sheet.name} over the ${item.name} frame.`],
  };
}

/** Tile a block stock (Lego) across the top of a table, desk, or workbench. */
function withBrickDeck(project: YardProject, item: CatalogItem): YardProject {
  const prim = toPrimitive(item);
  const L = Math.max(0.4, prim.length);
  const W = Math.max(0.3, prim.width);
  const H = Math.max(0.2, prim.height);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let railY = 0;
  for (const inst of project.instances) {
    const pts = inst.from && inst.to ? [inst.from, inst.to] : [inst.position];
    for (const p of pts) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
      railY = Math.max(railY, p.y);
    }
  }
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;
  if (!(spanX > 1 && spanZ > 1)) return project;
  let pitchX = L + 0.06;
  let pitchZ = W + 0.06;
  let nx = Math.max(1, Math.floor((spanX + 0.01) / pitchX));
  let nz = Math.max(1, Math.floor((spanZ + 0.01) / pitchZ));
  while (nx * nz > 1100 && pitchZ < spanZ) {
    pitchZ += W;
    nz = Math.max(1, Math.floor((spanZ + 0.01) / pitchZ));
  }
  while (nx * nz > 1100 && pitchX < spanX) {
    pitchX += L;
    nx = Math.max(1, Math.floor((spanX + 0.01) / pitchX));
  }
  const y = railY + H;
  const x0 = (minX + maxX) / 2 - ((nx - 1) * pitchX) / 2;
  const z0 = (minZ + maxZ) / 2 - ((nz - 1) * pitchZ) / 2;
  const deck: YardInstance[] = [];
  for (let i = 0; i < nx; i++) {
    for (let k = 0; k < nz; k++) {
      const x = x0 + i * pitchX;
      const z = z0 + k * pitchZ;
      deck.push({
        id: createId("brk"),
        catalogId: item.id,
        position: { x, y, z },
        rotation: { x: 0, y: 0, z: 0 },
        role: "deck",
        from: { x: x - L / 2, y, z },
        to: { x: x + L / 2, y, z },
      });
    }
  }
  const crown = y + H / 2;
  return {
    ...project,
    instances: [...project.instances, ...deck],
    overall: {
      ...project.overall,
      width: Math.max(project.overall.width, Math.round(spanX * 10) / 10),
      depth: Math.max(project.overall.depth, Math.round(spanZ * 10) / 10),
      height: Math.max(project.overall.height, Math.round(crown * 10) / 10),
    },
    notes: [...project.notes, `Top: ${deck.length} ${item.name}s pressed on over the frame.`],
  };
}

function projectFromGraph(
  prompt: string,
  item: CatalogItem,
  kind: StructureKind,
  graph: import("./structureGraph").StructureGraph,
  historic: boolean,
  offer?: YardProject["supportOffer"],
  joinMethod?: JoinMethod,
  displayName?: string,
  whole?: boolean,
  section?: { width: number; height: number } | null,
): YardProject {
  const mapped = graphToInstances(graph, item, joinMethod, { whole });
  const joinUsed = joinMethod || item.preferredJoins?.[0] || "glue";
  const profile = fixedProfile(item);
  const instances: YardInstance[] = mapped.instances.map((g) => ({
    id: g.id,
    catalogId: g.catalogId,
    position: { x: g.position[0], y: g.position[1], z: g.position[2] },
    rotation: { x: g.rotation[0], y: g.rotation[1], z: g.rotation[2] },
    cutLength: g.cutLength,
    role: g.role,
    join: g.join,
    from: g.from ? { x: g.from[0], y: g.from[1], z: g.from[2] } : undefined,
    to: g.to ? { x: g.to[0], y: g.to[1], z: g.to[2] } : undefined,
    ...(g.face ? { face: { x: g.face[0], y: g.face[1], z: g.face[2] } } : {}),
    ...(section && !profile ? { section } : {}),
  }));
  const stats = analyzePieces(instances, item);
  const useWhole = whole ?? isWholeStock(item);
  const notes = [
    ...graph.notes,
    ...graph.assumptions,
    mapped.spliceCount > 0
      ? useWhole
        ? `${mapped.spliceCount} overlaps — full ${item.name}s lap at the joint. Glue both faces. Do not cut.`
        : `${mapped.spliceCount} lap splice(s) where members exceed stock — overlap the joint, then glue`
      : useWhole
        ? `Full ${item.name}s from the pack. Glue them as they come. Do not cut.`
        : "No splices — each member fits in one stock piece",
    `Joins: ${mapped.joinSummary.join(", ") || joinUsed}`,
    stats.components <= 1 && stats.loose === 0
      ? `Every piece touches another: ${stats.joints} glue joints.`
      : `${stats.joints} glue joints; ${stats.loose} piece${stats.loose === 1 ? "" : "s"} still loose in ${stats.components} group${stats.components === 1 ? "" : "s"}: glue each group to the next where they touch.`,
    "Frame first, then support, then brace. The frame will fail without bracing.",
  ];
  if (offer?.needed && !offer.included) notes.push(offer.reason);
  if (offer?.included) notes.push("Internal spine included at your request.");
  return toProject(prompt, item, kind, instances, notes, historic, {
    supportOffer: offer,
    buildStats: stats,
    joinMethod: joinMethod ?? item.preferredJoins?.[0],
    name: displayName,
  });
}

const CRAFT_STOCK = /popsicle|chipboard|cardboard|straw/;
const LOADED = /step stool|stool|bench|chair|climb|sit|shelf|rack|outdoor|porch|deck|planter/;
const HOLDS: Record<string, string> = {
  stool: "2x4 and 3/4 plywood",
  bench: "2x4 and 3/4 plywood",
  chair: "2x4 and 3/4 plywood",
  shelf: "3/4 plywood",
  planter: "cedar 1x and exterior screws",
};

/** Craft stock that is asked to carry a person or live outside is a display model. */
function craftDisplay(project: YardProject, prompt: string): YardProject {
  const item = getCatalogItem(project.primaryMaterialId);
  const stock = `${item?.name ?? ""} ${item?.id ?? ""} ${prompt}`.toLowerCase();
  if (!CRAFT_STOCK.test(stock) || !LOADED.test(prompt.toLowerCase())) return project;
  if ((project.notes ?? []).some((note) => note.startsWith("This is a display model") || note.startsWith("This is a display piece"))) return project;
  const lower = prompt.toLowerCase();
  const hold = /planter|outdoor|porch/.test(lower) ? HOLDS.planter : /shelf|rack/.test(lower) ? HOLDS.shelf : HOLDS.stool;
  const holdStockId = /planter|outdoor|porch/.test(lower) ? "lumber-1x4-8" : /shelf|rack/.test(lower) ? "plywood-3-4-4x8" : "lumber-2x4-8";
  const line = `This is a display model in ${item?.name ?? "craft stock"}. A piece that holds needs ${hold}. Switch the stock to that.`;
  return { ...project, holdStockId, notes: [line, ...(project.notes ?? [])] };
}

/** A pipe birdhouse joins like pipe. Notes do not borrow stick walls or wood screws. */
function pipeHouse(project: YardProject, prompt: string): YardProject {
  if (!/birdhouse|bird house/.test(prompt.toLowerCase())) return project;
  const item = getCatalogItem(project.primaryMaterialId);
  if (!/pvc|pipe/i.test(`${item?.name ?? ""} ${item?.id ?? ""}`)) return project;
  const notes = [
    `Birdhouse in ${item?.name ?? "PVC"}. Join with solvent cement. No wood screws.`,
    ...(project.notes ?? []).filter((note) => !/popsicle|flat stick|wood screw/i.test(note)),
  ];
  return { ...project, notes };
}

/** True when the longest typed axis is more than twice the next. Unmatched sheet stock then builds a tube, not a closed rectangular shell. */
function isDominantLength(size: { width: number; height: number; depth: number }): boolean {
  const dims = [size.width, size.height, size.depth].sort((a, b) => b - a);
  return dims[0] >= 2 * dims[1] && dims[0] > 6;
}

/** A long unmatched sheet noun is a tube of that length. Diameter comes from the next axis. Uses the existing tube block. */
function buildGeneralTubeProject(
  prompt: string,
  item: CatalogItem,
  size: { width: number; height: number; depth: number },
  name: string,
): YardProject | null {
  const typedL = typedAxisNumber(prompt, "length");
  const dims = [size.width, size.height, size.depth].sort((a, b) => b - a);
  const L = typedL != null ? typedL : dims[0];
  const d = Math.max(dims[1], 2);
  // Route through the rocket tube block built to the typed length, then lay it along the long axis.
  const rocketPrompt = `rocket ${L} inches tall`;
  const built = buildBlocks(rocketPrompt, item, { height: L });
  if (!built) return null;
  const stockItem = getCatalogItem(built.stockId) ?? item;
  // Lay the upright tube along the typed length (width). Rocket builds along Y from 0 to L.
  const lay = (pt: { x: number; y: number; z: number }) => ({ x: pt.y - L / 2, y: pt.x, z: pt.z });
  const instances: YardInstance[] = built.pieces.map((p) => {
    const it = getCatalogItem(p.stock);
    const cyl = !p.section && !!it && (it.formFactor === "dowel" || it.formFactor === "tube" || it.formFactor === "pipe");
    const a = lay(p.a);
    const b = lay(p.b);
    const rot = rotationForDirection(a, b, cyl);
    return {
      id: createId("i"),
      catalogId: p.stock,
      position: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 },
      rotation: { x: rot[0], y: rot[1], z: rot[2] },
      ...(p.cut != null ? { cutLength: p.cut } : {}),
      role: p.role,
      join: stockItem.preferredJoins?.[0] ?? "glue",
      from: a,
      to: b,
      ...(p.face ? { face: p.face } : {}),
      ...(p.section ? { section: p.section } : {}),
      ...(p.round ? { round: p.round } : {}),
    };
  });
  const stats = analyzePieces(instances, stockItem, { full: true });
  const joinMethod = stockItem.category === "cardboard" ? "glue" : stockItem.preferredJoins?.[0] ?? "glue";
  let project: YardProject = instances.length
    ? toProject(prompt, stockItem, "custom", instances, [], false, { buildStats: stats, joinMethod, name })
    : {
        ...emptyProject(),
        name,
        prompt,
        kind: "custom",
        panels: [],
        primaryMaterialId: stockItem.id,
        joinMethod,
        notes: [],
        assumptions: { load: "light", units: "inches", installMode: "freestanding", wallType: "wood_stud", use: "display" },
      };
  if (built.panels.length) project = { ...project, panels: [...project.panels, ...built.panels] };
  const laidPieces = built.pieces.map((p) => ({ ...p, a: lay(p.a), b: lay(p.b) }));
  const bb = pieceBounds({ ...built, pieces: laidPieces });
  const r1 = (n: number) => Math.round(n * 10) / 10;
  project = {
    ...project,
    name,
    overall: { width: r1(bb.max.x - bb.min.x), height: r1(Math.max(0, bb.max.y - bb.min.y)), depth: r1(bb.max.z - bb.min.z) },
    notes: [
      `${name} is a tube ${inchFrac(L)}" long, about ${inchFrac(d)}" across. It lies along its length.`,
      "Sheet stock: score long strips, roll them into the body, and tape the seam inside and out.",
      ...(built.notes.filter((n) => !/rocket/i.test(n))),
    ],
    unmatched: true,
  };
  return project;
}

// FORM_NEUTRAL (words that set size, style, room or stock, never the object) lives in genericBox.ts.

// Row 51: READ_MODIFIER (builderName.ts) lists the words that never say which object it is.
const FITTED_CARCASE_NOUN = /^(?:cabinet|organizer|organiser|shelves|shelving|unit|system)$/;
const SIZE_CUE = /\b(?:about\s+)?(?:knee|waist|hip|chest|shoulder|eye)[\s-]+(?:high|height|tall)\b|\bas\s+(?:wide|long|big)\s+as\s+an?\s+(?:twin|full|queen|king)(?:\s+size)?\s+(?:bed|mattress)\b|\b(?:a\s+)?(?:full|whole|half)\s+sheet\s+of\s+plywood\b/g;
/** Two words for one object: a "rocket ship" is the rocket. */
const SAME_OBJECT = /\b(rocket)\s+ship\b/g;
/** A top or stock named in two words ("butcher block island") is the stock, never the object. */
const STOCK_PHRASE = /\bbutcher[\s-]+block\b/g;
/** Common misspellings of a builder's own name. */
const SPELLING: [RegExp, string][] = [[/\banderson\b/g, "andersen"]];
/**
 * A build lifted into real stock states the height its parts reach: a stand-in sized for sticks, rebuilt in ¾" boards,
 * can stand a board's thickness taller than the size it was given (the stated size is the parts' envelope).
 */
function withinStatedHeight(p: YardProject): YardProject {
  const over = partsAboveStatedHeight(p);
  if (!over.length || p.pocket?.unit) return p;
  return { ...p, overall: { ...p.overall, height: p.overall.height + Math.max(...over.map((o) => o.over)) } };
}

const STORAGE_PROGRAM = /^(?:closet|pantry|wardrobe|bookcase|storage|linen)$/;

const singular = (w: string) => w.replace(/(?<!s)s$/, "");
/** Words that end a noun phrase without naming its object: a style, place, stock or read word, or the structure of the object before it ("dog bed frame"). */
const TRAILING_NOT_HEAD = /^(?:made|built|frame|base|set|kit|thing|something|stuff)$/;
/** Where a noun phrase ends: a number, a spelled-out count ("two rods"), a size word ("dia 18"), a place word ("between studs"), a feature ("no doors", "with a stool"), a verb ("holds", "has", "to"), a bracket or a quote. */
const PHRASE_END = /[\d(),;:"“”]|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|pair|both|dia|diameter|radius|wide|tall|high|deep|long|thick|between|beside|next|under|over|above|below|behind|inside|near|against|along|around|across|at|into|onto|no|with|without|plus|and|or|w|holds?|fits?|seats?|sleeps?|stores?|has|that|which|to)\b/;
const FEATURE_HEAD = /^(?:shel(?:f|ve)|door|drawer|front)$/;
/** Form words: what shape of furniture, not which object ("vanity table", "nightstand unit"). */
const FORM_HEAD = /^(?:table|stand|unit|piece)$/;
/** Nouns any storage carcase answers to ("closet organizer", "over-toilet shelf", ‘wine rack cabinet’). */
const STORAGE_NOUN = /^(?:cabinet|organizer|organiser|shel(?:f|ves)|shelving|unit|system|rack|cubb(?:y|ie)|bin|caddy|holder)$/;

/**
 * The noun phrase as words, read the way ignoredTypedWords reads it: cut where it ends (PHRASE_END), one object for a
 * two-word name ("rocket ship"), and trailing words that never name the object dropped (‘spice rack wall mounted’).
 */
function nounPhraseWords(prompt: string): string[] {
  const ws = headPhrase(prompt).split(PHRASE_END)[0].replace(SAME_OBJECT, "$1").replace(STOCK_PHRASE, " ").split(/[^a-z]+/).filter((w) => w.length > 2 && !STOP.test(w)).map(singular);
  // A carcase feature word (shelf, doors, drawers) is neutral inside a phrase but names the object when it ends one.
  while (ws.length > 1 && ((FORM_NEUTRAL.test(ws[ws.length - 1]) && !FEATURE_HEAD.test(ws[ws.length - 1])) || READ_MODIFIER.test(ws[ws.length - 1]) || TRAILING_NOT_HEAD.test(ws[ws.length - 1]))) ws.pop();
  return ws;
}

/** Every word a build owns: its name, its kind and its fitted program and family ("Linen" is a closet). */
const ownWords = (p: YardProject) => `${p.name ?? ""} ${p.kind} ${p.fitted?.program ?? ""} ${p.fitted?.family ?? ""}`.toLowerCase().replace(/\d[\d\s./'"″′×x-]*/g, " ").split(/[^a-z]+/).filter((w) => w.length > 2).map(singular);

const VERB_AFTER_SUBJECT_SRC = String.raw`\b([a-z]+s)\s+(?:the|a|an|its|their|his|her|my|our|by|on|in|against|along|under|over|near|at|into|onto|beside|behind|next|across|around|up|down|from|flat|upright)\b`;
const VERB_AFTER_SUBJECT = new RegExp(VERB_AFTER_SUBJECT_SRC, "i");
const VERB_AFTER_SUBJECT_G = new RegExp(VERB_AFTER_SUBJECT_SRC, "gi");

/**
 * 5a (class by head noun): the words before the typed head noun that the build is named for. "Desk" for "desk
 * organizer", "Deck" for "outdoor deck storage box": a modifier picked the class, not the object. None when the build
 * owns the head noun (name, kind or fitted program), when a storage carcase named for its room or its contents
 * answers to a storage noun ("closet organizer", "over-toilet shelf", ‘wine rack cabinet’), or when a fitted piece of
 * furniture answers to a form word ("vanity table").
 */
export function modifierNamedWords(prompt: string, p: YardProject): string[] {
  const ws = nounPhraseWords(prompt);
  const head = ws[ws.length - 1];
  if (!head || ws.length < 2) return [];
  const modifiers = ws.slice(0, -1);
  const name = (p.name ?? "").toLowerCase().replace(/\d[\d\s./'"″′×x-]*/g, " ").split(/[^a-z]+/).filter((w) => w.length > 2).map(singular);
  if (!name.length || ownWords(p).includes(head) || !modifiers.includes(name[name.length - 1])) return [];
  // A word that reads as the verb of a sentence about the object ("bench sits by the door", "bookcase leans against
  // the wall", "wagon lies along its axis") is not its head noun: an -s word followed by a place word or an article
  // ends the noun phrase, and the build named for the word before it stays.
  if (VERB_AFTER_SUBJECT.test(prompt) && [...prompt.toLowerCase().matchAll(VERB_AFTER_SUBJECT_G)].some((m) => singular(m[1]) === head)) return [];
  // A build named by two or more typed modifier words together ("dog house", "garden bench") is a compound class the engine
  // knows: the head noun does not unseat it, and dropping its words would build the head's bare class instead.
  if (name.length >= 2 && name.every((w) => modifiers.includes(w))) return [];
  if (p.fitted && STORAGE_PROGRAM.test(p.fitted.program) && STORAGE_NOUN.test(head)) return [];
  // On a fitted piece of furniture a form word names its form: a "vanity table" is the vanity.
  if (p.fitted && FORM_HEAD.test(head)) return [];
  return [...new Set(name.filter((w) => modifiers.includes(w)))];
}

/**
 * The build answers to the typed head noun: it owns it. For a bare two-word name, a head noun with no class of its own
 * still beats the modifier's class: its stand-in is the unknown-noun path (the learner's), never a 48" desk for a desk organizer.
 */
function headNounClass(p: YardProject, prompt: string): boolean {
  const ws = nounPhraseWords(prompt);
  const head = ws[ws.length - 1];
  if (!head || !ownWords(p).includes(head)) return false;
  // A stand-in echoes every typed word, so it "owns" any head. It wins only for a bare two-word name (modifier + head);
  // in a longer phrase the last word is often a label, a count or a feature, and only a real class of it is trusted.
  return ws.length === 2 || !(genericFormMark(p) || p.standIn || p.unmatched || /popsicle|craft|stick/i.test(p.primaryMaterialId ?? ""));
}

/**
 * A title that echoes the words built ("Organizer 24" × 12" × 6"") echoes the words typed ("Desk organizer 24" × …"):
 * dropping a modifier changes the class, never what the build is called.
 */
function retitledEcho(p: YardProject, typed: string, dropped: string[], prompt: string | undefined): YardProject {
  const words = (q: string) => headPhrase(q).replace(/\d.*$/, "").trim().split(/\s+/).filter(Boolean);
  const built = words(withoutHeadPhraseWords(typed, dropped));
  const name = p.name ?? "";
  const lead = name.split(/\s+/).slice(0, built.length).join(" ");
  if (!built.length || lead.toLowerCase() !== built.join(" ")) return { ...p, prompt: prompt ?? p.prompt };
  return { ...p, prompt: prompt ?? p.prompt, name: `${sentenceCase(words(typed).join(" "))}${name.slice(lead.length)}` };
}

/** The prompt with these words dropped from its noun phrase only (the tail and sizes stay as typed). */
export function withoutHeadPhraseWords(prompt: string, drop: string[]): string {
  const cut = headPhrase(prompt).length;
  const re = new RegExp(`\\b(?:${drop.join("|")})s?\\b`, "gi");
  return `${prompt.slice(0, cut).replace(re, " ")}${prompt.slice(cut)}`.replace(/\s+/g, " ").trim();
}

/**
 * A weak noun match: a word of the typed object ("lap" desk, "chicken" tractor, tabletop "loom") that the
 * build ignores — swapping it for a blank noun gives the same build — and that its builder's own name, kind or family does
 * not carry. Such a build is a template, not the thing, so the recipe lookup gets the noun.
 */
export function ignoredTypedWords(project: YardProject, prompt: string): string[] {
  // Row 51: a same-object compound ("rocket ship") reads as its one noun.
  // Row 51: a body or bed size cue ("knee high", "as wide as a king bed", "a full sheet of plywood") is a size, never the object.
  // A species the prompt rules out ("no birch plywood") is read: it is not a typed word the build left out.
  const phrase = dropNegatedSpeciesSheets(prompt.toLowerCase()).replace(/^[a-z]+:\s*/, "").replace(SIZE_CUE, " ").replace(SAME_OBJECT, "$1").replace(STOCK_PHRASE, " ")
    .replace(/[a-z]+/g, (w) => SPELLING.reduce((x, [re, to]) => x.replace(re, to), w)).split(/\s+(?:with|for|from|of|out|in|that|to|made|using|on|at|by|x)\s+|\s*\d/)[0];
  // Row 51: the size is part of the signature. A word read as a size ("knee high", "as wide as a queen bed", "a full
  // sheet of plywood") changes the build's overall size, so it is read, not ignored.
  // A build lifted out of craft sticks is judged on the craft build it replaced: the lift reads no word.
  const sig = (q: YardProject) => {
    const s = q.craftLifted ?? { kind: q.kind, panels: q.panels.length, instances: q.instances.length, overall: q.overall };
    return `${s.kind}|${s.panels}|${s.instances}|${s.overall.width}|${s.overall.height}|${s.overall.depth}`;
  };
  // Row 51 widened: the builder owns its own name (not a title that only echoes the typed words) and its kind's nouns.
  const own = builderOwnText(project, prompt);
  // Row 51: on a fitted carcase, a carcase noun ("closet organizer", "over the toilet cabinet") names the carcase itself.
  // Only storage carcases: a "desk organizer" is a tray, never a 48" desk.
  const carcase = project.fitted && STORAGE_PROGRAM.test(project.fitted.program) && !project.standIn && !project.unmatched ? FITTED_CARCASE_NOUN : null;
  const words = phrase.split(/[^a-z]+/).filter((w) => w.length >= 3 && !FORM_NEUTRAL.test(w) && !READ_MODIFIER.test(w) && !carcase?.test(w));
  // The head noun and the word right before it name the object; outer words refine a style (Warren truss bridge).
  // Compare like with like: the bare phrase against the phrase with the word blanked (sizes and stock
  // after it change the build either way, so the typed build itself is never the baseline).
  const base = sig(generateFromPrompt(phrase));
  // A typed plan shape (hexagon, octagon, round) names the object anywhere in the phrase.
  const named = [...new Set([...words.filter((w) => /^(?:hexagon|hexagonal|octagon|octagonal|pentagon|round|oval|circular|triangular)$/.test(w)), ...words.slice(-2)])];
  return named.filter((w) => {
    if (own.includes(w)) return false;
    const q = generateFromPrompt(phrase.replace(new RegExp(`\\b${w}\\b`), "thing"));
    if (sig(q) !== base) return false;
    // A title carries the word only when it is the builder's own name: one that echoes typed words ("Thing Frame") does not.
    const echo = /\bthing\b/i.test(q.name ?? "");
    const says = (t: string) => new RegExp(`\\b${w}\\b`, "i").test(t);
    return !(!echo && says(project.name ?? "")) && !says((q.notes ?? []).join(" "));
  });
}
