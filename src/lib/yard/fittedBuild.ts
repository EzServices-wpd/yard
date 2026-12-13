/**
 * buildFitted — FittedSpec → YardProject (main carcase assembly).
 */
import { doorFaceAsk, doorLeaves, doorRise } from "./hingedLeaf";
import { slidingDoorLayout } from "./slidingDoorCount";
import { featureBay } from "./heldObjects";
import { countGrid, frontBands, layoutDrawerCount, openingGridOf, withoutCountGrid } from "./countGrid";
import { boxPhrase, inchFrac } from "./inchText";
import { counterPlies } from "./plyLayers";
import { boardFace, mattressDeck } from "./fittedParse";
import { heldCollection } from "./heldObjects";
import { readHookRows } from "./face";
import { createId } from "@/lib/utils";
import { drawerBoxFromOpening } from "./shopPlural";
import { askedDrawerCount, asksDoors, asksDrawers, BANK_DRAWER_ROW_IN, bandedDrawers, centerDrawerBay, centerDrawerCount, DRAWER_COLUMN_MAX_IN, doorsKept, drawerBankSide, drawerHeightNote, drawerRowsThatFit, drawerSection, drawersTooTallToFill, evenBankCols, mixedFrontZones, perBankDrawerEach, perBankDrawerPhrase, placedDoorOpening, placedDoorShelfYs, seatDrawerBayWalls, sideBankHeightNote, upperDoorsOverSideBanks } from "./frontSections";
import { slideForDepth } from "./stockLook";
import type { FittedProgram, FittedSpec, FittedUnit, Panel, PocketWalls, YardProject } from "./types";
import { buildPocket, clearancesAt, looksLikePocket, parsePocket } from "./pocket";
import { buildTable } from "./tableFitted";
import { detectWeekendMech } from "./weekendFamily";
import {
  climbIdentityLabel, detectHouseFamily, identityTitleStem, isLadderShelfFurniture, ladderShelfTitleStem,
  mediaIdentityLabel, sitBenchTitleStem, isAdirondackChair, isLoungeChair, isRockingChair, isOttoman,
  isSeatingLoungeClass, isAvTower, isBedsideShelf, isBootTrayBench, isBookBinBench, isBunkBed,
  isButcherCart, isDiningTable, isServingCart, isPlateRack, isMagazineRack, isSlotRack, slotRackTitle,
  isCoatCubbyWall, namesCoatHang, isDaybed, isDryingRack, isFoldDown, isFoldingTable, isHouseMediaCarcase,
  isIroningWallMount, isKeyMailShelf, isCoatHookBoard, isKitchenBase, isKitchenIsland, isKitchenUpper,
  isLaundryFoldDown, isLaundrySorter, isLeashRail, isPegRail, isFilingShelf, isPrinterStand, isLoftBed,
  isLumberRack, isMediaShelf, isOpenKitchenShelving, isOutdoorSideTable, isSideEndTable, sideEndTableStem,
  isPegboard, isPlanterBox, isPlatformBed, isPorchSwingFrame, isPrepTable, isRadiatorCover,
  isMudroomCubbyWall, isOpenCubbyWall, openCubbyWallTitle, isShoePortalCubbies, isShoePortalRail,
  isStereoCabinet, isToolRail, isToyChest, isHingedLidChest, isLiftOffLidChest, isLiftOffLidPrompt, isOpenTopChest,
  isMultiLidPrompt, spokenLidCount, isStorageHutch, isTowelPortalRail, isUtilityShelf, isWallMediaLedge,
  isPictureLedge, pictureLedgeTitleStem, isWorkbench, isPottingBench, isStandingShopTop, isStorageBox,
  storageBoxTitleStem, towelPortalWantsHooks, isDoorPortal, isPortalHookRail, isPortalSpanShelf,
  portalHookRailTitle, portalSpanShelfTitle, isSofaConsoleTable, tableTopShape, tableShapeTitlePrefix,
  wantsBookHold, wantsPrintHold, wantsShoes, wantsSoundbarHold, type HouseAffordance, type HouseFamily,
  type TableTopShape,
} from "./family";
import {
  honorSpeciesInTitle, speciesSubstituteNote, speciesStockHonestyTalk, deskWidthFromPrompt,
  tableSpanFromPrompt, nounSpanFromPrompt, openingWidthFromPrompt, stampTypedAxesTitle, stripSizeStamp,
  typedOpeningStorageAxes, typedClassDefaultAxes, isClassDefaultDensifyPrompt, classDefaultDensifyTitle,
  classDefaultAssumedNotes, normalizeUserPrompt, spokenAxisInches, guidanceConfirmTalk,
} from "./voiceHonesty";
import { namedStockFromPrompt } from "./weekendStockHonesty";
import { namedLumberFromPrompt, speciesOfSheetPhrase } from "./namedLumberSpecies";
import { detectMaterial, isWireStock } from "./promptHelpers";
import { getCatalogItem } from "./catalog";
import { allowSpanIn, SPAN_TOL } from "./spanCheck";
import { buildCornerUnit, cornerSpecFromPrompt, isCornerUnitPrompt } from "./corner";
import { buildOddShape, isOddShapePrompt, oddSpecFromPrompt } from "./oddShapes";
import {
  P, PLY, PLY_BACKER, TWO_BY_TWO, DOOR_MIRROR_T, STUD_CENTER_IN, HINGE_ARM_CLEAR_IN,
  panel, pushPegs, pick, cabinetStem, shallowWallCabinetFace, backReachesTwoStuds,
  tableClassHeight, isIroningCabinet, isMedicineCabinet, isSpiceRack, isSpiceCabinet, isWineRack,
  isShoeStorage, isOverToilet, isNoDrawersPrompt, isNoDoorsPrompt, spokenDrawerCount, typedDoorCount,
  spokenTierCount, spokenShelfCount, spokenArmCount, spokenBracketCount, spokenBinCount, spokenRungCount,
  spokenBottleCount, typedHeightInches, spokenSlotCount, spokenShelfThickness, spokenCubbyCount,
  SHELF_MIN_CLEAR, isKidsBookcase, KIDS_BOOKCASE_H, isStorageInOpening, formChangeNotes, shelfCountTyped,
} from "./fittedShared";
import { closetShelfClearIn, MIN_HANG_ROOM_IN, SHELF_CLEAR_FLOOR_IN, rodPlanForTypedShelves, tallInteriorShelfCount, typedRodDemand, typedShelfDemand } from "./shelfClear";
import { lippedShelfYs } from "./shelfLips";
import {
  WINE_BOTTLE_CLEAR, WINE_RAIL_H, WINE_CRADLE_LIP, WINE_ROW_CLEAR, WINE_ROW_SLACK, WINE_ROW_MAX_CLEAR,
  WINE_OPEN_MIN, WINE_OPEN_MAX, WINE_PLINTH_SETBACK, wineCradle, wineCradleOutline, wantsBottleFill,
  wineRackLayout, inch16, wineCapacityVoice, type WineRackLayout,
} from "./fittedWine";
import { detectProgram } from "./fittedDetect";
import { ROD_DIA, rodCenters, rodSeatZ, shelvesThatFit, sideHangFits, singleRodNote } from "./hangingClearance";
import { buildSinkVanity } from "./sinkVanity";
import { purposeOf } from "./purpose";
import { typedCounts } from "./typedFeatures";
import { buildItemCrate } from "./realObjects";
import { PET_ANIMAL } from "./fallbackPrimitive";
import {
  LITTER_BOX,
  LITTER_HOLE,
  SHELF_DEFAULT_CLEAR,
  SHOE_BAY_MIN,
  SHOE_TIER_CLEAR,
  buildBedsideShelf,
  buildBunkBed,
  bedHonesty,
  buildCoatBench,
  buildCollectionShelf,
  buildDaybed,
  buildHallTree,
  buildHungCabinet,
  buildHungOpen,
  buildLadderShelf,
  buildLitterCabinet,
  buildLoungeChair,
  buildOpenBench,
  buildOttoman,
  buildPicnic,
  buildPictureLedge,
  buildPlatformBed,
  buildPorchSwing,
  buildRadiatorCover,
  buildRockingChair,
  buildShoeRack,
  buildShopTop,
  buildWallMediaLedge,
  collectionKind,
  isLitterCabinet,
  pushDrawerWithFront,
  seatingLoungeSeatDeck,
  sleepFrameLeg,
} from "./fittedBuilders";

/** The face of a typed ¾" board (1×4 … 1×12), named the way it was typed ("Walnut 1×8"). */
function typedBoardFace(prompt: string): { face: number; stock: string } | null {
  const board = detectMaterial(prompt);
  const face = board?.dims?.width;
  if (board?.category !== "lumber" || board.formFactor !== "board" || board.dims?.height !== 0.75 || !face) return null;
  const size = board.name.match(/\d\s*[×x]\s*\d+/)?.[0].replace(/\s/g, "").replace("x", "×") ?? board.name;
  const species = namedLumberFromPrompt(prompt)?.display;
  return { face, stock: species ? `${species} ${size}` : size };
}

const depthTypedIn = (prompt: string) =>
  /\d[\d.]*\s*(?:in|inch|inches|["″])?\s*(?:deep|depth)\b|\b(?:deep|depth)\b[^\d]{0,16}\d|\d[\d.]*\s*(?:in|inch|inches|["″])?\s*d(?![a-z])/i.test(prompt) ||
  /\d+[\d.]*\s*(?:x|by|×)\s*\d+[\d.]*\s*(?:x|by|×)\s*\d+/i.test(prompt);

/** Frame stock, stock thicker than 1 1/2", and sheet thinner than 1/2" cannot carry a pin shelf. */
function interiorShelfStockBlocked(prompt: string, materialId?: string): boolean {
  const picked = materialId ? getCatalogItem(materialId) : undefined;
  const item = picked && !isWireStock(picked) ? picked : detectMaterial(prompt);
  if (!item || isWireStock(item)) return false;
  if (item.formFactor === "pipe" || item.formFactor === "dowel" || item.formFactor === "tube" || item.formFactor === "stick") return true;
  const thick = item.dims.thickness ?? item.dims.diameter ?? Math.min(item.dims.width ?? 0, item.dims.height ?? 0);
  return thick > 1.5 || thick < 0.5;
}

const GRID_ROW_WORD = "bottom|lower|top|upper|middle|center|centre";
/**
 * The grid row the prompt names for one front ("drawers on the bottom", "top doors", "doors in the top row"), or
 * undefined. The front's own phrase wins ("doors on the top row and drawers on the bottom": the drawers are on the
 * bottom). A row word before the noun binds only across words that are not a conjunction or another front.
 */
function namedGridRow(lower: string, rows: number, noun: "drawers?" | "doors?"): number | undefined {
  const after = lower.match(new RegExp(String.raw`\b${noun}\b(?:\s+[a-z]+){0,3}?\s+(?:on|in|at|along|across)\s+(?:the\s+)?(${GRID_ROW_WORD})\b`));
  const before = lower.match(
    new RegExp(String.raw`\b(${GRID_ROW_WORD})\b(?:\s+(?!(?:and|or|with|plus|drawers?|doors?)\b)[a-z0-9]+){0,3}\s+${noun}\b`),
  );
  const word = after?.[1] ?? before?.[1];
  if (!word) return undefined;
  if (/^(?:top|upper)$/.test(word)) return Math.max(0, rows - 1);
  if (/^(?:middle|center|centre)$/.test(word)) return Math.floor((rows - 1) / 2);
  return 0;
}

/** A door the prompt names as the place the build goes ("over the door", "behind the door", "back of the door"), not a front. */
const DOOR_AS_PLACE = new RegExp(
  String.raw`\b(?:over|behind|on|onto|above|inside|back\s+of)\s+(?:the\s+|a\s+|my\s+|your\s+)?(?:(?!(?:${GRID_ROW_WORD})\b)[a-z]+\s+)?doors?\b`,
);

/**
 * Drawer and door cells inside a count grid. Drawers fill one row (bottom, unless the prompt names
 * the row), using the spoken count or the brief's count, stacked in a cell when there are more
 * drawers than columns. Doors hang on the cells that are not already drawer cells. The grid's own
 * dividers stay the only dividers, so the shelf notches are those crossings.
 */
function fillCountGridFront(
  panels: Panel[],
  o: {
    prompt: string;
    x0: number;
    W: number;
    H: number;
    D: number;
    cols: number;
    rows: number;
    cellW: number;
    cellH: number;
    unitDrawers?: number;
    unitDoors?: boolean;
    openWall: boolean;
  },
): { drawers: number; doors: boolean; slidingNote: string | null } {
  const lower = o.prompt.toLowerCase();
  const spoken = isNoDrawersPrompt(lower) ? 0 : spokenDrawerCount(lower);
  const asked = !isNoDrawersPrompt(lower) && (asksDrawers(lower) || (o.unitDrawers ?? 0) > 0);
  const drawerN = spoken ?? (asked ? (o.unitDrawers && o.unitDrawers > 0 ? o.unitDrawers : o.cols) : 0);
  const row = namedGridRow(lower, o.rows, "drawers?") ?? 0;
  const doorRow = namedGridRow(lower, o.rows, "doors?");
  const perCol = Array.from({ length: o.cols }, (_, c) => Math.floor(drawerN / o.cols) + (c < drawerN % o.cols ? 1 : 0));
  const divX = (i: number) => o.x0 + Math.round((P + i * o.cellW + (i - 1) * P) * 8) / 8;
  const shelfY = (s: number) => Math.round((P + s * o.cellH + (s - 1) * P) * 8) / 8;
  const colBox = (c: number) => {
    const left = c === 0 ? o.x0 + P : divX(c) + P;
    const right = c === o.cols - 1 ? o.x0 + o.W - P : divX(c + 1);
    return { left, w: right - left };
  };
  const rowBox = (r: number) => {
    const bottom = r === 0 ? P : shelfY(r) + P;
    const top = r === o.rows - 1 ? o.H - P : shelfY(r + 1);
    return { bottom, top };
  };
  const drawerRow = rowBox(row);
  let built = 0;
  const taken = new Set<number>();
  if (drawerN > 0) {
    const made: Panel[] = [];
    for (let c = 0; c < o.cols; c++) {
      if (!perCol[c]) continue;
      taken.add(c);
      const box = colBox(c);
      const sec = drawerSection({
        x0: box.left,
        innerW: box.w,
        yBottom: drawerRow.bottom,
        yTop: drawerRow.top,
        depth: o.D,
        count: perCol[c],
        width: box.w,
        shares: false,
        columns: 1,
      });
      made.push(...sec.panels);
    }
    for (const q of made) {
      if (q.type === "drawer") {
        built++;
        q.name = drawerN === 1 ? "Drawer" : `Drawer ${built}`;
      } else if (/drawer front/i.test(q.name)) q.name = drawerN === 1 ? "Drawer front" : `Drawer front ${built}`;
    }
    panels.push(...made);
  }
  const wantDoors =
    !isNoDoorsPrompt(lower) &&
    !isDoorPortal(lower) &&
    !DOOR_AS_PLACE.test(lower) &&
    !(asksDrawers(lower) && !asksDoors(lower)) &&
    (asksDoors(lower) || (!o.openWall && !!o.unitDoors));
  if (!wantDoors) return { drawers: built, doors: false, slidingNote: null };
  const open: { c: number; r: number }[] = [];
  for (let r = o.rows - 1; r >= 0; r--) {
    // Doors named on one row hang only there; the other cells stay open.
    if (doorRow !== undefined && r !== doorRow) continue;
    for (let c = 0; c < o.cols; c++) {
      if (r === row && taken.has(c)) continue;
      open.push({ c, r });
    }
  }
  const doorFallback = Math.min(open.length, typedDoorCount(lower) ?? open.length);
  const laidDoors = slidingDoorLayout(o.prompt, o.W, doorFallback);
  const doorN = Math.min(open.length, laidDoors.count);
  for (let i = 0; i < doorN; i++) {
    const cell = open[i];
    const box = colBox(cell.c);
    const span = rowBox(cell.r);
    const leaf = doorLeaves({ x: box.left, w: box.w, count: 1 })[0];
    const rise = doorRise(span.bottom, span.top - span.bottom);
    panels.push(panel("door", doorN === 1 ? "Door" : `Door ${i + 1}`, leaf.x, rise.y, o.D - P, leaf.w, rise.h, P));
  }
  // Meeting leaves cover the divider's front edge. The divider stops where the door starts, so the two do not share wood.
  if (doorN > 0) {
    for (const d of panels) {
      if (d.type === "divider" && /^Cubby divider/.test(d.name) && d.size.depth > P) {
        d.size = { ...d.size, depth: d.size.depth - P };
      }
    }
  }
  return { drawers: built, doors: doorN > 0, slidingNote: doorN === laidDoors.count ? laidDoors.note : null };
}

/** The shortest upper section that hangs its own doors; a shorter one keeps the doors on the base. */
const HUTCH_UPPER_DOOR_MIN_IN = 12;

/** The prompt asks for a clear lower space: no divider may stand in it. */
const OPEN_LOWER_ASK = /\b(?:knee\s*(?:space|hole|room|clearance)|leg\s*room|legroom|toilet|fridge|refrigerator|dog\s+bed|pet\s+bed|hamper|trash|garbage|recycling|wheelchair|no\s+(?:center|centre|middle)\s+(?:divider|leg|post|support|upright|partition)s?|no\s+(?:divider|partition)s?|without\s+(?:a\s+)?(?:(?:center|centre|middle)\s+)?(?:divider|partition))\b/;

export function buildFitted(spec: FittedSpec, prompt = "", primitive = false, materialId?: string): YardProject {
  if (spec.walls && (spec.walls.leftAngleDeg > 0.2 || spec.walls.rightAngleDeg > 0.2)) {
    const pocket = buildPocket(
      {
        walls: spec.walls,
        unit: {
          width: spec.unit.width,
          depth: spec.unit.depth,
          height: spec.unit.height,
          vanityH: spec.unit.counterH ?? 34,
          kneeW: spec.unit.kneeW ?? 22,
          upperStart: spec.unit.upperStart ?? 54,
        },
        leftClear: spec.leftClear ?? 0,
        rightClear: spec.rightClear ?? 0,
      },
      prompt,
    );
    return { ...pocket, fitted: spec, name: spec.name || pocket.name };
  }

  // Corner-unit class: typed corner intent (or a corner spec from Measure) builds
  // right-triangle / quarter-round shelves against two walls meeting at 90°.
  if (spec.unit.odd || isOddShapePrompt(prompt)) {
    return buildOddShape(spec, prompt);
  }
  if (spec.unit.corner || isCornerUnitPrompt(prompt)) {
    return buildCornerUnit(spec, prompt);
  }

  const u = spec.unit;
  // A typed sliding count is leaves across the opening. The note says when the width floor cut it back.
  let slidingDoorNote: string | null = null;
  const countSliding = (width: number, fallback: number) => {
    const laid = slidingDoorLayout(prompt, width, fallback);
    if (laid.note) slidingDoorNote = laid.note;
    return laid.count;
  };
  // BATCH6: bookshelf/bookcase fitted to W×H×D opening — honor opening order on the carcase.
  {
    const pl = prompt.toLowerCase();
    const openingFitBuild =
      (/bookcase|bookshelf/.test(pl) && (/fitted\s+to/.test(pl) || /\bopening\b/.test(pl)));
    if (openingFitBuild) {
      const t = prompt.replace(/×/g, "x").replace(/″/g, '"');
      const m = t.match(
        /(\d+(?:\.\d+)?)\s*(?:in|inch|inches|")?\s*(?:x|by)\s*(\d+(?:\.\d+)?)(?:\s*(?:in|inch|inches|")?\s*(?:x|by)\s*(\d+(?:\.\d+)?))?/i,
      );
      if (m && m[3]) {
        u.width = parseFloat(m[1]);
        u.height = parseFloat(m[2]);
        u.depth = parseFloat(m[3]);
        if (spec.opening) {
          spec.opening.width = u.width;
          spec.opening.height = u.height;
          spec.opening.depth = u.depth;
        }
        spec.name = `Bookcase ${boxPhrase(u.width, u.depth, u.height)}`;
      }
    }
  }
  const W = u.width;
  const H = u.height;
  const D = u.depth;
  const sink = buildSinkVanity(spec, prompt);
  if (sink) return sink;
  const x0 = -W / 2;
  const panels: Panel[] = [];
  const house = detectHouseFamily(prompt);
  const family: HouseFamily | undefined = spec.family ?? house?.family;
  const affordances: HouseAffordance[] = spec.affordances ?? house?.affordances ?? [];

  const sleepLower = prompt.toLowerCase();
  if (isPorchSwingFrame(sleepLower)) {
    return buildPorchSwing(spec, prompt);
  }
  if (/picnic/.test(sleepLower)) {
    return buildPicnic(spec, prompt);
  }
  const nightstand =
    (/nightstand/.test(sleepLower) || (/bedside/.test(sleepLower) && !isBedsideShelf(sleepLower))) &&
    !isBedsideShelf(sleepLower);
  if ((spec.program === "table" || family === "table") && !nightstand) {
    return buildTable(spec, prompt);
  }

  if (isBedsideShelf(sleepLower) || identityTitleStem(sleepLower) === "Bedside shelf") {
    return buildBedsideShelf(spec, prompt, affordances);
  }

  if (isDaybed(sleepLower) || identityTitleStem(sleepLower) === "Daybed") {
    return buildDaybed(spec, prompt, affordances);
  }

  if (isOttoman(sleepLower) || identityTitleStem(sleepLower) === "Ottoman") {
    return buildOttoman(spec, prompt, affordances);
  }
  if (isRockingChair(sleepLower) || identityTitleStem(sleepLower) === "Rocking chair") {
    return buildRockingChair(spec, prompt, affordances);
  }
  if (isLoungeChair(sleepLower) || identityTitleStem(sleepLower) === "Lounge chair") {
    return buildLoungeChair(spec, prompt, affordances);
  }

  if (isPlatformBed(sleepLower) || identityTitleStem(sleepLower) === "Platform bed") {
    // No mattress and no size typed: build the outside around a full mattress rather than at its size.
    const bedPrompt = mattressDeck(sleepLower) || /\d/.test(prompt) ? prompt : `${prompt} full`;
    return bedHonesty(buildPlatformBed(spec, bedPrompt, affordances), bedPrompt);
  }

  if (
    family === "bunk" ||
    isBunkBed(sleepLower) ||
    isLoftBed(sleepLower) ||
    (affordances.includes("sleep-platforms") && !isDaybed(sleepLower) && !isPlatformBed(sleepLower))
  ) {
    return bedHonesty(buildBunkBed(spec, prompt, affordances), prompt);
  }

  // Ironing board wall mount — hung-open mount + PDF mount height + clear swing (not portal / Yard House wire).
  if (isIroningWallMount(prompt) || identityTitleStem(prompt.toLowerCase()) === "Ironing board wall mount") {
    const boardLen = Math.max(
      36,
      pick(prompt, /(?:board|for\s+a)\s+(\d+(?:\.\d+)?)\s*(?:in|inch|inches|["″]|″)?/i, W) || W,
    );
    const mountW = Math.max(W, boardLen);
    const mountH = Math.min(H, 10);
    const mountD = Math.min(D, 6);
    const mountFromOpening = 36;
    panels.push(panel("rail", "Mount rail", x0, 0, 0, mountW, mountH, P));
    panels.push(panel("cleat", "Wall cleat", x0, mountH * 0.35, 0, mountW, P, P));
    panels.push(
      panel("deck", "Ironing board", x0 + Math.max(0, (mountW - boardLen) / 2), P, P, boardLen, Math.max(12, mountH - P), P),
    );
    const name = `Ironing board wall mount ${boxPhrase(mountW, mountD, mountH)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: mountW, height: mountH, depth: mountD },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Ironing board wall mount for a ${boardLen}" board — clear wall mount. ¾" plywood.`,
        `Mount height from the wall: ${mountFromOpening}" up from the finished floor (PDF states mount height). Keep clear swing so the board clears the wall and door swing when folded down.`,
        `Clear swing: the ${boardLen}" board hinges down clear of the wall — lag the mount rail into studs. Guidance only.`,
      ],
      historic: false,
      opening: { ...spec.opening, width: mountW, height: mountH, depth: mountD, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        family: "hung-open",
        unit: { ...u, width: mountW, height: mountH, depth: mountD, doors: false, shelfCount: 0, drawersPerBank: undefined },
      },
      assumptions: { load: "medium", units: "inches", installMode: "wall", wallType: "wood_stud" },
    };
  }

  if (isIroningCabinet(prompt) && !isIroningWallMount(prompt)) {
    const innerW = W - P * 2;
    const backT = P;
    const boardW = Math.max(10, innerW - 0.25);
    const boardLen = Math.max(30, Math.round((H - P * 2 - 2) * 8) / 8);
    const legLen = Math.min(32, Math.max(24, Math.round((H * 0.62) * 8) / 8));
    const legW = 1.5;
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
    panels.push(panel("back", "Back", x0 + P, 0, 0, innerW, H, backT));
    panels.push(panel("bottom", "Bottom", x0 + P, 0, backT, innerW, P, D - backT));
    panels.push(panel("top", "Top", x0 + P, H - P, backT, innerW, P, D - backT));
    { const [leaf] = doorLeaves({ x: x0, w: W, count: 1 }); const rise = doorRise(0, H); panels.push(panel("door", "Door", leaf.x, rise.y, D - P, leaf.w, rise.h, P)); }
    panels.push(panel("deck", "Ironing board", x0 + P + (innerW - boardW) / 2, P, D - P * 2, boardW, boardLen, P));
    panels.push(
      panel(
        "deck",
        "Support leg",
        x0 + P + (innerW - legW) / 2,
        P,
        D - P * 3,
        legW,
        legLen,
        P,
      ),
    );
    const name = `Ironing cabinet ${boxPhrase(W, D, H)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Wall-mounted cabinet with a fold-down ironing board inside — not a floor box. ¾" plywood.`,
        `The ${boardLen}" × ${boardW}" board stores upright and hinges down on a piano hinge (a long continuous hinge along the bottom edge). A ${legLen}" support leg folds out to the floor.`,
        "Hang the carcase on studs through the back. Concealed hinges on the door.",
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        unit: { ...u, width: W, height: H, depth: D, doors: true, shelfCount: 0, drawersPerBank: undefined, rod: false },
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }

  if (isMedicineCabinet(prompt)) {
    const innerW = W - P * 2;
    const backT = P;
    const face = shallowWallCabinetFace(D, backT, true);
    const box = face.box;
    const shelfN = u.shelfCount && u.shelfCount > 0 ? u.shelfCount : 2;
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, box));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, box));
    panels.push(panel("back", "Back", x0 + P, 0, 0, innerW, H, backT));
    panels.push(panel("bottom", "Bottom", x0 + P, 0, backT, innerW, P, box - backT));
    panels.push(panel("top", "Top", x0 + P, H - P, backT, innerW, P, box - backT));
    const innerH = H - P * 2;
    for (let i = 1; i <= shelfN; i++) {
      const y = P + (innerH * i) / (shelfN + 1);
      panels.push(panel("shelf", `Shelf ${i}`, x0 + P, y, backT, innerW, P, face.shelfDepth));
    }
    const [leaf] = doorLeaves({ x: x0, w: W, count: 1 });
    const rise = doorRise(0, H);
    const door = panel("door", "Door", leaf.x, rise.y, face.doorZ, leaf.w, rise.h, face.doorT);
    panels.push(door);
    // Set in a rabbet in the door face: flush, inside the door's edges.
    panels.push({ ...panel("mirror", "Mirror", x0 + 1.1, 1.1, face.mirrorZ, W - 2.2, H - 2.2, face.mirrorT), joints: [{ with: door.id, kind: "rabbet" }] });
    const name = `Medicine cabinet ${boxPhrase(W, D, H)}`;
    const studNote = backReachesTwoStuds(innerW)
      ? "Hang the carcase on studs through the back."
      : `The back is ${innerW}" wide, so it cannot hit two studs at ${STUD_CENTER_IN}" centers. Drive structural screws into the stud you can reach and use rated wall anchors at the others — not four corner screws into studs.`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Wall-mounted bathroom cabinet with a mirrored door and ${shelfN} shelves inside. ¾" plywood.${spec.typedAxes?.depth ? ` Finished depth is the ${D}" you typed; the door does not add a slab past that.` : ""}`,
        `${studNote} Typical center sits about 60–66" off the floor (eye height). Concealed hinges on the door. ${face.shelfDepth + backT >= box - 0.01 ? "Shelves run to the front edge, clear of the hinges." : `Shelves stop ${HINGE_ARM_CLEAR_IN}" short of the door so it can close.`} The mirror sits flush in a rabbet in the door's outer face.`,
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        unit: {
          ...u,
          width: W,
          height: H,
          depth: D,
          doors: true,
          shelfCount: shelfN,
          drawersPerBank: undefined,
          rod: false,
          kneeW: undefined,
          counterH: undefined,
          mirror: true,
        },
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }

  if (isOverToilet(prompt) || family === "straddle") {
    const innerW = W - P * 2;
    const tall = H >= 48;
    if (!tall) {
      const shelfN = u.shelfCount && u.shelfCount > 0 ? u.shelfCount : 2;
      panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
      panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
      panels.push(panel("back", "Back", x0 + P, 0, 0, innerW, H, P));
      panels.push(panel("bottom", "Bottom", x0 + P, 0, P, innerW, P, D - P));
      panels.push(panel("top", "Top", x0 + P, H - P, P, innerW, P, D - P));
      const innerH = H - P * 2;
      for (let i = 1; i <= shelfN; i++) {
        const y = P + (innerH * i) / (shelfN + 1);
        panels.push(panel("shelf", `Shelf ${i}`, x0 + P, y, P, innerW, P, D - P));
      }
      const name = `Over-toilet ${boxPhrase(W, D, H)}`;
      return {
        id: createId("proj"),
        name,
        prompt,
        kind: "closet",
        overall: { width: W, height: H, depth: D },
        instances: [],
        panels,
        primaryMaterialId: PLY,
        notes: [
          `${name}. Wall-mounted cabinet above the toilet tank — not a floor vanity. ¾" plywood.`,
          "Hang the carcase on studs through the back. Typical bottom sits about 8–12\" above the tank.",
        ],
        historic: false,
        opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
        fitted: {
          ...spec,
          name,
          program: "storage",
          unit: { ...u, width: W, height: H, depth: D, doors: false, shelfCount: shelfN, drawersPerBank: undefined, rod: false, kneeW: undefined, counterH: undefined },
        },
        assumptions: { load: "medium", units: "inches", installMode: "wall", wallType: "wood_stud" },
      };
    }
    const tankClear = Math.min(34, Math.max(28, Math.round((H * 0.47) * 8) / 8));
    const backT = 0.25;
    const shelfN = u.shelfCount && u.shelfCount > 0 ? u.shelfCount : 3;
    const upperN = Math.max(1, shelfN - 1);
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
    panels.push(panel("shelf", "Tank shelf", x0 + P, tankClear, 0, innerW, P, D));
    panels.push(panel("top", "Top", x0 + P, H - P, 0, innerW, P, D));
    const y0 = tankClear + P;
    const y1 = H - P;
    for (let i = 1; i <= upperN; i++) {
      const y = y0 + ((y1 - y0) * i) / (upperN + 1);
      panels.push(panel("shelf", `Shelf ${i}`, x0 + P, y, 0.1, innerW, P, D - 0.2));
    }
    panels.push(panel("back", "Upper back", x0 + P, tankClear, 0, innerW, H - tankClear, backT));
    const name = `Over-toilet ${boxPhrase(W, D, H)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Floor étagère that straddles the toilet — open under the tank shelf, not a closed floor box. ¾" plywood.`,
        `The ${tankClear}" tank shelf sits above a typical toilet tank. Legs (the uprights) go to the floor on either side. Screw the uprights into studs with structural screws so it cannot tip.`,
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        unit: { ...u, width: W, height: H, depth: D, doors: false, shelfCount: shelfN, drawersPerBank: undefined, rod: false, kneeW: undefined, counterH: undefined },
      },
      assumptions: { load: "medium", units: "inches", installMode: "wall", wallType: "wood_stud" },
    };
  }

  // Slot-rack class (plate / magazine / dish) — spoken N slots densify like open-cubby dividers; never Storage.
  if (isSlotRack(prompt.toLowerCase()) || identityTitleStem(prompt.toLowerCase()) === "Plate rack" || identityTitleStem(prompt.toLowerCase()) === "Magazine rack") {
    const slotLower = prompt.toLowerCase();
    const stem = slotRackTitle(slotLower);
    const spokenSlots = spokenSlotCount(prompt);
    const slotN = Math.max(2, Math.min(24, spokenSlots != null ? spokenSlots : 3));
    const innerW = W - P * 2;
    const backT = P;
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
    panels.push(panel("bottom", "Bottom", x0 + P, 0, backT, innerW, P, D - backT));
    panels.push(panel("top", "Top", x0 + P, H - P, backT, innerW, P, D - backT));
    panels.push(panel("back", "Back", x0 + P, 0, 0, innerW, H, backT));
    // N slots → N−1 vertical dividers (open-cubby / open-shelving slot densify class).
    // Equal bays: every slot (end bays included) is the same clear width.
    const bay = (innerW - (slotN - 1) * P) / slotN;
    for (let i = 1; i < slotN; i++) {
      const x = x0 + P + i * bay + (i - 1) * P;
      panels.push(panel("divider", `Slot ${i}`, x, P, backT, P, H - 2 * P, D - backT));
    }
    const bayW = inch16(bay);
    const name = `${stem} ${boxPhrase(W, D, H)}`;
    const slotWord = slotN === 3 ? "three" : slotN === 2 ? "two" : String(slotN);
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Open ${stem.toLowerCase()} with ${slotN} plate slots (${slotWord} slots, ~${bayW}" bays) and dividers — not a hollow Storage box. ¾" plywood.`,
        `Glue and screw each of the ${slotN - 1} plate slot dividers (Slot 1–${slotN - 1}) into the top, bottom, and back — ${slotN} slots between the uprights, no extra board against the right upright. Hit studs if wall-lagged. Guidance only — confirm the ${boxPhrase(W, D, H)} opening.`,
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        family: "floor-carcase",
        unit: { ...u, width: W, height: H, depth: D, doors: false, shelfCount: 0, drawersPerBank: undefined, rod: false },
      },
      assumptions: { load: "medium", units: "inches", installMode: "freestanding", wallType: "wood_stud" },
    };
  }

  if (isSpiceRack(prompt)) {
    const innerW = W - P * 2;
    const backT = P;
    const shelfN = u.shelfCount && u.shelfCount > 0 ? u.shelfCount : 3;
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
    const ys = lippedShelfYs(H, shelfN, P, 1.25);
    for (let i = 0; i < shelfN; i++) {
      const y = ys[i];
      panels.push(panel("shelf", `Shelf ${i + 1}`, x0 + P, y, backT, innerW, P, D - backT));
      panels.push(panel("rail", `Jar lip ${i + 1}`, x0 + P, y + P, D - P, innerW, 1.25, P));
    }
    panels.push(panel("back", "Back", x0 + P, 0, 0, innerW, H, backT));
    const name = `Spice rack ${boxPhrase(W, D, H)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Wall-mounted open spice rack with jar lips — not a floor box and not a medicine cabinet. ¾" plywood.`,
        "Hang the rack on studs through the back. Typical bottom sits about 48–54\" off the floor so jars are at counter height. Glue the shelves; do not pin them.",
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        unit: {
          ...u,
          width: W,
          height: H,
          depth: D,
          doors: false,
          shelfCount: shelfN,
          drawersPerBank: undefined,
          rod: false,
          kneeW: undefined,
          counterH: undefined,
          mirror: false,
        },
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }

  if (isWineRack(prompt)) {
    const innerW = W - P * 2;
    const backT = P;
    const spokenBottles = spokenBottleCount(prompt);
    const saidShelves = /\d+\s*shel/i.test(prompt);
    const counted = countGrid(prompt);
    // "N across M high" is columns and rows, never a height; a height typed beside it still is one.
    const typedH = typedHeightInches(counted ? withoutCountGrid(prompt) : prompt);
    const layout = wineRackLayout({
      W,
      H: counted && typedH != null ? typedH : H,
      t: P,
      asked: counted ? counted.cols * counted.rows : spokenBottles,
      cols: counted?.cols,
      rows: counted?.rows,
      shelfCount: saidShelves ? u.shelfCount : undefined,
      heightTyped: typedH != null,
      fill: wantsBottleFill(prompt),
    });
    const { rows, cols, grid, cellW, cellH, openShelves, openClear, plinth } = layout;
    const HR = layout.H;
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, HR, D));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, HR, D));
    // Bottom shelf, then one shelf per bottle row at the bottle pitch (cell + board).
    // A plinth (spare typed height under ~6") lifts the rows so the top cap lands at the typed height.
    const rowFloor = (r: number) => plinth + (r === 0 ? 0 : P + r * cellH + (r - 1) * P);
    // The plinth sits back from the front like a toe kick (never behind the back panel).
    const plinthZ = Math.max(backT, D - P - Math.min(WINE_PLINTH_SETBACK, Math.max(0, D - backT - 2 * P)));
    if (plinth > 0) panels.push(panel("kick", "Plinth", x0 + P, 0, plinthZ, innerW, plinth, P));
    const gridTopY = rowFloor(rows);
    // Each bottle slides in over a scalloped cradle rail: one scallop per bottle, cut low enough that a
    // 3 1/2" bottle clears the row above, and the neck rests in the scallop.
    const bottleCentres = grid && cols >= 2
      ? Array.from({ length: cols }, (_, c) => c * (cellW + P) + cellW / 2)
      : Array.from({ length: cols }, (_, c) => (c + 0.5) * (innerW / cols));
    const cradle = wineCradle(cellH);
    for (let r = 0; r <= rows; r++) {
      const y = rowFloor(r);
      // Middle shelves of a divider grid are notched (egg-crate) — their own cut line.
      const gridShelf = grid && cols >= 2 && r > 0 && r < rows;
      const nm = gridShelf ? `Grid shelf ${r}` : `Shelf ${r + 1}`;
      panels.push(panel("shelf", nm, x0 + P, y, backT, innerW, P, D - backT));
      // Front rail on every bottle-row floor (never the cap) — keeps rails inside overall H.
      if (r < rows) {
        const rail = panel("rail", `Bottle rail ${r + 1}`, x0 + P, y + P, D - P, innerW, WINE_RAIL_H, P);
        rail.polygon = { plane: "xy", pts: wineCradleOutline(innerW, bottleCentres, cradle.floor) };
        rail.cutNote = `Scalloped cradle: ${bottleCentres.length} scallops ${inch16(WINE_BOTTLE_CLEAR)}" wide, cut down to ${inch16(cradle.floor)}" of rail, one centred on each bottle. Trace the arcs from the plan and cut with a jigsaw.`;
        panels.push(rail);
      }
    }
    // Open shelves above the bottle rows (typed height taller than the count needs), then the top cap.
    // The last open shelf is the top cap, at the typed height — nothing stands above it.
    let extraShelves = 0;
    for (let k = 1; k <= openShelves; k++) {
      const y = gridTopY + P + k * openClear + (k - 1) * P;
      const cap = k === openShelves;
      panels.push(panel("shelf", cap ? `Shelf ${rows + 1 + k}` : `Open shelf ${k}`, x0 + P, y, backT, innerW, P, D - backT));
      extraShelves++;
    }
    // Grid racks: one opening per bottle. Dividers sit on exact centres (cell + board),
    // stop behind the front rails, span only the bottle rows, and half-lap over every
    // shelf they cross.
    if (grid && cols >= 2) {
      for (let c = 1; c < cols; c++) {
        const x = x0 + P + c * cellW + (c - 1) * P;
        panels.push(panel("divider", `Bottle divider ${c}`, x, plinth + P, backT, P, gridTopY - plinth - P, D - backT - P));
      }
    }
    panels.push(panel("back", "Back", x0 + P, 0, 0, innerW, HR, backT));
    const name = `Wine rack ${boxPhrase(W, D, HR)}`;
    const inch = inch16;
    const slotVoice = wineCapacityVoice(layout, spokenBottles, HR);
    const openingVoice = grid
      ? `Each opening is ${inch(cellW)}" wide × ${inch(cellH)}" tall clear (at least 3.5" both ways so a bottle fits, one bottle high).`
      : `Rows are ${inch(cellH)}" tall clear and ${inch(innerW)}" wide — about ${cols} bottles side by side, each with ${inch(innerW / cols)}" of width.`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: HR, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Wall-mounted open wine rack. ${slotVoice} Not a bookcase and not a hollow box.`,
        `Bottles lie on their sides, necks facing out. ${openingVoice} Glue a ${inch(WINE_RAIL_H)}" scalloped cradle rail on the front of every bottle-row shelf: one ${inch(WINE_BOTTLE_CLEAR)}" wide scallop per bottle, cut down to ${inch(cradle.floor)}", so each bottle slides in with ${inch(cradle.clear)}" clear above the cradle and its neck rests in the scallop.${grid && cols >= 2 ? ` The ${cols - 1} divider${cols - 1 === 1 ? "" : "s"} half-lap over the ${Math.max(0, rows - 1)} middle shel${rows - 1 === 1 ? "f" : "ves"} (egg-crate).` : ""} Glue the shelves; do not pin them — a loaded row is heavy.`,
        "Hang the rack on studs through the back. Typical bottom sits about 36–42\" off the floor, or sit it on a counter and still screw it to the wall through the back so it cannot tip. Guidance only.",
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: HR, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        unit: {
          ...u,
          width: W,
          height: HR,
          depth: D,
          doors: false,
          shelfCount: rows + 1 + extraShelves,
          drawersPerBank: undefined,
          rod: false,
          kneeW: undefined,
          counterH: undefined,
          mirror: false,
        },
      },
      assumptions: {
        load: "heavy",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }


  // Shallow shelf spanning a door portal above the swing — clear swing below; not a floor carcase.
  if (isPortalSpanShelf(prompt.toLowerCase())) {
    const spanLower = prompt.toLowerCase();
    const portalW = W;
    const portalTriple = prompt.replace(/×/g, "x").match(/(\d+(?:\.\d+)?)\s*(?:x|by)\s*(\d+(?:\.\d+)?)/i);
    const portalH = Math.max(
      H,
      portalTriple ? Math.max(parseFloat(portalTriple[1]), parseFloat(portalTriple[2])) : H,
    );
    // Shallow into the portal so the door keeps clear swing below.
    const shelfD = Math.max(3, Math.min(D > 1 && D < 10 ? D : 4, 6));
    const cleatH = Math.max(3, Math.min(3.5, shelfD));
    panels.push(panel("rail", "Cleat", x0, 0, 0, portalW, cleatH, P));
    panels.push(panel("shelf", "Over-door shelf", x0, cleatH, 0, portalW, P, shelfD));
    const stackH = cleatH + P;
    // Above the swing arc — high on the portal envelope.
    const mountFromOpening = Math.round(Math.min(portalH - 6, Math.max(72, portalH * 0.9)));
    const label = portalSpanShelfTitle(spanLower);
    const notes = [
      `${label} spanning a ${portalW}" × ${portalH}" door portal above the swing — clear swing below. ¾" plywood.`,
      `Mount height from the opening: ${mountFromOpening}" up from the finished floor (above the swing arc). Keep clear swing below so the door clears under the shelf.`,
      `Span the full ${portalW}" portal width. Hit studs through the cleat. Guidance only.`,
    ];
    return {
      id: createId("proj"),
      name: `${label} ${portalW}" portal`,
      prompt,
      kind: "closet",
      overall: { width: portalW, height: portalH, depth: shelfD },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes,
      historic: false,
      opening: {
        ...spec.opening,
        width: portalW,
        height: portalH,
        depth: shelfD,
        kind: "alcove",
      },
      fitted: {
        ...spec,
        unit: {
          ...u,
          width: portalW,
          height: portalH,
          depth: shelfD,
          doors: false,
          shelfCount: 1,
          drawersPerBank: undefined,
        },
        program: "storage",
        family: "hung-open",
        name: `${label} ${portalW}" portal`,
        affordances: affordances.includes("cleats") ? affordances : [...affordances, "cleats"],
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }

  // Towel rail in a door portal — clear swing.
  // When hooks/pegs are also typed, densify BOTH towel rail + hooks (universal towel+hook class).
  if (isTowelPortalRail(prompt.toLowerCase())) {
    const towelLower = prompt.toLowerCase();
    const withHooks = towelPortalWantsHooks(towelLower);
    const portalW = W;
    const portalTriple = prompt.replace(/×/g, "x").match(/(\d+(?:\.\d+)?)\s*(?:x|by)\s*(\d+(?:\.\d+)?)/i);
    const portalH = Math.max(
      H,
      portalTriple ? Math.max(parseFloat(portalTriple[1]), parseFloat(portalTriple[2])) : H,
    );
    const railD = Math.max(2.5, Math.min(D > 1 && D < 10 ? D : 3.5, 4));
    const railH = Math.max(3.5, Math.min(5, railD + 1));
    // Cut identity: towel rail always; hooks densify via notes/steps (not towel-only path).
    panels.push(panel("back", withHooks ? "Towel + hook rail" : "Towel rail", x0, 0, 0, portalW, railH, P));
    const mountFromOpening = Math.round(Math.min(60, Math.max(48, portalH * 0.55)));
    const hookSaid = towelLower.match(/(\d+)\s*hooks?/);
    const hooks = hookSaid
      ? Math.max(2, Math.min(12, parseInt(hookSaid[1], 10)))
      : Math.max(3, Math.min(8, Math.round(portalW / 6)));
    const notes = withHooks
      ? [
          `Towel + hook rail in a ${portalW}" × ${portalH}" door portal — ${hooks} hooks on the towel rail. Clear swing. ¾" plywood.`,
          `Mount height from the opening: ${mountFromOpening}" up from the finished floor. Keep clear swing so the door clears the towels.`,
          `Screw ${hooks} hooks into the rail, about 6" on center. Span the full ${portalW}" portal width. Hit studs. Guidance only.`,
        ]
      : [
          `Towel rail in a ${portalW}" × ${portalH}" door portal — clear swing. ¾" plywood.`,
          `Mount height from the opening: ${mountFromOpening}" up from the finished floor. Keep clear swing so the door clears the towels.`,
          `Span the full ${portalW}" portal width. Hit studs. Guidance only.`,
        ];
    const title = withHooks
      ? `Towel + hook rail ${portalW}" portal · ${hooks} hooks`
      : `Towel rail ${portalW}" portal`;
    return {
      id: createId("proj"),
      name: title,
      prompt,
      kind: "closet",
      overall: { width: portalW, height: portalH, depth: railD },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes,
      historic: false,
      opening: {
        ...spec.opening,
        width: portalW,
        height: portalH,
        depth: railD,
        kind: "alcove",
      },
      fitted: {
        ...spec,
        unit: {
          ...u,
          width: portalW,
          height: portalH,
          depth: railD,
          doors: false,
          shelfCount: 0,
          drawersPerBank: undefined,
        },
        name: title,
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }

  // Shoe cubbies in a door portal — open bays + shelves, clear swing; not a shoe rail / niche.
  if (isShoePortalCubbies(prompt.toLowerCase())) {
    const shoeLower = prompt.toLowerCase();
    const portalW = W;
    const portalTriple = prompt.replace(/×/g, "x").match(/(\d+(?:\.\d+)?)\s*(?:x|by)\s*(\d+(?:\.\d+)?)/i);
    const portalH = Math.max(
      H,
      portalTriple ? Math.max(parseFloat(portalTriple[1]), parseFloat(portalTriple[2])) : H,
    );
    // Shallow into the portal so the door keeps clear swing.
    const cubbyD = Math.max(8, Math.min(D > 4 ? D : 12, 14));
    const pairSaid = shoeLower.match(/(\d+)\s*pairs?/);
    const pairs = pairSaid
      ? Math.max(2, Math.min(12, parseInt(pairSaid[1], 10)))
      : Math.max(2, Math.min(8, Math.round(portalW / 9)));
    const cubbyN = pairs;
    const backT = 0.25;
    const shelfN = Math.max(2, Math.min(4, Math.round((Math.min(portalH * 0.35, 28) - P) / 6)));
    const boxH = Math.max(14, Math.min(portalH * 0.4, shelfN * 6 + P));
    const innerW = portalW - P * 2;
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, boxH, cubbyD));
    panels.push(panel("upright", "Right upright", x0 + portalW - P, 0, 0, P, boxH, cubbyD));
    panels.push(panel("back", "Back", x0 + P, 0, 0, innerW, boxH, backT));
    for (let i = 0; i < shelfN; i++) {
      const y = i === 0 ? 0 : (boxH - P) * (i / (shelfN - 1 || 1));
      const label = i === 0 ? "Shoe shelf" : `Shoe shelf ${i + 1}`;
      panels.push(panel("shelf", label, x0 + P, Math.min(y, boxH - P), backT, innerW, P, cubbyD - backT));
    }
    if (shelfN === 1) {
      panels.push(panel("top", "Top", x0 + P, boxH - P, backT, innerW, P, cubbyD - backT));
    }
    for (let i = 1; i < cubbyN; i++) {
      const x = x0 + (portalW * i) / cubbyN - P / 2;
      panels.push(panel("divider", `Cubby divider ${i}`, x, P, backT, P, boxH - 2 * P, cubbyD - backT));
    }
    const mountFromOpening = Math.round(Math.min(18, Math.max(4, portalH * 0.08)));
    const bayW = Math.round(((portalW - P * (cubbyN + 1)) / cubbyN) * 10) / 10;
    const notes = [
      `Shoe cubbies in a ${portalW}" × ${portalH}" door portal — ${pairs} pairs / ${cubbyN} bays (~${bayW}" wide), clear swing. ¾" plywood.`,
      `Mount height from the opening: ${mountFromOpening}" up from the finished floor (bottom of the cubby box). Keep clear swing so the door clears the footwear.`,
      `Glue and screw each cubby divider into the shoe shelves and back. Hit studs. Guidance only.`,
    ];
    return {
      id: createId("proj"),
      name: `Shoe cubbies ${portalW}" portal · ${pairs} pairs`,
      prompt,
      kind: "closet",
      overall: { width: portalW, height: portalH, depth: cubbyD },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes,
      historic: false,
      opening: {
        ...spec.opening,
        width: portalW,
        height: portalH,
        depth: cubbyD,
        kind: "alcove",
      },
      fitted: {
        ...spec,
        unit: {
          ...u,
          width: portalW,
          height: portalH,
          depth: cubbyD,
          doors: false,
          shelfCount: shelfN,
          cubbies: cubbyN,
          drawersPerBank: undefined,
        },
        program: "storage",
        name: `Shoe cubbies ${portalW}" portal · ${pairs} pairs`,
        affordances: affordances.includes("cubbies") ? affordances : [...affordances, "cubbies"],
      },
      assumptions: {
        load: "light",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }

  // Shoe rail in a door portal — pairs on a rail, clear swing.
  // Pegs are cut plywood (one per pair) so steps never invent hardware missing from the cut list.
  if (isShoePortalRail(prompt.toLowerCase())) {
    const shoeLower = prompt.toLowerCase();
    const portalW = W;
    const portalTriple = prompt.replace(/×/g, "x").match(/(\d+(?:\.\d+)?)\s*(?:x|by)\s*(\d+(?:\.\d+)?)/i);
    const portalH = Math.max(
      H,
      portalTriple ? Math.max(parseFloat(portalTriple[1]), parseFloat(portalTriple[2])) : H,
    );
    // Typed D is how far pegs may stick into the portal (clear swing). Cap at 4".
    const pegLen = Math.max(3, Math.min(D, 4));
    // Rail face height stays on the wall plane — keep it ≤ pegLen so cut dims honor the typed depth envelope.
    const railH = Math.max(3.5, Math.min(pegLen, 5));
    panels.push(panel("back", "Shoe rail", x0, 0, 0, portalW, railH, P));
    const pairSaid = shoeLower.match(/(\d+)\s*pairs?/);
    const pairs = pairSaid
      ? Math.max(2, Math.min(12, parseInt(pairSaid[1], 10)))
      : Math.max(2, Math.min(8, Math.round(portalW / 9)));
    const pegFace = Math.max(1.5, Math.min(2.25, Math.round(railH * 0.45 * 8) / 8));
    for (let i = 0; i < pairs; i++) {
      const x = x0 + (portalW * (i + 1)) / (pairs + 1) - P / 2;
      panels.push(
        panel("divider", `Shoe peg ${i + 1}`, x, (railH - pegFace) / 2, P, P, pegFace, pegLen),
      );
    }
    const mountFromOpening = Math.round(Math.min(18, Math.max(6, portalH * 0.12)));
    const notes = [
      `Shoe rail in a ${portalW}" × ${portalH}" door portal — ${pairs} pairs on ${pairs} × ${pegLen}" plywood pegs. ¾" plywood.`,
      `Mount height from the opening: ${mountFromOpening}" up from the finished floor. Keep clear swing so the door clears the footwear.`,
      `Screw each shoe peg into the rail about 8–9" on center. Hit studs. Guidance only.`,
    ];
    return {
      id: createId("proj"),
      name: `Shoe rail ${portalW}" portal · ${pairs} pairs`,
      prompt,
      kind: "closet",
      overall: { width: portalW, height: portalH, depth: pegLen },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes,
      historic: false,
      opening: {
        ...spec.opening,
        width: portalW,
        height: portalH,
        depth: pegLen,
        kind: "alcove",
      },
      fitted: {
        ...spec,
        unit: {
          ...u,
          width: portalW,
          height: portalH,
          depth: pegLen,
          doors: false,
          shelfCount: 0,
          drawersPerBank: undefined,
        },
        program: "storage",
      },
      assumptions: {
        load: "light",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }

  // Coat + cubby dual wall — four cubbies + full-width coat rod, honor fitted D (not Coat rod–only / D12).
  if (isCoatCubbyWall(prompt.toLowerCase())) {
    const cubbyN =
      u.cubbies && u.cubbies >= 2
        ? Math.max(2, Math.min(10, u.cubbies))
        : Math.max(4, Math.min(6, Math.round(W / 12)));
    const backT = 0.25;
    const rodY = Math.min(H - 8, Math.max(60, Math.round(H * 0.72)));
    const shelfN = u.shelfCount && u.shelfCount >= 1 ? Math.min(3, u.shelfCount) : 1;
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
    panels.push(panel("back", "Back", x0 + P, 0, 0, W - P * 2, H, backT));
    panels.push(panel("bottom", "Bottom", x0 + P, 0, backT, W - P * 2, P, D - backT));
    panels.push(panel("top", "Top", x0 + P, H - P, backT, W - P * 2, P, D - backT));
    for (let i = 1; i < cubbyN; i++) {
      const x = x0 + (W * i) / cubbyN - P / 2;
      panels.push(panel("divider", `Cubby divider ${i}`, x, P, backT, P, H - 2 * P, D - backT));
    }
    // Mid shelves for cubby bays when tall.
    if (H >= 48) {
      const yMid = Math.round((H / 2) * 8) / 8;
      panels.push(panel("shelf", "Cubby shelf", x0 + P, yMid, backT, W - P * 2, P, D - backT));
    }
    panels.push(panel("rail", "Coat rod", x0 + P, rodY, D * 0.45, W - P * 2, 1.25, 1.25));
    const bayW = Math.round(((W - P * (cubbyN + 1)) / cubbyN) * 10) / 10;
    const name = `Coat and cubby wall ${boxPhrase(W, D, H)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Dual affordance: ${cubbyN} cubbies (~${bayW}" bays) and a full-width coat rod — not Coat rod–only. Fitted depth ${D}". ¾" plywood.`,
        `Full-width coat rod spans the ${W}" opening at ${rodY}" up. Glue and screw each cubby divider into the shelves and back.`,
        `Dividers split it into four cubbies. Hit studs if wall-lagged. Guidance only — confirm the ${boxPhrase(W, D, H)} opening.`,
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D },
      fitted: {
        ...spec,
        name,
        program: "storage",
        family: "floor-carcase",
        affordances: affordances.includes("cubbies")
          ? affordances.includes("hooks")
            ? affordances
            : [...affordances, "hooks"]
          : affordances.includes("hooks")
            ? [...affordances, "cubbies"]
            : [...affordances, "cubbies", "hooks"],
        unit: {
          ...u,
          width: W,
          height: H,
          depth: D,
          doors: false,
          cubbies: cubbyN,
          shelfCount: shelfN,
          drawersPerBank: undefined,
          rod: true,
        },
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "alcove",
        wallType: "wood_stud",
      },
    };
  }

  // Open cubby wall / mudroom / toy·kids cubbies — floor carcase with N divider bays (never bare Storage / empty box).
  // A count grid ("3 by 3 cubbies", "4 by 2 cubes") is the same carcase: cells × cell size + stock, one board between cells.
  const openingGrid = openingGridOf(u, prompt);
  if (isOpenCubbyWall(prompt.toLowerCase()) || isMudroomCubbyWall(prompt.toLowerCase()) || openingGrid) {
    const lower = prompt.toLowerCase();
    const openWall = isOpenCubbyWall(lower) || isMudroomCubbyWall(lower);
    const kept = stripSizeStamp(spec.name).replace(/\s+/g, " ").trim();
    const generic = !kept || /^(?:storage(?: unit)?|unit)$/i.test(kept);
    const noun = openingGrid ? countGrid(lower)?.noun : undefined;
    // The grid keeps the name the build already earned. A bare Storage unit takes the count noun
    // ("3 by 3 cubbies" → Cubbies). A shelf grid with no name of its own stays a Shelf unit.
    const stem = openWall
      ? openCubbyWallTitle(lower)
      : !generic
        ? kept
        : openingGrid?.family === "shelf"
          ? "Shelf unit"
          : noun
            ? noun.charAt(0).toUpperCase() + noun.slice(1)
            : "Storage unit";
    const cubbyN = openingGrid
      ? openingGrid.cols
      : u.cubbies && u.cubbies >= 2
        ? Math.max(2, Math.min(12, u.cubbies))
        : Math.max(3, Math.min(6, Math.round(W / 12)));
    const backT = 0.25;
    const shelfN = openingGrid
      ? Math.max(0, openingGrid.rows - 1)
      : u.shelfCount && u.shelfCount >= 1
        ? Math.min(6, u.shelfCount)
        : H >= 40
          ? 1
          : 0;
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
    panels.push(panel("back", "Back", x0 + P, 0, 0, W - P * 2, H, backT));
    panels.push(panel("bottom", "Bottom", x0 + P, 0, backT, W - P * 2, P, D - backT));
    panels.push(panel("top", "Top", x0 + P, H - P, backT, W - P * 2, P, D - backT));
    // Cells split the built overall evenly: a typed width or height wins over the cell module, never a short last cell.
    const cellW = openingGrid ? (W - P * (openingGrid.cols + 1)) / openingGrid.cols : 0;
    const cellH = openingGrid ? (H - P * (openingGrid.rows + 1)) / openingGrid.rows : 0;
    for (let i = 1; i < cubbyN; i++) {
      const x = openingGrid ? x0 + Math.round((P + i * cellW + (i - 1) * P) * 8) / 8 : x0 + (W * i) / cubbyN - P / 2;
      panels.push(panel("divider", `Cubby divider ${i}`, x, P, backT, P, H - 2 * P, D - backT));
    }
    if (shelfN >= 1) {
      for (let s = 1; s <= shelfN; s++) {
        const y = openingGrid ? Math.round((P + s * cellH + (s - 1) * P) * 8) / 8 : Math.round(((H * s) / (shelfN + 1)) * 8) / 8;
        panels.push(
          panel("shelf", shelfN === 1 ? "Cubby shelf" : `Cubby shelf ${s}`, x0 + P, y, backT, W - P * 2, P, D - backT),
        );
      }
    }
    const front = openingGrid
      ? fillCountGridFront(panels, {
          prompt: lower,
          x0,
          W,
          H,
          D,
          cols: openingGrid.cols,
          rows: openingGrid.rows,
          cellW,
          cellH,
          unitDrawers: u.drawersPerBank,
          unitDoors: !!u.doors,
          openWall,
        })
      : { drawers: 0, doors: false, slidingNote: null };
    const bayCount = openingGrid ? openingGrid.cols * openingGrid.rows : cubbyN;
    const bayW = openingGrid ? Math.round(cellW * 10) / 10 : Math.round(((W - P * (cubbyN + 1)) / cubbyN) * 10) / 10;
    const name = `${stem} ${boxPhrase(W, D, H)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. ${front.drawers > 0 || front.doors ? "Cubby wall" : "Open cubby wall"} with ${bayCount} bays (~${bayW}" wide) and dividers — not a hollow Storage box and not a sit bench. ¾" plywood.`,
        `Glue and screw each cubby divider into the shelves and back. Hit studs if wall-lagged. Guidance only — confirm the ${boxPhrase(W, D, H)} opening.`,
        ...(front.slidingNote ? [front.slidingNote] : []),
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D },
      fitted: {
        ...spec,
        name,
        program: "storage",
        family: "floor-carcase",
        affordances: affordances.includes("cubbies") ? affordances : [...affordances, "cubbies"],
        unit: {
          ...u,
          width: W,
          height: H,
          depth: D,
          doors: front.doors,
          cubbies: openingGrid ? bayCount : cubbyN,
          grid: u.grid ?? (openingGrid ? { cols: openingGrid.cols, rows: openingGrid.rows, cell: openingGrid.cell, family: openingGrid.family } : undefined),
          shelfCount: shelfN,
          drawersPerBank: front.drawers || undefined,
          rod: false,
        },
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "alcove",
        wallType: "wood_stud",
      },
    };
  }

  {
    const ladderStem = ladderShelfTitleStem(prompt.toLowerCase());
    if (ladderStem) return buildLadderShelf(spec, prompt, affordances, ladderStem);
  }
  if (isLitterCabinet(prompt)) {
    return buildLitterCabinet(spec, prompt, affordances);
  }
  {
    const lower = prompt.toLowerCase();
    const held =
      heldCollection(lower) ??
      (/\b(?:vinyl|records|lps|record\s+(?:shelf|shelves|bookshelf|bookcase|storage|cabinet|cube))\b/.test(lower) &&
      /\b(?:shel(?:f|ves)|bookshelf|bookcase|storage|cabinet|cubes?)\b/.test(lower) &&
      !/\b(?:player|turntable|stereo)\b/.test(lower)
        ? "record"
        : null);
    if (held && !/\b(?:wine|bottles?|shoes?|jars?|spices?|plants?)\b/.test(held)) {
      return buildCollectionShelf(spec, prompt, affordances, held);
    }
  }

  // Shoe storage on a floor carcase → cubbies / open bays (not pin shelves).
  // Seat (mudroom) keeps its own cubby bench; hung racks stay hung-open.
  if (
    family !== "seat" &&
    family !== "hung-open" &&
    family !== "hung-cabinet" &&
    (isShoeStorage(prompt) ||
      (family === "floor-carcase" &&
        affordances.includes("cubbies") &&
        wantsShoes(prompt.toLowerCase())))
  ) {
    return buildShoeRack(spec, prompt, affordances);
  }

  if (isRadiatorCover(prompt) || (identityTitleStem(prompt.toLowerCase()) === "Radiator cover")) {
    return buildRadiatorCover(spec, prompt, affordances);
  }

  if ((spec.program === "bench" || family === "seat") && !isDaybed(prompt.toLowerCase()) && !isSeatingLoungeClass(prompt.toLowerCase())) {
    if (/coat/.test(prompt.toLowerCase()) && /bench/.test(prompt.toLowerCase())) {
      return buildCoatBench(spec, prompt, affordances);
    }
    // Storage under the seat only when typed or implied by the class; a plain bench is an open frame.
    {
      const bl = prompt.toLowerCase();
      const storageBench =
        affordances.includes("hooks") ||
        isBootTrayBench(bl) ||
        isBookBinBench(bl) ||
        /window\s*seat|banquette|mudroom|\bentry|hall|foyer|shoes?\b|boots?\b|cubb|storage|\bbays?\b|shel(?:f|ves)|\bbins?\b|basket|cabinet|drawer|\blid\b|\btoys?\b|\bbooks?\b|opening|fitted/.test(bl);
      if (!storageBench) return buildOpenBench(spec, prompt, affordances);
    }
    const innerW = W - P * 2;
    const cubbyN =
      u.cubbies && u.cubbies >= 2 ? u.cubbies : Math.max(2, Math.min(4, Math.round(W / 16)));
    const backT = 0.25;
    const apronH = Math.min(3.5, Math.max(2.5, Math.round((H * 0.2) * 8) / 8));
    const bootTray = isBootTrayBench(prompt.toLowerCase()) || (/boot/.test(prompt.toLowerCase()) && /tray/.test(prompt.toLowerCase()));
    const bookBin = isBookBinBench(prompt.toLowerCase());
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
    panels.push(panel("back", "Back", x0 + P, 0, 0, innerW, H, backT));
    // The bottom shelf is a shoe shelf only on an entry / shoe bench; a window seat's is a plain bottom shelf.
    const lowShelf = /\b(?:shoes?|boots?|entry|entryway|mudroom|hall(?:way)?)\b/i.test(prompt) ? "Shoe shelf" : "Bottom shelf";
    panels.push(panel("bottom", bootTray ? "Boot tray" : bookBin ? "Book bin" : lowShelf, x0 + P, 0, backT, innerW, P, D - backT));
    panels.push(panel("top", "Seat", x0 + P, H - P, backT, innerW, P, D - backT));
    panels.push(
      panel("rail", "Front apron", x0 + P, H - P - apronH, D - P, innerW, apronH, P),
    );
    // Typed drawers are the front under the seat ("bench with drawers"): the bays between the dividers (which carry
    // the seat, as on the cubby bench) take the drawers left to right, stacked when there are more drawers than bays,
    // under the front apron. The head noun keeps it a bench; the drawers are its front.
    const drawerN = asksDrawers(prompt.toLowerCase()) && !bootTray && !bookBin && !affordances.includes("hooks") ? askedDrawerCount(prompt.toLowerCase()) : 0;
    const benchDrawers = drawerN > 0;
    for (let i = 1; i < cubbyN; i++) {
      const x = x0 + (W * i) / cubbyN - P / 2;
      panels.push(
        panel("divider", benchDrawers ? `Bay divider ${i}` : `Cubby divider ${i}`, x, P, backT, P, H - 2 * P, D - backT),
      );
    }
    const openBays = benchDrawers ? Math.max(0, cubbyN - drawerN) : 0;
    if (benchDrawers) {
      let k = 0;
      for (let i = 0; i < cubbyN; i++) {
        const per = Math.floor(drawerN / cubbyN) + (i < drawerN % cubbyN ? 1 : 0);
        if (!per) continue;
        const left = i === 0 ? x0 + P : x0 + (W * i) / cubbyN + P / 2;
        const right = i === cubbyN - 1 ? x0 + W - P : x0 + (W * (i + 1)) / cubbyN - P / 2;
        const bay = drawerSection({ x0: left, innerW: right - left, yBottom: P, yTop: H - P - apronH, depth: D, count: per, width: right - left, shares: false });
        const ids = new Map<number, number>();
        for (const q of bay.panels) {
          const row = Math.round(q.position.y * 1000);
          if (!ids.has(row)) ids.set(row, ++k);
          const n = ids.get(row)!;
          panels.push({ ...q, name: q.type === "drawer" ? (drawerN === 1 ? "Drawer" : `Drawer ${n}`) : drawerN === 1 ? "Drawer front" : `Drawer front ${n}` });
        }
      }
    }
    const wantHooks = affordances.includes("hooks");
    const pegH = wantHooks ? Math.max(10, Math.min(18, Math.round(H * 0.7))) : 0;
    if (wantHooks) {
      // Coat + bench / entry tree: peg rail rises above the seat on the back plane.
      panels.push(panel("rail", "Peg rail", x0, H, 0, W, pegH, P));
      const pegs = Math.max(3, Math.min(8, Math.round(W / 6)));
      pushPegs(panels, pegs, x0, H + Math.max(2, pegH * 0.35), P + 0.04, W, Math.min(3.25, Math.max(2.5, D * 0.22)));
    }
    const sitTitle = sitBenchTitleStem(prompt.toLowerCase());
    const coatBench = wantHooks && /coat/.test(prompt.toLowerCase());
    const stackH = H + pegH;
    // Coat + peg rail uses stacked height; other named sits keep seat H.
    // Class-default densify: bare entry bench must not stamp stock W×H×D as typed.
    const benchStem = coatBench ? "Coat bench" : sitTitle || "Bench";
    const benchH = coatBench ? stackH : H;
    const name = classDefaultDensifyTitle(benchStem, prompt, { width: W, height: benchH, depth: D });
    const benchAssumed = classDefaultAssumedNotes(prompt, benchStem, { width: W, height: benchH, depth: D });
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: stackH, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        bootTray
          ? `${name}. Boot tray bench with a recessed boot tray under the seat and ${cubbyN} bays — the tray and dividers carry the sitting load. ¾" plywood.`
          : bookBin
          ? `${name}. Book bin bench with an open book bin under the seat and ${cubbyN} bays — the bin and dividers carry the sitting load. ¾" plywood.`
          : wantHooks
          ? `${name}. Cubby bench with ${cubbyN} shoe bays and a ${pegH}" peg rail for coats — entry combo, not a hollow box. ¾" plywood.`
          : benchDrawers
          ? `${name}. Sittable bench with ${drawerN} drawer${drawerN === 1 ? "" : "s"} under the seat, below the front apron${openBays ? `, and ${openBays} open bay${openBays === 1 ? "" : "s"}` : ""}. ¾" plywood.`
          : sitTitle === "Window seat"
            ? `${name}. Sittable window seat at ${H}" seat height with ${cubbyN} open bays under the lid line — weight-bearing seat, not a hollow storage box. ¾" plywood.`
          : `${name}. Sittable cubby bench with ${cubbyN} open shoe bays — not a hollow storage box. ¾" plywood.`,
        bootTray
          ? `The boot tray, cubby dividers, and front apron carry sit load so the ${innerW}" seat does not sag. Glue and screw each divider into the seat, boot tray, and back.`
          : bookBin
          ? `The book bin, cubby dividers, and front apron carry sit load so the ${innerW}" seat does not sag. Glue and screw each divider into the seat, book bin, and back.`
          : benchDrawers
          ? `The bay dividers and front apron carry sit load so the ${innerW}" seat does not sag. Glue and screw each divider into the seat, ${lowShelf.toLowerCase()}, and back.`
          : `The cubby dividers and front apron carry sit load so the ${innerW}" seat does not sag. Glue and screw each divider into the seat, ${lowShelf.toLowerCase()}, and back.`,
        wantHooks
          ? `Screw ${Math.max(3, Math.min(8, Math.round(W / 6)))} coat hooks into the peg rail, about 6" on center. Level it on the floor. Guidance only.`
          : sitTitle === "Window seat"
            ? `Set it under the sill at ${H}" seat height. Sit-test before you finish — dividers carry sit load. Guidance only — confirm the ${H}" seat height for the window.`
          : "Level it on the floor. Sit-test before you finish. Guidance only — confirm the seat height for your entry.",
        ...benchAssumed,
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: stackH, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "bench",
        family: "seat",
        affordances,
        unit: {
          ...u,
          width: W,
          height: stackH,
          depth: D,
          doors: false,
          cubbies: cubbyN,
          shelfCount: undefined,
          drawersPerBank: undefined,
          rod: false,
          kneeW: undefined,
          counterH: undefined,
        },
      },
      assumptions: {
        load: "heavy",
        units: "inches",
        installMode: "freestanding",
        wallType: "wood_stud",
      },
    };
  }


  // Pegboard wall panel fitted to an opening — slab panel anatomy (not Yard House wire).
  if (isPegboard(prompt.toLowerCase()) || identityTitleStem(prompt.toLowerCase()) === "Pegboard") {
    const panelD = Math.min(D, Math.max(P, 0.75));
    const board = panel("back", "Pegboard panel", x0, 0, 0, W, H, panelD);
    const holes: { x: number; y: number; r: number }[] = [];
    const step = 4;
    for (let x = step; x < W - 1; x += step) {
      for (let y = step; y < H - 1; y += step) {
        holes.push({ x, y, r: 0.28 });
      }
    }
    board.polygon = {
      plane: "xy",
      pts: [
        [0, 0],
        [W, 0],
        [W, H],
        [0, H],
      ],
      holes,
    };
    panels.push(board);
    pushPegs(panels, Math.max(4, Math.min(8, Math.round(W / 8))), x0, H * 0.55, panelD + 0.04, W, 2.25);
    const name = `Pegboard ${W}" × ${H}"`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: panelD + 2.3 },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Pegboard wall panel fitted to a ${W}" × ${H}" opening — panel anatomy. ¾" pegboard / plywood panel.`,
        "Clear wall mount: screw into studs through the panel. Guidance only — confirm the opening.",
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: panelD, kind: "alcove" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        family: "slab",
        unit: { ...u, width: W, height: H, depth: panelD, doors: false, shelfCount: 0, drawersPerBank: undefined },
      },
      assumptions: { load: "medium", units: "inches", installMode: "wall", wallType: "wood_stud" },
    };
  }

  // Laundry sorter — floor carcase with N real Bin parts (not Storage / open-bay-only).
  if (isLaundrySorter(prompt.toLowerCase()) || identityTitleStem(prompt.toLowerCase()) === "Laundry sorter") {
    const bins = Math.max(2, Math.min(6, spokenBinCount(prompt) ?? 3));
    const backT = P;
    const innerW = W - P * 2;
    const innerD = D - backT;
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
    panels.push(panel("back", "Back", x0 + P, 0, 0, innerW, H, backT));
    panels.push(panel("bottom", "Bottom", x0 + P, 0, backT, innerW, P, innerD));
    panels.push(panel("top", "Top", x0 + P, H - P, backT, innerW, P, innerD));
    for (let i = 1; i < bins; i++) {
      const x = x0 + (W * i) / bins - P / 2;
      panels.push(panel("divider", `Bin divider ${i}`, x, P, backT, P, H - 2 * P, innerD));
    }
    const bayW = Math.round(((W - P * (bins + 1)) / bins) * 10) / 10;
    for (let i = 0; i < bins; i++) {
      const x = x0 + P + (i * (bayW + P));
      panels.push(panel("bay", `Bin ${i + 1}`, x, P, backT, bayW, H - 2 * P, Math.min(4, innerD)));
    }
    const name = `Laundry sorter ${boxPhrase(W, D, H)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Laundry sorter with ${bins} real bins (~${bayW}" wide each). ¾" plywood.`,
        `Glue and screw each bin divider into the top, bottom, and back. The dividers split it into Bin 1–${bins}.`,
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        family: "floor-carcase",
        unit: { ...u, width: W, height: H, depth: D, doors: false, shelfCount: 0, drawersPerBank: undefined, bays: bins },
      },
      assumptions: { load: "medium", units: "inches", installMode: "freestanding", wallType: "wood_stud" },
    };
  }

  // Drying rack — vertical standards + N rungs (not Storage unit without rungs).
  if (isDryingRack(prompt.toLowerCase()) || identityTitleStem(prompt.toLowerCase()) === "Drying rack") {
    const rungs = Math.max(2, Math.min(12, spokenRungCount(prompt) ?? 4));
    const stdD = Math.min(D, Math.max(3, P * 2));
    panels.push(panel("upright", "Left standard", x0, 0, 0, P, H, stdD));
    panels.push(panel("upright", "Right standard", x0 + W - P, 0, 0, P, H, stdD));
    for (let i = 0; i < rungs; i++) {
      const y = rungs === 1 ? H * 0.5 : (i * (H - P * 2)) / (rungs - 1) + P;
      panels.push(panel("rail", `Rung ${i + 1}`, x0 + P, y, 0, W - P * 2, P, D));
    }
    const name = `Drying rack ${boxPhrase(W, D, H)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Drying rack with ${rungs} rungs. ¾" plywood / lumber standards.`,
        `Rungs hold laundry at the typed depth (${D}"). Lag or freestand the standards. Guidance only.`,
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        family: "floor-carcase",
        unit: { ...u, width: W, height: H, depth: D, doors: false, shelfCount: 0, drawersPerBank: undefined },
      },
      assumptions: { load: "medium", units: "inches", installMode: "freestanding", wallType: "wood_stud" },
    };
  }

  // Lumber rack — vertical standards + N arms (not Storage unit without arms).
  if (isLumberRack(prompt.toLowerCase()) || identityTitleStem(prompt.toLowerCase()) === "Lumber rack") {
    const arms = Math.max(2, Math.min(12, spokenArmCount(prompt) ?? 4));
    const stdD = Math.min(D, Math.max(3, P * 2));
    panels.push(panel("upright", "Left standard", x0, 0, 0, P, H, stdD));
    panels.push(panel("upright", "Right standard", x0 + W - P, 0, 0, P, H, stdD));
    for (let i = 0; i < arms; i++) {
      const y = arms === 1 ? H * 0.5 : (i * (H - P * 2)) / (arms - 1) + P;
      panels.push(panel("rail", `Arm ${i + 1}`, x0 + P, y, 0, W - P * 2, P, D));
    }
    const name = `Lumber rack ${boxPhrase(W, D, H)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Lumber rack with ${arms} arms. ¾" plywood / lumber standards.`,
        `Arms hold stock at the typed depth (${D}"). Lag the standards into studs. Guidance only.`,
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        family: "floor-carcase",
        unit: { ...u, width: W, height: H, depth: D, doors: false, shelfCount: 0, drawersPerBank: undefined },
      },
      assumptions: { load: "heavy", units: "inches", installMode: "wall", wallType: "wood_stud" },
    };
  }

  const headboard = (/headboard/.test(prompt.toLowerCase()) || family === "slab") && !isPegboard(prompt.toLowerCase());
  if (headboard) {
    // Typed depth/thickness is real: laminate ¾" plies to the spoken depth.
    // Untyped headboard stays a single ¾" wall slab (freeze: wall-span only).
    const depthTyped =
      /\d[\d.]*\s*(?:in|inch|inches|["″'])?\s*(?:deep|depth|thick)/i.test(prompt) ||
      /\b(?:deep|depth|thick(?:ness)?)\b[^\d]{0,16}\d/i.test(prompt);
    const wantD = depthTyped ? Math.max(P, Math.min(D, 4)) : P;
    const plies = Math.max(1, Math.round(wantD / P));
    const slabD = plies * P;
    const slabH = Math.max(14, H);
    for (let i = 0; i < plies; i++) {
      const label = plies === 1 ? "Headboard" : `Headboard ply ${i + 1}`;
      panels.push(panel("back", label, x0, 0, i * P, W, slabH, P));
    }
    const wallFit = /wall\s*span|fitted to a/.test(prompt.toLowerCase());
    const plyNote =
      plies > 1
        ? ` ${plies}×¾" plywood plies laminated face-to-face to ${slabD}" deep — stock the aisle sells, not a magic thick board.`
        : ` from ¾" plywood.`;
    const name =
      plies > 1 ? `Headboard ${boxPhrase(W, slabD, slabH)}` : `Headboard ${W}" × ${slabH}"`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: slabH, depth: slabD },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        wallFit
          ? `One ${W}" × ${slabH}" headboard fitted to the ${W}" wall span — ${slabH}" tall${plyNote} No box — it sits behind the mattress.`
          : `One ${W}" × ${slabH}" × ${slabD}" headboard${plyNote} No box — it sits behind the mattress.`,
        plies > 1
          ? "Glue the plies face-to-face, clamp flat, then screw into studs. Guidance only."
          : "Screw into studs. Guidance only.",
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: slabH, depth: slabD },
      fitted: { ...spec, unit: { ...u, width: W, height: slabH, depth: slabD, doors: false, shelfCount: 0, drawersPerBank: undefined }, name },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "alcove",
        wallType: "wood_stud",
      },
    };
  }

  const coatLower = prompt.toLowerCase();
  // Key + mail shelf — shelf + hooks below + PDF mount height (not Storage / Picture ledge / portal).
  if (isKeyMailShelf(coatLower)) {
    const railH = Math.max(4, Math.min(H > 4 ? H - P : 6, 10));
    const shelfD = Math.max(4, Math.min(D > 2 ? D : 6, 10));
    const hookSaid = coatLower.match(/(\d+)\s*hooks?/);
    const hookWord = coatLower.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+hooks?\b/);
    const hookWords: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
    const hooks = hookSaid
      ? Math.max(2, Math.min(12, parseInt(hookSaid[1], 10)))
      : hookWord && hookWords[hookWord[1]] != null
        ? Math.max(2, Math.min(12, hookWords[hookWord[1]]))
        : 4;
    const mountFromOpening = Math.round(Math.min(60, Math.max(48, (H > 20 ? H : 54) * 0.7)));
    panels.push(panel("back", "Peg rail", x0, 0, 0, W, railH, P));
    panels.push(panel("top", "Mail shelf", x0, railH, 0, W, P, shelfD));
    const stackH = railH + P;
    const name = `Key and mail shelf ${boxPhrase(W, shelfD, stackH)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: stackH, depth: shelfD },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Key and mail shelf with ${hooks} hooks below the shelf. ¾" plywood.`,
        `Mount height from the wall: ${mountFromOpening}" up from the finished floor (PDF states mount height). Clear wall mount — screw into studs through the rail.`,
        `Screw ${hooks} hooks into the rail below the mail shelf, about 6" on center. Hit studs. Guidance only.`,
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: stackH, depth: shelfD, kind: "alcove" },
      fitted: {
        ...spec,
        unit: {
          ...u,
          width: W,
          height: stackH,
          depth: shelfD,
          doors: false,
          shelfCount: 1,
          drawersPerBank: undefined,
        },
        program: "storage",
        family: "hung-open",
        name,
        affordances: affordances.includes("hooks") ? affordances : [...affordances, "hooks"],
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }

  // Coat hook board — singular board + hooks + PDF mount height (≠ Coat rack / Tool / portal).
  if (isCoatHookBoard(coatLower)) {
    const boardW = W;
    const boardH = Math.max(4, Math.min(H, 12));
    const boardD = Math.max(0.75, Math.min(D, 1.5));
    const hookSaid = coatLower.match(/(\d+)\s*hooks?/);
    const hookWord = coatLower.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+hooks?\b/);
    const hookWords: Record<string, number> = {
      one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    };
    const hooks = hookSaid
      ? Math.max(2, Math.min(12, parseInt(hookSaid[1], 10)))
      : hookWord && hookWords[hookWord[1]] != null
        ? Math.max(2, Math.min(12, hookWords[hookWord[1]]))
        : Math.max(3, Math.min(8, Math.round(boardW / 6)));
    const mountFromOpening = Math.round(Math.min(66, Math.max(54, 60)));
    panels.push(panel("back", "Hook board", x0, 0, 0, boardW, boardH, boardD));
    pushPegs(panels, hooks, x0, Math.max(0.6, boardH * 0.35), boardD + 0.04, boardW, 3.25);
    const name = `Coat hook board ${boardW}" × ${boardH}"`;
    const named = namedStockFromPrompt(prompt);
    const stockId = named && named.category === "lumber" ? named.id : PLY;
    if (stockId !== PLY) {
      for (const pan of panels) pan.materialId = stockId;
    }
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: boardW, height: boardH, depth: boardD + 3.3 },
      instances: [],
      panels,
      primaryMaterialId: stockId,
      notes: [
        `${name}. Wall-mounted coat hook board with ${hooks} hooks — clear wall mount.`,
        `Mount height from the wall: ${mountFromOpening}" up from the finished floor. PDF states mount height. Clear wall mount — screw into studs through the board.`,
        `Screw ${hooks} coat hooks into the board, about 6" on center. Hit studs. Guidance only.`,
        ...(H > boardH + 0.4
          ? [`You typed ${Math.round(H * 10) / 10}" tall. A hook board is a plate, so this one is ${boardH}" tall — not a cabinet that height.`]
          : []),
        ...(D > boardD + 0.4
          ? [`You typed ${Math.round(D * 10) / 10}" deep. The board is ${boardD}" thick plywood, not a ${Math.round(D * 10) / 10}" deep case.`]
          : []),
      ],
      historic: false,
      opening: { width: boardW, height: boardH, depth: boardD, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        family: "hung-open",
        unit: {
          ...u,
          width: boardW,
          height: boardH,
          depth: boardD + 3.3,
          doors: false,
          shelfCount: 0,
          drawersPerBank: undefined,
          rod: false,
        },
        affordances: (spec.affordances ?? []).includes("hooks")
          ? spec.affordances
          : [...(spec.affordances ?? []), "hooks"],
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }

  const portalHook = isPortalHookRail(coatLower);
  const leashRail = isLeashRail(coatLower);
  const pegRail = isPegRail(coatLower);
  const toolRail = isToolRail(coatLower) || leashRail || pegRail;
  const coatRack =
    !/shoe/.test(coatLower) &&
    !/towel/.test(coatLower) &&
    !isCoatCubbyWall(coatLower) &&
    !isCoatHookBoard(coatLower) &&
    !isKeyMailShelf(coatLower) &&
    (portalHook ||
      toolRail ||
      namesCoatHang(coatLower, /rack|rail|rod|tree|peg|hook/) ||
      /hall\s*tree|entry\s*tree/.test(coatLower));
  // Coat + bench stays the seat/cubby path when both are named — hooks affordance flags the pegs.
  if (coatRack && !(/coat/.test(coatLower) && /bench/.test(coatLower)) && !isCoatCubbyWall(coatLower)) {
    if (/hall\s*tree|coat\s*tree|entry\s*tree/.test(coatLower) && !/wall|portal/.test(coatLower)) {
      return buildHallTree(spec, prompt, affordances);
    }
    const portal = portalHook || isDoorPortal(coatLower);
    // Portal dims (e.g. 32×80) are the opening envelope — rail mounts inside, clear swing.
    const portalW = W;
    const portalTriple = prompt.replace(/×/g, "x").match(/(\d+(?:\.\d+)?)\s*(?:x|by)\s*(\d+(?:\.\d+)?)/i);
    const portalH = portal
      ? Math.max(H, portalTriple ? Math.max(parseFloat(portalTriple[1]), parseFloat(portalTriple[2])) : H)
      : H;
    const shelfD = Math.max(3, Math.min(D, portal ? 4 : 12));
    const standing = !portal && H >= 36;
    const railH = portal
      ? Math.max(4, Math.min(6, shelfD + 2))
      : standing
        ? Math.max(24, H - P)
        : Math.max(4, Math.min(H - P, 24));
    panels.push(panel("back", standing ? "Back board" : "Peg rail", x0, 0, 0, portalW, railH, P));
    // Hat shelf is coat/hat language — bare portal hook rails (key rail, …) stay a peg rail only.
    const wantHatShelf = !toolRail && !leashRail && !pegRail && (/coat|hat/.test(coatLower) || (!portalHook && !portal));
    if (wantHatShelf) {
      panels.push(panel("top", "Hat shelf", x0, railH, 0, portalW, P, shelfD));
    }
    const stackH = wantHatShelf ? railH + P : railH;
    const hookSaid = coatLower.match(/(\d+)\s*hooks?/) || (pegRail ? coatLower.match(/(\d+)\s*pegs?/) : null);
    const hookWord =
      coatLower.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+hooks?\b/) ||
      (pegRail ? coatLower.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+pegs?\b/) : null);
    const hookWords: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
    const hooks = hookSaid
      ? Math.max(2, Math.min(12, parseInt(hookSaid[1], 10)))
      : hookWord && hookWords[hookWord[1]] != null
        ? Math.max(2, Math.min(12, hookWords[hookWord[1]]))
        : Math.max(3, Math.min(8, Math.round(portalW / 6)));
    const proudPegs = wantHatShelf && !portal;
    if (!(/rod/.test(coatLower) && !/peg|hook|rack/.test(coatLower))) {
      // A 3¼" peg under a 4–8" hat shelf disappears in the 3/4 view — the piece
      // reads as a tray. Coat pegs run past that shelf, with a stop on the tip.
      const pegZ = P + 0.04;
      const pegLen = proudPegs
        ? Math.round((Math.max(0, shelfD - pegZ) + 3.25) * 8) / 8
        : Math.min(3.25, Math.max(2.25, shelfD - P - 0.35));
      const pegY = proudPegs
        ? Math.max(0.6, railH - 2.25)
        : Math.max(0.5, railH * 0.42);
      pushPegs(panels, hooks, x0, pegY, pegZ, portalW, pegLen, 0.75, proudPegs);
    }
    const mountFromOpening = Math.round(Math.min(60, Math.max(48, portalH * 0.7)));
    const pegNoun = pegRail ? "pegs" : "hooks";
    const label = leashRail
      ? "Leash rail"
      : pegRail
      ? "Peg rail"
      : isToolRail(coatLower)
      ? "Tool rail"
      : portalHook
      ? portalHookRailTitle(coatLower)
      : /rod/.test(coatLower)
        ? "Coat rod"
        : /rail/.test(coatLower)
          ? "Coat rail"
          : "Coat rack";
    const hangNoun = /coat/.test(coatLower) ? "coats" : /key/.test(coatLower) ? "keys" : "hooks";
    const notes = portal
      ? /rod/.test(coatLower) && /coat/.test(coatLower)
        ? [
            `${label} spanning a ${portalW}" × ${portalH}" door portal full width — clear swing. ¾" plywood / rod.`,
            `Mount height from the opening: ${mountFromOpening}" up from the finished floor. Keep clear swing so the door clears the coats.`,
            `Span the full ${portalW}" portal width. Hit studs. Guidance only.`,
          ]
        : [
          `${label} in a ${portalW}" × ${portalH}" door portal — ${hooks} hooks on a ${railH}" peg rail. ¾" plywood.`,
          `Mount height from the opening: ${mountFromOpening}" up from the finished floor. Keep clear swing so the door clears the ${hangNoun}.`,
          `Screw ${hooks} hooks into the rail, about 6" on center. Hit studs. Guidance only.`,
        ]
      : toolRail
        ? [
            leashRail
              ? `Leash rail spanning ${portalW}" — clear wall mount. ${hooks} hooks on a ${railH}" peg rail. ¾" plywood.`
              : pegRail
              ? `Peg rail spanning ${portalW}" — clear wall mount. ${hooks} pegs on a ${railH}" peg rail. ¾" plywood.`
              : `Tool rail spanning ${portalW}" — clear wall mount. ${hooks} hooks on a ${railH}" peg rail. ¾" plywood.`,
            `Mount height from the opening: ${mountFromOpening}" up from the finished floor. PDF states mount height. Clear wall mount — screw into studs through the rail.`,
            leashRail
              ? `Screw ${hooks} hooks into the rail, about 6" on center. Hit studs. Guidance only.`
              : pegRail
              ? `Screw ${hooks} pegs into the rail, about 6" on center. Hit studs. Guidance only.`
              : `Screw ${hooks} hooks into the rail, about 6" on center. Hit studs. Guidance only.`,
          ]
        : [
          standing
            ? `Wall-mounted coat board: ${portalW}" × ${stackH}" with an ${shelfD}" hat shelf. ¾" plywood.`
            : `Wall-mounted ${label.toLowerCase()}: ${portalW}" peg rail (${railH}") with an ${shelfD}" hat shelf. ¾" plywood.`,
          wantHatShelf
            ? `${hooks} pegs stand about 3" past the hat shelf, each with a stop so a coat doesn't slide off. Screw them into the rail, about 6" on center. Hit studs.`
            : `Screw ${hooks} coat hooks into the rail, about 6" on center. Hit studs.`,
          "Guidance only. No leftover shelves. Size follows what you typed.",
        ];
    return {
      id: createId("proj"),
      name: toolRail
        ? `${label} ${portalW}" · ${hooks} ${pegNoun}`
        : portal
        ? /rod/.test(coatLower) && /coat/.test(coatLower)
          ? `${label} ${portalW}" portal · full width`
          : `${label} ${portalW}" portal · ${hooks} hooks`
        : `${label} ${boxPhrase(portalW, shelfD, stackH)}`,
      prompt,
      kind: "closet",
      overall: { width: portalW, height: portal ? portalH : stackH, depth: shelfD },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes,
      historic: false,
      opening: {
        ...spec.opening,
        width: portalW,
        height: portal ? portalH : stackH,
        depth: shelfD,
        kind: portal ? "alcove" : spec.opening.kind,
      },
      fitted: {
        ...spec,
        unit: {
          ...u,
          width: portalW,
          height: portal ? portalH : stackH,
          depth: shelfD,
          doors: false,
          shelfCount: 0,
          drawersPerBank: undefined,
        },
        program: "storage",
        family: "hung-open",
        name: portal
          ? /rod/.test(coatLower) && /coat/.test(coatLower)
            ? `${label} ${portalW}" portal · full width`
            : `${label} ${portalW}" portal · ${hooks} hooks`
          : `${label} ${boxPhrase(portalW, shelfD, stackH)}`,
        affordances: affordances.includes("hooks") ? affordances : [...affordances, "hooks"],
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }

  const hood = /range\s*hood|kitchen\s*hood|extractor\s*hood|\bhood\b/.test(prompt.toLowerCase());
  if (hood) {
    const canopyH = Math.min(12, Math.max(8, Math.round(H * 0.5 * 8) / 8));
    const chimneyH = Math.max(0, H - canopyH);
    const chimneyW = Math.min(W, Math.max(10, Math.round(W * 0.4)));
    const chimneyD = Math.min(D, Math.max(8, Math.round(D * 0.55)));
    const cx = x0 + (W - chimneyW) / 2;
    panels.push(panel("upright", "Left side", x0, 0, 0, P, canopyH, D));
    panels.push(panel("upright", "Right side", x0 + W - P, 0, 0, P, canopyH, D));
    panels.push(panel("back", "Back", x0 + P, 0, 0, W - P * 2, canopyH, P));
    panels.push(panel("rail", "Front apron", x0 + P, 0, D - P, W - P * 2, canopyH, P));
    panels.push(panel("top", "Canopy top", x0 + P, canopyH - P, 0, W - P * 2, P, D));
    if (chimneyH >= 4) {
      panels.push(panel("upright", "Chimney left", cx, canopyH, 0, P, chimneyH, chimneyD));
      panels.push(panel("upright", "Chimney right", cx + chimneyW - P, canopyH, 0, P, chimneyH, chimneyD));
      panels.push(panel("back", "Chimney back", cx + P, canopyH, 0, chimneyW - P * 2, chimneyH, P));
      panels.push(panel("rail", "Chimney front", cx + P, canopyH, chimneyD - P, chimneyW - P * 2, chimneyH, P));
      panels.push(panel("top", "Chimney top", cx + P, canopyH + chimneyH - P, 0, chimneyW - P * 2, P, chimneyD));
    }
    const stackH = canopyH + (chimneyH >= 4 ? chimneyH : 0);
    const name = `Range hood ${boxPhrase(W, D, stackH)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: stackH, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Wall-mounted plywood canopy, open on the bottom, over the cooktop. ¾" plywood.`,
        chimneyH >= 4
          ? `A ${canopyH}" canopy with a ${chimneyH}" chimney against the wall. Open bottom.`
          : "Open-bottom canopy.",
        "Hang on studs above the range. A metal liner and a vent fan are optional and not on this list.",
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: stackH, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        unit: { ...u, height: stackH, depth: D, doors: false, shelfCount: 0, drawersPerBank: undefined },
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "alcove",
        wallType: "wood_stud",
      },
    };
  }


  // Lid-chest class — hinged OR lift-off; never Yard House wire / Storage.
  // Toy chest stays Toy chest; species-named chests (cedar/oak/…) honor species in title + substitute note when densify stays ply.
  // Lift-off / removable / loose lid ≠ piano hinge / Operate swing (universal lid-attachment class).
  // Planter (no lid) and crate (door) stay on their own builders.
  {
    const lidLower = prompt.toLowerCase();
    const lidStem = identityTitleStem(lidLower);
    const liftOff = !isOpenTopChest(lidLower) && (isLiftOffLidPrompt(lidLower) || isLiftOffLidChest(lidLower));
    const openTop = isOpenTopChest(lidLower);
    if (
      isHingedLidChest(lidLower) ||
      isLiftOffLidChest(lidLower) ||
      openTop ||
      lidStem === "Toy chest" ||
      (lidStem === "Chest" && /hinged\s*lid|\blid\b/.test(lidLower))
    ) {
      const toy = isToyChest(lidLower) || lidStem === "Toy chest";
      const innerW = W - P * 2;
      panels.push(panel("upright", "Left side", x0, 0, 0, P, H, D));
      panels.push(panel("upright", "Right side", x0 + W - P, 0, 0, P, H, D));
      panels.push(panel("back", "Back", x0 + P, 0, 0, innerW, H, P));
      panels.push(panel("rail", "Front", x0 + P, 0, D - P, innerW, openTop ? H : H - P, P));
      panels.push(panel("bottom", "Bottom", x0 + P, 0, P, innerW, P, D - P * 2));
      // Hinged Operate matches /^Lid\b/; lift-off uses "Lift-off lid" so no Open/Shut swing. Open top: no lid.
      if (!openTop) panels.push(panel("top", liftOff ? "Lift-off lid" : "Lid", x0, H - P, 0, W, P, D));
      const stem = honorSpeciesInTitle(toy ? "Toy chest" : isStorageBox(lidLower) ? storageBoxTitleStem(lidLower) : "Chest", prompt);
      // Class-default densify honesty — bare "cedar chest with hinged lid" must not stamp stock W×H×D as typed.
      const chestAxes = typedClassDefaultAxes(prompt);
      const name =
        chestAxes.width && chestAxes.height && chestAxes.depth
          ? `${stem} ${boxPhrase(W, D, H)}`
          : stampTypedAxesTitle(stem, chestAxes, { width: W, height: H, depth: D });
      const chestAssumed: string[] = [];
      if (!chestAxes.width) {
        chestAssumed.push(`Assumed ${W}" wide (chest class default) — type a width to lock it.`);
      }
      if (!chestAxes.height) {
        chestAssumed.push(`Assumed ${H}" tall (chest class default) — type a height to lock it.`);
      }
      if (!chestAxes.depth) {
        chestAssumed.push(`Assumed ${D}" deep (chest class default) — type a depth to lock it.`);
      }
      // Multi-lid / dual / split — densify stays one Lid panel; never silent-collapse.
      if (isMultiLidPrompt(lidLower) && !openTop) {
        const n = spokenLidCount(lidLower);
        const asked =
          n != null && n >= 2
            ? `${n} lids`
            : /\bsplit\b/i.test(lidLower)
              ? "split lid"
              : /\bdual\b/i.test(lidLower)
                ? "dual lids"
                : "multi-lid";
        chestAssumed.push(
          `Assumed one lid — typed ${asked} isn't separate geometry yet. It is built as a single lid panel.`,
        );
      }
      const chestSizeTalk =
        chestAxes.width && chestAxes.height && chestAxes.depth
          ? `Honor typed ${W}" wide × ${D}" deep × ${H}" tall.`
          : "Class defaults fill untyped axes — type Measure to lock size.";
      const priorAff: HouseAffordance[] = spec.affordances ?? [];
      const lidAff: HouseAffordance[] = liftOff || openTop
        ? priorAff.filter((a) => a !== "hinged-lid")
        : priorAff.includes("hinged-lid")
          ? priorAff
          : [...priorAff, "hinged-lid"];
      return {
        id: createId("proj"),
        name,
        prompt,
        kind: "closet",
        overall: { width: W, height: H, depth: D },
        instances: [],
        panels,
        primaryMaterialId: PLY,
        notes: (() => {
          // A species typed against a sheet word is said on Buy, not here.
          const sub = speciesOfSheetPhrase(prompt).length
            ? null
            : speciesStockHonestyTalk(prompt, '¾" plywood') ?? speciesSubstituteNote(prompt, '¾" plywood');
          if (openTop) {
            return [
              `${name}. Open-top ${toy ? "toy chest" : stem.toLowerCase()} — floor main box with no lid, so there is no piano hinge or lid stay. ¾" plywood.`,
              ...chestAssumed,
              ...(sub ? [sub] : []),
              "Guidance only — round over the top edges; nothing closes over the opening.",
            ];
          }
          if (liftOff) {
            return [
              toy
                ? `${name}. Lift-off-lid toy chest — floor main box with a removable lid (no piano hinge). ¾" plywood.`
                : `${name}. Lift-off-lid chest — floor main box with a removable lid (no piano hinge). ¾" plywood.`,
              `Lift-off lid ${W}" × ${D}". ${chestSizeTalk} The lid sits on the main box and lifts straight off — not hinged along the back edge. No piano hinge or lid stay.`,
              ...chestAssumed,
              ...(sub ? [sub] : []),
              "Guidance only — lift the lid off and set it back on.",
            ];
          }
          return [
            toy
              ? `${name}. Hinged-lid toy chest — floor main box with a real lid on a piano hinge along the back edge. ¾" plywood.`
              : `${name}. Hinged-lid chest — floor main box with a real lid on a piano hinge along the back edge. ¾" plywood.`,
            `Lid ${W}" × ${D}". ${chestSizeTalk} Piano hinge (a long continuous hinge) along the back edge of the lid into the main box back/top edge. Add a lid stay so the lid cannot slam.`,
            ...chestAssumed,
            ...(sub ? [sub] : []),
            "Guidance only — open/close test the lid. Soft-close optional.",
          ];
        })(),
        historic: false,
        opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
        fitted: {
          ...spec,
          name,
          program: "storage",
          family: "floor-carcase",
          affordances: lidAff,
          cueNotes: [...(spec.cueNotes ?? []), ...(openTop ? formChangeNotes(lidLower, stem, { lid: true }) : [])],
          unit: { ...u, width: W, height: H, depth: D, doors: false, shelfCount: 0, drawersPerBank: undefined },
        },
        assumptions: { load: "medium", units: "inches", installMode: "freestanding", wallType: "wood_stud" },
      };
    }
  }

  // Planter box — open top (no lid / doors); honor typed W×D×H; never Wire skeleton cube.
  if (isPlanterBox(prompt.toLowerCase()) || identityTitleStem(prompt.toLowerCase()) === "Planter box") {
    const innerW = W - P * 2;
    panels.push(panel("upright", "Left side", x0, 0, 0, P, H, D));
    panels.push(panel("upright", "Right side", x0 + W - P, 0, 0, P, H, D));
    panels.push(panel("back", "Back", x0 + P, 0, 0, innerW, H, P));
    panels.push(panel("rail", "Front", x0 + P, 0, D - P, innerW, H, P));
    // A bed sits on the soil it holds: four sides, open below. A box carried on a deck or sill keeps its bottom.
    const onSoil = /\b(?:raised|garden|flower)\s*(?:garden\s*)?bed\b/.test(prompt.toLowerCase());
    if (!onSoil) panels.push(panel("bottom", "Bottom", x0 + P, 0, P, innerW, P, D - P * 2));
    const name = `Planter box ${boxPhrase(W, D, H)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        onSoil
          ? `${name}. Four sides set straight on the ground, open top and open bottom so roots reach the soil below.`
          : `${name}. Open top planter box — bottom + four sides, no lid and no doors. Soil / planting volume. ¾" plywood.`,
        `Open top: fill with soil; typed ${W}" wide × ${D}" deep × ${H}" tall. Not a Wire-frame skeleton and not a sealed storage cube.`,
        ...(onSoil && !/(?:tall|high|height)\b/i.test(prompt) ? [`The ${inchFrac(H)}" walls are ${Math.round(H / boardFace(prompt.toLowerCase()))} whole courses of ${inchFrac(boardFace(prompt.toLowerCase()))}" boards, so no board is ripped. Type a height to change it.`] : []),
        "Guidance only — set level outdoors. Drainage holes optional.",
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        program: "storage",
        family: "floor-carcase",
        unit: { ...u, width: W, height: H, depth: D, doors: false, shelfCount: 0, drawersPerBank: undefined },
      },
      assumptions: { load: "medium", units: "inches", installMode: "freestanding", wallType: "wood_stud" },
    };
  }

  const crateLower = prompt.toLowerCase();
  const crate = /crate|dog\s*-?\s*house|doghouse|kennel/.test(crateLower);
  if (crate) {
    // A crate for a stored item (LP records) is an open-top carry crate sized to the item, not a kennel.
    const held = /\bcrates?\b/.test(crateLower) && !PET_ANIMAL.test(crateLower) ? purposeOf(prompt) : null;
    if (held) return buildItemCrate(prompt, held);
    // A pet crate is about 0.7× its length tall and 0.65× deep unless those are typed.
    const petCrate = /\bcrates?\b/.test(crateLower) && PET_ANIMAL.test(crateLower);
    const said = (w: string) => new RegExp(String.raw`\d\s*(?:"|in(?:ch(?:es)?)?|ft|feet|foot|')?\s*(?:${w})\b`).test(crateLower);
    const cH = petCrate && !said("tall|high") ? Math.round(W * 0.7) : H;
    const cD = petCrate && !said("deep") ? Math.round(W * 0.65) : D;
    const innerW = W - P * 2;
    const doorGap = 1.5;
    // Door sits on the floor (y = P); clear opening to top underside is cH − 2P.
    // Size the door for a real spoken top air gap (not cH − P − gap, which only leaves T).
    const doorH = Math.max(12, cH - 2 * P - doorGap);
    const slatSide = (x: number, name: string) => {
      panels.push(panel("upright", `${name} front post`, x, 0, cD - P, P, cH, P));
      panels.push(panel("upright", `${name} back post`, x, 0, 0, P, cH, P));
      const n = Math.max(3, Math.min(5, Math.round(cH / 7)));
      for (let i = 0; i < n; i++) {
        const y = 2 + ((cH - 6) * i) / Math.max(1, n - 1);
        panels.push(panel("rail", `${name} slat ${i + 1}`, x, y, P, P, 2, cD - P * 2));
      }
    };
    slatSide(x0, "Left");
    slatSide(x0 + W - P, "Right");
    const backN = Math.max(3, Math.min(5, Math.round(cH / 7)));
    for (let i = 0; i < backN; i++) {
      const y = 2 + ((cH - 6) * i) / Math.max(1, backN - 1);
      panels.push(panel("rail", `Back slat ${i + 1}`, x0 + P, y, 0, innerW, 2, P));
    }
    panels.push(panel("bottom", "Floor", x0 + P, 0, P, innerW, P, cD - P));
    panels.push(panel("top", "Top", x0 + P, cH - P, P, innerW, P, cD - P));
    const [leaf] = doorLeaves({ x: x0 + P, w: innerW, count: 1 });
    const doorW = leaf.w;
    const door = panel("door", "Door", leaf.x, P, cD - P, doorW, doorH, P);
    const holes: { x: number; y: number; r: number }[] = [];
    const cols = Math.max(2, Math.round(doorW / 6));
    const rows = Math.max(3, Math.round(doorH / 6));
    const r = Math.min(1.5, doorW / (cols + 3));
    for (let c = 1; c <= cols; c++) {
      for (let row = 1; row <= rows; row++) {
        holes.push({ x: (doorW * c) / (cols + 1), y: (doorH * row) / (rows + 1), r });
      }
    }
    door.polygon = {
      plane: "xy",
      pts: [
        [0, 0],
        [doorW, 0],
        [doorW, doorH],
        [0, doorH],
      ],
      holes,
    };
    panels.push(door);
    const dog = /dog/.test(crateLower);
    // The head word typed names it: a dog crate stays a crate, a dog house a house.
    const headWord = /kennel/.test(crateLower) ? "Kennel" : /\bcrates?\b/.test(crateLower) ? "crate" : "house";
    const name = `${headWord === "Kennel" ? "Kennel" : dog ? `Dog ${headWord}` : headWord === "crate" ? "Crate" : "Dog house"} ${boxPhrase(W, cD, cH)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: cH, depth: cD },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. Wooden kennel the dog goes inside — slatted sides and back, a floor, a top, and a hinged door with a grid of air holes. ¾" plywood. No shelves.`,
        `The door is ${doorH}" tall, leaving a ${doorGap}" air gap at the top. Drill three 1½" holes near the top of each side and the back so it can breathe.`,
        "Latch the door with a barrel bolt. Sits on the floor. Not a bookcase.",
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: cH, depth: cD, kind: "room" },
      fitted: {
        ...spec,
        name,
        unit: { ...u, height: cH, depth: cD, doors: true, shelfCount: 0, drawersPerBank: undefined },
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "freestanding",
        wallType: "wood_stud",
      },
    };
  }

  const island = /island/.test(prompt.toLowerCase());
  if (island) {
    const kickH = 3.5;
    const counterT = 1.5;
    const boxH = Math.max(24, H - counterT);
    const innerW = W - P * 2;
    const midY = kickH + (boxH - kickH) / 2;
    const islandLower = prompt.toLowerCase();
    // Front sections: an island has a drawer row under the counter and doors below it on its front face, unless the
    // ask takes them away (or asks for open shelving). Typed counts win; the doors and drawers close their own openings.
    const openIsland = /\bopen\b/.test(islandLower) && !asksDoors(islandLower);
    const nDrawers = isNoDrawersPrompt(islandLower) || openIsland ? 0 : layoutDrawerCount(islandLower) ?? spokenDrawerCount(islandLower) ?? Math.ceil(W / 36 - 1e-6);
    const nDoors = isNoDoorsPrompt(islandLower) || openIsland || !doorsKept(islandLower, true) ? 0 : countSliding(W, typedDoorCount(islandLower) ?? (W > 28 ? 2 : 1));
    const closed = nDrawers > 0 || nDoors > 0;
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, boxH, D));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, boxH, D));
    panels.push(panel("bottom", "Bottom shelf", x0 + P, kickH, 0, innerW, P, D));
    if (closed) panels.push(panel("back", "Back", x0 + P, kickH, 0, innerW, boxH - kickH, 0.25));
    let doorTop = boxH;
    let shelfY = midY;
    if (nDrawers > 0) {
      const sec = drawerSection({ x0: x0 + P, innerW, yBottom: kickH + P, yTop: boxH, depth: D, count: nDrawers, width: W, shares: nDoors > 0 });
      panels.push(...sec.panels);
      doorTop = sec.y0 - P / 2;
      shelfY = sec.belowTop != null ? kickH + P + (sec.belowTop - kickH - P - P) / 2 : -1;
    }
    if (shelfY > 0) panels.push(panel("shelf", "Shelf", x0 + P, shelfY, closed ? 0.25 : 0, innerW, P, closed ? D - 0.25 : D));
    for (const leaf of nDoors > 0 ? doorLeaves({ x: x0, w: W, count: nDoors }) : []) {
      const rise = doorRise(kickH, doorTop - kickH);
      panels.push(panel("door", leaf.name, leaf.x, rise.y, D - P, leaf.w, rise.h, P));
    }
    panels.push(panel("kick", "Front toekick", x0 + P, 0, D - kickH, innerW, kickH, P));
    panels.push(panel("kick", "Back toekick", x0 + P, 0, 0, innerW, kickH, P));
    panels.push(panel("counter", "Counter", x0, boxH, 0, W, counterT, D));
    const stackH = boxH + counterT;
    const fronts = [nDrawers ? `${nDrawers} drawer${nDrawers === 1 ? "" : "s"} under the counter` : "", nDoors ? `${nDoors === 1 ? "a door" : `${nDoors} doors`} below${nDrawers ? " them" : ""}` : ""].filter(Boolean).join(" and ");
    return {
      id: createId("proj"),
      name: `Kitchen island ${boxPhrase(W, D, stackH)}`,
      prompt,
      kind: "closet",
      overall: { width: W, height: stackH, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        closed
          ? `Kitchen island ${boxPhrase(W, D, stackH)}. ${fronts[0].toUpperCase()}${fronts.slice(1)} on the front face, a ¼" back. ¾" plywood carcase; ${counterPlies(panels.find((p) => p.type === "counter"))}; 3½" toekick.`
          : `Kitchen island ${boxPhrase(W, D, stackH)}. Open both sides — no back. ¾" plywood carcase; ${counterPlies(panels.find((p) => p.type === "counter"))}; 3½" toekick.`,
        shelfY > 0 ? `Bottom shelf and one middle shelf are glued in.` : "The bottom shelf is glued in.",
        "Guidance only — level it on the floor. Confirm the real kitchen.",
        ...(slidingDoorNote ? [slidingDoorNote] : []),
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: stackH, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name: `Kitchen island ${boxPhrase(W, D, stackH)}`,
        unit: { ...u, height: stackH, depth: D, doors: nDoors > 0, shelfCount: shelfY > 0 ? 1 : 0, drawersPerBank: nDrawers || undefined, counterH: stackH },
      },
      assumptions: {
        load: "heavy",
        units: "inches",
        installMode: "freestanding",
        wallType: "wood_stud",
      },
    };
  }

  const lowerPrompt = prompt.toLowerCase();
  // Plain wall shelves (not jar/spice/wine racks, not cabinets) sit on cleats — same honesty as floating.
  const wallShelfCleats =
    /wall/.test(lowerPrompt) &&
    /shel(?:f|ves)\b/.test(lowerPrompt) &&
    !/cabinet|jar|spice|wine|bottle|rack for|media|picture|bedside|cubb/.test(lowerPrompt) &&
    // "bookshelf in the wall nook" is the fitted bookcase in that opening, not cleated wall shelves.
    !isStorageInOpening(lowerPrompt);
  // A wall or floating shelf cut from a typed ¾" board is one board deep (1×8 → 7 ¼") unless a depth is typed.
  const shelfFace = (/floating|wall-?mounted/.test(lowerPrompt) || wallShelfCleats) && /shel/.test(lowerPrompt) ? typedBoardFace(prompt) : null;
  if (shelfFace) {
    const one = /\bshelf\b/.test(lowerPrompt) && !/\bshelves\b/.test(lowerPrompt) && (spokenTierCount(lowerPrompt) ?? 1) <= 1;
    const said = `${one ? "The shelf is" : "Each shelf is"} ${inchFrac(shelfFace.face)}" deep, worked out from the ${shelfFace.stock}'s real face. Type a depth to change it.`;
    // The parse measured its board line against another default; this line is the one the shelves are built to.
    spec = { ...spec, cueNotes: [...(spec.cueNotes ?? []).filter((c) => !/^The ¾" parts are one /.test(c)), ...(depthTypedIn(prompt) ? [] : [said])] };
  }
  // Cleat-mounted singular wall shelf: honor typed W×D×thickness as ONE shelf (not multi stack).
  const shelfThick = spokenShelfThickness(prompt);
  const singularCleatShelf =
    wallShelfCleats &&
    /\bshelf\b/.test(lowerPrompt) &&
    !/\bshelves\b/.test(lowerPrompt) &&
    (/cleat/.test(lowerPrompt) || shelfThick != null || /singular|single/.test(lowerPrompt));
  if (singularCleatShelf) {
    const cleatH = 2.5;
    const depthTyped = depthTypedIn(prompt);
    const Df = depthTyped ? D : shelfFace?.face ?? Math.min(D, 8);
    const T = shelfThick != null ? shelfThick : P;
    // Ledger cleat against the wall; one thick shelf sits on it and screws down.
    panels.push(panel("rail", "Wall cleat", x0, 0, 0, W, cleatH, P));
    // The shelf rests on the cleat and runs back to the wall, so its depth is the whole depth.
    const Do = Df;
    // A typed thickness is the typed height (48x8x2); otherwise the height is the cleat and the shelf on it.
    const Ho = shelfThick != null ? T : cleatH + T;
    panels.push(panel("shelf", "Shelf", x0, cleatH, 0, W, T, Do));
    const name = `Wall shelf ${boxPhrase(W, Do, Ho)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: Ho, depth: Do },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. One cleat-mounted wall shelf (${T}" thick) on a Wall cleat. ¾" plywood (laminate plies when thicker than stock).`,
        "Mount the cleat to studs; the shelf screws down onto the cleat and holds tight to the wall. Guidance only — confirm the wall type.",
        "Guidance only — hit a stud. Drywall anchors will not hold a loaded shelf.",
      ],
      historic: false,
      opening: { width: W, height: Ho, depth: Do, kind: "room" },
      fitted: {
        ...spec,
        name,
        unit: { ...u, width: W, height: Ho, depth: Do, doors: false, drawersPerBank: undefined, shelfCount: 1 },
        opening: { width: W, height: Ho, depth: Do, kind: "room" },
        affordances: (spec.affordances ?? []).includes("cleats")
          ? spec.affordances
          : [...(spec.affordances ?? []), "cleats"],
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }
  // Spoken N brackets on a wall/floating shelf: shelf board + N ply brackets.
  // Not a cleat + tall Shelf backstop (that lied when people typed "two brackets").
  const bracketN = spokenBracketCount(prompt);
  if (
    bracketN != null &&
    /shel/.test(lowerPrompt) &&
    (/floating|wall-?mounted|wall\s+shel/.test(lowerPrompt) || wallShelfCleats) &&
    !/cabinet|jar|spice|wine|bottle|media|picture|bedside|cubb|bookcase|bookshelf/.test(lowerPrompt)
  ) {
    const depthTyped = depthTypedIn(prompt);
    const Df = depthTyped ? D : shelfFace?.face ?? Math.min(D, 8);
    const heightTyped = /(?:tall|high|height)\b/i.test(prompt);
    // Bracket rise: typed tall wins; else ~6–8″ under the shelf (not a silent 18″ backstop).
    const bracketH = heightTyped
      ? Math.max(4, Math.min(H > P ? H - P : H, 16))
      : Math.min(8, Math.max(6, Df));
    const outH = bracketH + P;
    const bracketD = Math.max(3, Math.min(Df - 0.25, Df));
    // Shelf sits on the brackets; thin ply brackets are type=rail (Arm / cleat class).
    panels.push(panel("shelf", "Shelf", x0, bracketH, 0, W, P, Df));
    const inset = Math.min(4, Math.max(2, W * 0.08));
    const span = Math.max(0, W - inset * 2 - P);
    for (let i = 0; i < bracketN; i++) {
      const t = bracketN === 1 ? 0.5 : i / (bracketN - 1);
      const bx = x0 + inset + t * span;
      const label = bracketN === 1 ? "Bracket" : `Bracket ${i + 1}`;
      panels.push(panel("rail", label, bx, 0, 0, P, bracketH, bracketD));
    }
    const floatStem = /floating/.test(lowerPrompt) ? "Floating shelf" : "Wall shelf";
    const name = classDefaultDensifyTitle(floatStem, prompt, { width: W, height: outH, depth: Df });
    const assumed = classDefaultAssumedNotes(prompt, floatStem, { width: W, height: outH, depth: Df }).filter((n) => !shelfFace || !/" deep \(/.test(n));
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: outH, depth: Df },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. One ${W}" × ${Df}" shelf on ${bracketN} plywood bracket${bracketN === 1 ? "" : "s"}. ¾" plywood.`,
        `Lag each bracket into studs; sit the shelf on the brackets and screw down. Guidance only — confirm the wall type.`,
        "Guidance only — hit a stud. Drywall anchors will not hold a loaded shelf.",
        ...assumed,
      ],
      historic: false,
      opening: { width: W, height: outH, depth: Df, kind: "room" },
      fitted: {
        ...spec,
        name,
        unit: {
          ...u,
          width: W,
          height: outH,
          depth: Df,
          doors: false,
          drawersPerBank: undefined,
          shelfCount: 1,
        },
        opening: { width: W, height: outH, depth: Df, kind: "room" },
        affordances: (spec.affordances ?? []).includes("brackets")
          ? spec.affordances
          : [...(spec.affordances ?? []), "brackets"],
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }

  const floating =
    ((/floating|wall-?mounted/.test(lowerPrompt) || wallShelfCleats) && /shel/.test(lowerPrompt));
  if (floating) {
    const wantsLip =
      /\blip\b|with\s+(?:a\s+)?lip|front\s+lip|jar\s+lip/.test(lowerPrompt) &&
      !/jar\s+rack|spice|bottle/.test(lowerPrompt);
    const singularShelf =
      /\bshelf\b/.test(lowerPrompt) && !/\bshelves\b/.test(lowerPrompt);
    // Honor a spoken shelf / tier count first ("wall shelf with 2 tiers"), then the singular noun —
    // never invent a multi stack for one floating shelf.
    const spokenN = spokenTierCount(lowerPrompt);
    const n = Math.max(
      1,
      Math.min(8, spokenN ?? (singularShelf ? 1 : u.shelfCount && u.shelfCount > 0 ? u.shelfCount : 3)),
    );
    const cleatH0 = 2.5;
    const depthTyped = depthTypedIn(prompt);
    const Df = depthTyped ? D : shelfFace?.face ?? Math.min(D, 8);
    // Typed overall H wins — densify lip/backstop/spacers so envelope AABB == typed H
    // (do not invent gap=10 stacks that overshoot, then hide behind snapHud).
    // Only a typed height is an envelope: an untyped class height never invents a tall backstop.
    const heightTyped = /(?:tall|high|height)\b/i.test(lowerPrompt);
    const envelopeH = Math.max(
      H > 0 && (heightTyped || n > 1) ? H : n === 1 ? (wantsLip ? 6 : P) : n * (cleatH0 + P) + Math.max(0, n - 1) * 10,
      n === 1 ? (wantsLip ? P + 2 : P) : n * (P + 1.5),
    );
    const lipH = wantsLip
      ? Math.min(1.25, Math.max(0.75, Math.min(envelopeH - cleatH0 - P, 1.25)))
      : 0;

    if (n === 1) {
      // Typed tall / lip / multi-stack envelope need a type=back face (rails drop out of AABB).
      // Bare floating with untyped thin H stays shelf+cleat — no silent 18″ Shelf backstop.
      const heightTypedFloat = /(?:tall|high|height)\b/i.test(lowerPrompt);
      const useEnvelope =
        wantsLip ||
        heightTypedFloat ||
        (n === 1 && envelopeH > cleatH0 + P + 0.5) ||
        (n > 1 && envelopeH > P + 0.1);
      const outH = useEnvelope ? envelopeH : P;
      const cleatH = Math.min(cleatH0, Math.max(1.5, outH - P - (wantsLip ? lipH : 0)));
      // Wall, then the backstop (when there is one), then the shelf resting on the cleat under its back
      // edge: that whole depth is the size, and a typed depth is that whole depth.
      const behind = useEnvelope ? P : 0;
      const Do = depthTyped ? Df : Df + behind;
      const Ds = Do - behind;
      panels.push(panel("rail", "Wall cleat", x0, 0, behind, W, cleatH, P));
      panels.push(panel("shelf", "Shelf", x0, cleatH, behind, W, P, Ds));
      if (wantsLip) {
        panels.push(panel("rail", "Front lip", x0, cleatH + P, Do - P, W, lipH, P));
      }
      // Soft leftover: envelopePanels drops rails — without a type=back face, AABB collapses
      // to shelf ply (or ignores typed H). Shelf backstop spans typed overall H (media/bedside).
      if (useEnvelope) {
        panels.push(panel("back", "Shelf backstop", x0, 0, 0, W, outH, P));
      }
      const floatStem = /floating/.test(lowerPrompt) || wantsLip ? "Floating shelf" : "Wall shelf";
      // The title is the model's whole size.
      const outHm = Math.max(outH, cleatH + P);
      // A bare "floating shelf" keeps the stem (every axis is a class default, said in the notes).
      const ax = typedClassDefaultAxes(prompt);
      const bare = isClassDefaultDensifyPrompt(prompt) && !ax.width && !ax.height && !ax.depth && !shelfFace;
      const name = bare ? floatStem : `${floatStem} ${boxPhrase(W, Do, outHm)}`;
      // Wall shelf legacy stamped W×D×P — densify gate only covers floating shelf class.
      const floatAssumed = classDefaultAssumedNotes(prompt, floatStem, { width: W, height: outHm, depth: Do }).filter((n) => !shelfFace || !/" deep \(/.test(n));
      return {
        id: createId("proj"),
        name,
        prompt,
        kind: "closet",
        overall: { width: W, height: outHm, depth: Do },
        instances: [],
        panels,
        primaryMaterialId: PLY,
        notes: [
          wantsLip
            ? `One cleat-mounted ${inchFrac(W)}" × ${inchFrac(Ds)}" floating shelf with a front lip and a Shelf backstop spanning ${inchFrac(outH)}", the typed overall height. ¾" plywood.`
            : `One cleat-mounted ${inchFrac(W)}" × ${inchFrac(Ds)}" ${/floating/.test(lowerPrompt) ? "floating" : "wall"} shelf on a Wall cleat${useEnvelope ? `, with a Shelf backstop ${inchFrac(outH)}" tall${heightTypedFloat ? " (typed)" : ""}` : ""}. ¾" plywood.${useEnvelope ? "" : " Just the shelf and its cleat."}`,
          "Mount the cleat to studs; the shelf screws down onto the cleat and holds tight to the wall. Guidance only — confirm the wall type.",
          "Guidance only — hit a stud. Drywall anchors will not hold a loaded shelf.",
          ...floatAssumed,
        ],
        historic: false,
        opening: { width: W, height: outHm, depth: Do, kind: "room" },
        fitted: {
          ...spec,
          name,
          unit: {
            ...u,
            width: W,
            height: outHm,
            depth: Do,
            doors: false,
            drawersPerBank: undefined,
            shelfCount: 1,
          },
          opening: { width: W, height: outHm, depth: Do, kind: "room" },
          affordances: (spec.affordances ?? []).includes("cleats")
            ? spec.affordances
            : [...(spec.affordances ?? []), "cleats"],
        },
        assumptions: {
          load: "medium",
          units: "inches",
          installMode: "wall",
          wallType: "wood_stud",
        },
      };
    }

    // Multi floating / wall shelves: N separate shelves, each on its own wall cleat hidden behind a
    // front fascia. Every opening clears a usable height (SHELF_MIN_CLEAR). A typed height is the
    // envelope (the size wins); when the spoken count does not fit, fewer shelves are built and the
    // notes state the shortfall.
    const heightTypedStack = /(?:tall|high|height)\b/i.test(lowerPrompt);
    const cleatH = cleatH0;
    const fasciaH = cleatH + P;
    let nBuilt = n;
    let pitch = SHELF_DEFAULT_CLEAR + P;
    if (heightTypedStack && n > 1) {
      const room = Math.max(0, envelopeH - cleatH - P);
      const fit = Math.max(1, Math.floor(room / (SHELF_MIN_CLEAR + P) + 1e-6) + 1);
      nBuilt = Math.min(n, fit);
      pitch = nBuilt > 1 ? room / (nBuilt - 1) : 0;
    }
    const gap = pitch - P;
    // With a typed-height backstop on the wall, the cleats screw through it (one ply forward).
    const zOff = heightTypedStack ? P : 0;
    for (let i = 0; i < nBuilt; i++) {
      const y = Math.round(i * pitch * 16) / 16;
      const label = ` ${i + 1}`;
      panels.push(panel("rail", `Wall cleat${label}`, x0, y, zOff, W, cleatH, P));
      panels.push(panel("shelf", `Shelf${label}`, x0, y + cleatH, zOff, W, P, Df - zOff));
      // Fascia under the front edge hides the cleat: the shelf reads as a floating slab.
      panels.push(panel("rail", `Front fascia${label}`, x0, y, Df - P, W, wantsLip ? fasciaH + 1 : cleatH, P));
    }
    const stackTop = Math.round(((nBuilt - 1) * pitch + cleatH + P) * 16) / 16;
    // A typed height keeps the backstop so the envelope matches what was typed.
    if (heightTypedStack) panels.push(panel("back", "Shelf backstop", x0, 0, 0, W, envelopeH, P));
    void lipH;
    const stackH = heightTypedStack ? envelopeH : stackTop;
    const name = /floating/.test(lowerPrompt)
      ? `Floating shelves ${boxPhrase(W, Df, stackH)}`
      : `Wall shelves ${boxPhrase(W, Df, stackH)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: stackH, depth: Df },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${nBuilt} separate ${inchFrac(W)}" × ${inchFrac(Df)}" ${/floating/.test(lowerPrompt) ? "floating" : "wall"} shelves, each on its own wall cleat hidden behind a front fascia${wantsLip ? " that stands up as a lip" : ""}. ¾" plywood.${heightTypedStack ? ` The Shelf backstop spans the typed ${inchFrac(stackH)}".` : ""}`,
        `Shelves sit ${inchFrac(pitch)}" apart top to top, leaving ${inchFrac(gap)}" clear between them. Each cleat screws into at least two studs with 3" structural screws; the shelf screws down onto its cleat.`,
        ...(nBuilt < n ? [`${n} shelves were asked; ${nBuilt} fit in the typed ${inchFrac(envelopeH)}" with at least ${SHELF_MIN_CLEAR}" clear between shelves. The size wins — add height for the rest.`] : []),
        "Guidance only — hit a stud. Confirm the wall type.",
      ],
      historic: false,
      opening: { width: W, height: stackH, depth: Df, kind: "room" },
      fitted: {
        ...spec,
        name,
        unit: { ...u, width: W, height: stackH, depth: Df, doors: false, drawersPerBank: undefined, shelfCount: nBuilt },
        opening: { width: W, height: stackH, depth: Df, kind: "room" },
        affordances: (spec.affordances ?? []).includes("cleats")
          ? spec.affordances
          : [...(spec.affordances ?? []), "cleats"],
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "wall",
        wallType: "wood_stud",
      },
    };
  }


  // Multi-drawer nightstand (spoken "two drawers") uses the general bank path below.
  // Spoken no-drawers: skip the one-drawer nightstand special (was silent-collapsing via drawersPerBank==null).
  if (
    nightstand &&
    !isNoDrawersPrompt(prompt.toLowerCase()) &&
    (u.drawersPerBank == null || u.drawersPerBank <= 1)
  ) {
    const drawerH = Math.min(6.5, Math.max(4.5, Math.round(H * 0.28 * 8) / 8));
    const shelfY = Math.max(P + 6, H - P - drawerH - P);
    const drawerY = shelfY + P;
    panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
    panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
    panels.push(panel("back", "Back", x0 + P, 0, 0, W - P * 2, H, 0.25));
    panels.push(panel("top", "Top", x0 + P, H - P, 0, W - P * 2, P, D));
    panels.push(panel("bottom", "Bottom", x0 + P, 0, 0, W - P * 2, P, D));
    panels.push(panel("shelf", "Shelf", x0 + P, shelfY, 0.1, W - P * 2, P, D - 0.2));
    // Honest box from clear bay opening (between uprights × drawerH × D).
    const nsBox = drawerBoxFromOpening(W - P * 2, drawerH, D);
    // The box is as deep as the longest standard slide the inside depth takes.
    const nsBoxD = slideForDepth(D - 0.25);
    pushDrawerWithFront(
      panels,
      "Drawer",
      "Drawer front",
      x0 + P + 0.5,
      drawerY,
      D - nsBoxD,
      nsBox.boxW,
      nsBox.boxH,
      nsBoxD,
      nsBox.frontW,
    );
    // Front sections: a typed door closes the open bay under the drawer, never the drawer's own opening.
    const nsLower = prompt.toLowerCase();
    const nsDoors = asksDoors(nsLower) ? countSliding(W, typedDoorCount(nsLower) ?? (W > 28 ? 2 : 1)) : 0;
    for (const leaf of nsDoors ? doorLeaves({ x: x0, w: W, count: nsDoors }) : []) {
      const rise = doorRise(0, shelfY + P / 2);
      panels.push(panel("door", leaf.name, leaf.x, rise.y, D - P, leaf.w, rise.h, P));
    }
    const name = `Nightstand ${boxPhrase(W, D, H)}`;
    return {
      id: createId("proj"),
      name,
      prompt,
      kind: "closet",
      overall: { width: W, height: H, depth: D },
      instances: [],
      panels,
      primaryMaterialId: PLY,
      notes: [
        `${name}. One ${drawerH}" drawer over ${nsDoors ? `a bay behind ${nsDoors === 1 ? "a door" : `${nsDoors} doors`}` : "an open shelf"}. ¾" plywood, ¼" back. Not a mini dresser.`,
        `The drawer is 1" narrower than the bay so a pair of side-mount slides fit. The shelf is glued — it is the floor of the drawer bay.`,
        "Guidance only — level it on the floor. Confirm the bedside height.",
        ...(slidingDoorNote ? [slidingDoorNote] : []),
      ],
      historic: false,
      opening: { ...spec.opening, width: W, height: H, depth: D, kind: "room" },
      fitted: {
        ...spec,
        name,
        unit: { ...u, height: H, depth: D, doors: nsDoors > 0, shelfCount: 1, drawersPerBank: 1 },
      },
      assumptions: {
        load: "medium",
        units: "inches",
        installMode: "freestanding",
        wallType: "wood_stud",
      },
    };
  }

  if (family === "hung-open") return buildHungOpen(spec, prompt, affordances);
  if (family === "hung-cabinet") return buildHungCabinet(spec, prompt, affordances);

  if (isStandingShopTop(prompt.toLowerCase())) {
    return buildShopTop(spec, prompt);
  }

  panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
  panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
  const backT = 0.25;
  const kickH = 3.5;
  const kitchenBase =
    isKitchenBase(prompt.toLowerCase()) ||
    (family === "floor-carcase" &&
      !!u.doors &&
      /(?:base\s+cabinet|kitchen\s+cabinet)/.test(prompt.toLowerCase()));
  // Media / kitchen-base toekick is only honest with a raised bottom (island class).
  // A kick strip in front of a floor-level bottom is fake — raise the bottom or omit the kick.
  const wantKick = spec.program === "media" || kitchenBase;
  const bottomY = wantKick ? kickH : 0;
  let bayN = u.bays && u.bays >= 2 ? u.bays : 1;
  // Equal bay clears: (innerW − divider stock) / bays. Floor-to-eighth shelf cuts never overtrue.
  const bayClearExact = bayN >= 2 ? (W - P * (bayN + 1)) / bayN : W - P * 2;
  const bayShelfW = bayN >= 2 ? Math.floor(bayClearExact * 8) / 8 : bayClearExact;
  if (bayN >= 2) {
    // Dividers seat BETWEEN bottom and top — never full-height twins of the uprights.
    // Height clears top+bottom ply; depth clears ¼" back (same class as bay shelves).
    const divY = bottomY + P;
    const divH = Math.max(P, H - P - divY);
    for (let i = 1; i < bayN; i++) {
      const x = x0 + i * (bayClearExact + P);
      panels.push(panel("divider", `Bay divider ${i}`, x, divY, backT, P, divH, D - backT));
    }
  }
  panels.push(panel("back", "Back", x0 + P, 0, 0, W - P * 2, H, backT));
  panels.push(panel("top", "Top", x0 + P, H - P, 0, W - P * 2, P, D));
  panels.push(panel("bottom", "Bottom", x0 + P, bottomY, 0, W - P * 2, P, D));
  if (wantKick) {
    panels.push(panel("kick", "Toekick", x0 + P, 0, D - kickH, W - P * 2, kickH, P));
  }

  const hasKnee = (spec.program === "vanity" || spec.program === "desk") && (u.kneeW ?? 0) > 8;
  let sideBankClamp: string | null = null;
  let stackNote: string | null = null;
  let zoneDoorNote: string | null = null;
  // A start at or below the interior floor is a count read as a height ("upper doors and 3 drawers" → 3), not a cabinet.
  if (u.upperStart != null && !(u.upperStart > bottomY + P)) u.upperStart = undefined;
  // Front sections: an ask that names drawers and no doors gets no doors; doors and typed shelves share the carcase
  // with a drawer section only below it.
  const frontLower = prompt.toLowerCase();
  const mediaWantsDoors =
    spec.program === "media" &&
    !!u.doors &&
    !isNoDoorsPrompt(frontLower) &&
    (/\bdoors?\b/.test(frontLower) || isStereoCabinet(frontLower));
  // A hanging section (a wardrobe or closet rod) is its own section with its own doors: naming drawers adds a drawer
  // section over it and never takes those doors away.
  const hangSection = !!u.rod && (spec.program === "wardrobe" || spec.program === "closet");
  const doorsOn = hasKnee || hangSection ? !!u.doors : doorsKept(frontLower, !!u.doors);
  let doorsBuilt = doorsOn && (spec.program !== "media" || mediaWantsDoors);
  // A hutch's doors close its base unless the ask places them on top ("upper doors", "doors above drawers"): those hang on
  // the upper section. "Doors on top and bottom" closes both.
  const hutchDoorBands = isStorageHutch(frontLower) && !!u.upperStart ? (frontBands(frontLower) ?? []).filter((b) => b.kind === "door") : [];
  const hutchDoorPlaces = hutchDoorBands.map((b) => b.place);
  // An upper section too short for a real door (a 54"-60" hutch) keeps its doors on the base, as before.
  const hutchUpperDoors = hutchDoorPlaces.includes("top") && H - u.upperStart! >= HUTCH_UPPER_DOOR_MIN_IN;
  const hutchBothDoors = hutchUpperDoors && hutchDoorPlaces.includes("bottom");
  const hutchLowerDoors = isStorageHutch(frontLower) && !!u.upperStart && (!hutchUpperDoors || hutchBothDoors);
  const shelvesTyped = /\b(?:\d+|an?|one|two|three|four|five|six|seven|eight)\s+(?:adjustable\s+|fixed\s+|open\s+)?shel(?:f|ves)\b/.test(frontLower);
  let drawerSectionY0: number | null = null;
  let drawerBelowTop: number | null = null;
  let drawersFillLower = false;
  let sideDoorBays: { x: number; w: number }[] = [];
  let drawerAboveBottom: number | null = null;
  let doorsAboveDrawers = false;
  let bandedFront = false;
  let kneeDoorsDone = false;
  let bankFloor: number | null = null;
  const counterY = u.counterH ?? (spec.program === "desk" ? H : 34);
  // Desk/vanity worktop (two ¾" plies → 1½"): top face = typed overall/counter H.
  // Same honesty as kitchen island + tableFitted — never stack thickness above typed H
  // (that lied envelope AABB H+1.5, e.g. desk typed 29 → AABB 30.5).
  const workTopT = 1.5;

  if (hasKnee) {
    const knee = Math.min(u.kneeW ?? 22, W - 10);
    const kneeL = -knee / 2;
    const kneeR = knee / 2;
    const leftW = kneeL - x0;
    const rightW = x0 + W - kneeR;
    const workTopFace = Math.min(counterY, H);
    const boxH = Math.max(P * 2, workTopFace - workTopT);
    // The knee is open to the floor: the bottom runs under each bank only, never across the knee.
    const fullBottom = panels.findIndex((p) => p.type === "bottom" && p.name === "Bottom");
    if (fullBottom >= 0) bankFloor = panels[fullBottom].position.y;
    if (fullBottom >= 0) {
      const by = panels[fullBottom].position.y;
      panels.splice(
        fullBottom,
        1,
        panel("bottom", "Left bottom", x0 + P, by, 0, Math.max(P, leftW - P * 2), P, D),
        panel("bottom", "Right bottom", kneeR + P, by, 0, Math.max(P, rightW - P * 2), P, D),
      );
    }
    panels.push(panel("divider", "Left knee divider", kneeL - P, 0, 0, P, boxH, D));
    panels.push(panel("divider", "Right knee divider", kneeR, 0, 0, P, boxH, D));
    panels.push(panel("kick", "Left toekick", x0 + P, 0, D - P, leftW - P, 3.5, P));
    panels.push(panel("kick", "Right toekick", kneeR + P, 0, D - P, rightW - P, 3.5, P));
    // Spoken/typed total drawer count drives fronts (pencil=1 → one wing). Else legacy 3/bank.
    // "N drawers on each side" is N in each wing, not a total split in half.
    const spokenTotal = layoutDrawerCount(prompt) ?? spokenDrawerCount(prompt);
    const leftCounts: number[] = [];
    const rightCounts: number[] = [];
    const askedEach = perBankDrawerEach(prompt);
    if (askedEach != null) {
      const floorTop = (bankFloor ?? 3.5 - P) + P;
      const opening = doorsBuilt ? boxH - floorTop : boxH - 3.5;
      const fit = drawerRowsThatFit(askedEach, opening, doorsBuilt);
      for (let i = 0; i < fit; i++) {
        leftCounts.push(i);
        rightCounts.push(i);
      }
      if (fit < askedEach) sideBankClamp = sideBankHeightNote(perBankDrawerPhrase(prompt) ?? `${askedEach} ${askedEach === 1 ? "drawer" : "drawers"} on each side`, fit);
    } else if (spokenTotal != null) {
      const nL = Math.ceil(spokenTotal / 2);
      const nR = Math.floor(spokenTotal / 2);
      for (let i = 0; i < nL; i++) leftCounts.push(i);
      for (let i = 0; i < nR; i++) rightCounts.push(i);
    } else {
      // drawersPerBank is set when drawers densify (desk default 3/bank). Undefined = no banks
      // (no-drawers ask, standing shop top, or drawers gated off) — never invent here.
      const n = u.drawersPerBank ?? 0;
      for (let i = 0; i < n; i++) {
        leftCounts.push(i);
        rightCounts.push(i);
      }
    }
    if (doorsBuilt && leftCounts.length + rightCounts.length > 0) {
      // Front sections on the banks: each bank's drawers own a section at the top and its door the opening below.
      kneeDoorsDone = true;
      const typedDoors = typedDoorCount(prompt);
      const doorsTotal = Math.max(1, countSliding(W, typedDoors ?? 2));
      const banks = [
        { word: "Left", x: x0, w: leftW, n: leftCounts.length, doors: Math.ceil(doorsTotal / 2) },
        { word: "Right", x: kneeR, w: rightW, n: rightCounts.length, doors: Math.floor(doorsTotal / 2) },
      ];
      const floorTop = (bankFloor ?? 3.5 - P) + P;
      for (const bank of banks) {
        const innerX = bank.x + P, innerW = bank.w - P * 2;
        const shares = bank.doors > 0;
        let top = boxH;
        if (bank.n > 0) {
          const sec = drawerSection({ x0: innerX, innerW, yBottom: floorTop, yTop: boxH, depth: D, count: bank.n, width: innerW, shares });
          for (const q of sec.panels) q.name = `${bank.word} ${q.name.charAt(0).toLowerCase()}${q.name.slice(1)}`;
          panels.push(...sec.panels);
          top = sec.y0 - P / 2;
          if (!shares) continue;
        }
        if (!shares) continue;
        const rise = doorRise(floorTop - P, top - (floorTop - P));
        for (const leaf of doorLeaves({ x: bank.x, w: bank.w, count: bank.doors })) {
          const name = bank.doors === 1 ? `${bank.word} door` : `${bank.word} ${leaf.name.charAt(0).toLowerCase()}${leaf.name.slice(1)}`;
          panels.push(panel("door", name, leaf.x, rise.y, D - P, leaf.w, rise.h, P));
        }
      }
    }
    const span = boxH - 3.5;
    const nL = Math.max(1, kneeDoorsDone ? 0 : leftCounts.length);
    const nR = Math.max(1, rightCounts.length);
    for (let i = 0; i < (kneeDoorsDone ? 0 : leftCounts.length); i++) {
      const dh = span / nL;
      const y = 3.5 + i * dh;
      const leftBox = drawerBoxFromOpening(leftW - P, dh, D, { slideClearIn: 0.1, frontInsetIn: 0.05 });
      pushDrawerWithFront(
        panels,
        leftCounts.length === 1 ? "Drawer" : `Left drawer ${i + 1}`,
        leftCounts.length === 1 && rightCounts.length === 0 ? "Drawer front" : `Left drawer front ${i + 1}`,
        x0 + P,
        y,
        0.15,
        leftBox.boxW,
        leftBox.boxH,
        leftBox.boxD,
        leftBox.frontW,
      );
    }
    for (let i = 0; i < (kneeDoorsDone ? 0 : rightCounts.length); i++) {
      const dh = span / nR;
      const y = 3.5 + i * dh;
      const rightBox = drawerBoxFromOpening(rightW - P, dh, D, { slideClearIn: 0.1, frontInsetIn: 0.05 });
      pushDrawerWithFront(
        panels,
        `Right drawer ${i + 1}`,
        `Right drawer front ${i + 1}`,
        kneeR + P,
        y,
        0.15,
        rightBox.boxW,
        rightBox.boxH,
        rightBox.boxD,
        rightBox.frontW,
      );
    }
    panels.push(panel("counter", spec.program === "desk" ? "Desktop" : "Counter", x0, boxH, 0, W, workTopT, D));
    if (u.mirror && spec.program === "vanity") {
      const mh = Math.max(8, (u.upperStart ?? Math.min(H, 54)) - workTopFace - 3);
      panels.push(panel("mirror", "Mirror", kneeL, workTopFace + 2, 0.4, knee, mh, 0.2, "mirror-glass"));
    }
  } else if (u.drawersPerBank) {
    // Front sections: the drawers own their section. It fills the carcase unless doors or typed shelves share the
    // front, then it sits on its own floor at the top and the doors or shelves get the opening below.
    // A named row or place ("across the top", "below", "bottom row") stacks those bands instead.
    // A named side ("drawers on the right") is a bank beside the doors, and the doors take the width that remains.
    const upper = !!u.upperStart && u.upperStart < H - 4;
    const bankSide = drawerBankSide(frontLower);
    const centerBay = centerDrawerBay(frontLower);
    // Two stacked banks share the full width. Past two drawer columns (36" each) they would be one drawer wider than a drawer column, so the sides keep the beside-the-doors layout and say so.
    const stackedSide = upperDoorsOverSideBanks(frontLower) && (W - 3 * P) / 2 <= DRAWER_COLUMN_MAX_IN;
    let doorCount = Math.max(1, countSliding(W, typedDoorCount(prompt) ?? (W > 28 ? 2 : 1)));
    if (centerBay) doorCount = Math.max(doorCount, 2);
    // No bay is wider than the sheet's top and shelves can span (rule of thumb, with its tolerance).
    const sheetPick = (materialId ? getCatalogItem(materialId) : undefined) ?? detectMaterial(prompt);
    const sheetT = sheetPick?.dims?.thickness ?? P;
    const sideSpanLimit = Math.min(36 - P / 2, allowSpanIn(sheetT >= 0.2 && sheetT <= 1.5 ? sheetT : P, "shelf") * SPAN_TOL - P / 2);
    // "N drawers on each side" is N in each bank (2N). "on both sides" stays the spoken total, split.
    // A per-bank stack that would come out under a 3" box is clamped, and the note says how many fit.
    const askedEach = perBankDrawerEach(frontLower);
    let bankTotal = u.drawersPerBank;
    // Typed bays keep their dividers and the layout they had; a bank cannot also cross them.
    // Upper doors over side banks stack vertically. A center drawer bay is doors, drawers, doors.
    const zonesWanted = doorsBuilt && !upper && !hangSection && !stackedSide && !(bayN >= 2 && /\bbays?\b/.test(frontLower.replace(/\bdoor\s+bays?\b/g, ""))) && (centerBay || !!bankSide) && !(centerBay && doorFaceAsk(prompt).sliding);
    // Sliding leaves ride one track across the whole front: a center bank between them would sit behind the doors.
    // Banks beside the doors own their height; a bank under a shared section (doors, typed shelves, a rod) gets the shared stack.
    const bankShared = !zonesWanted && ((doorsBuilt && (!upper || hutchLowerDoors)) || (shelvesTyped && !upper) || (hangSection && !upper));
    const perBank = askedEach != null && bankSide === "both" && !upper && !stackedSide && !centerBay && u.grid?.family !== "drawer";
    if (perBank) {
      const fit = drawerRowsThatFit(askedEach, (H - P) - (bottomY + P), bankShared);
      bankTotal = fit * 2;
      if (fit < askedEach) sideBankClamp = sideBankHeightNote(perBankDrawerPhrase(frontLower) ?? `${askedEach} ${askedEach === 1 ? "drawer" : "drawers"} on each side`, fit);
    }
    if (centerBay) {
      // A count typed on the center bank ("2 center drawers") is the bank, not the parse's default of 3.
      bankTotal = centerDrawerCount(frontLower) ?? bankTotal;
      const fit = drawerRowsThatFit(bankTotal, (H - P) - (bottomY + P), false);
      if (fit < bankTotal) {
        const phrase = frontLower.match(/\b(?:(?:\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten)\s+)?(?:center|centre|middle)\s+drawers?\b|\b(?:(?:\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten)\s+)?drawers?\s+(?:in|at|on)\s+the\s+(?:middle|center|centre)\b/)?.[0] ?? `${bankTotal} drawers in the middle`;
        sideBankClamp = drawerHeightNote(phrase, fit);
        bankTotal = fit;
      }
    }
    const zones = zonesWanted
      ? mixedFrontZones(x0 + P, W - 2 * P, doorCount, bankTotal, bankSide ?? "both", sideSpanLimit, centerBay ? "center" : "sides")
      : [];
    if (zones.length > 1) {
      // The bank and the door bay are the bays now: equal-bay dividers would run through the drawers.
      for (let i = panels.length - 1; i >= 0; i--) if (panels[i].type === "divider" && /^Bay divider \d+$/.test(panels[i].name)) panels.splice(i, 1);
      bayN = 1;
      const yBottom = bottomY + P;
      const yTop = H - P;
      for (const zone of zones) {
        if (zone.drawers < 1) continue;
        // A tall center stack keeps real drawer fronts. Filling the whole height would make fronts no one builds.
        // Side banks keep the full-height stack they already had. No extra floor: the bay walls already carry the stack.
        const tooTall = centerBay && drawersTooTallToFill(zone.drawers, zone.w, yTop - yBottom);
        panels.push(...drawerSection({
          x0: zone.x, innerW: zone.w, yBottom, yTop, depth: D, count: zone.drawers, width: zone.w, shares: false,
          heightIn: tooTall ? Math.min(yTop - yBottom, zone.drawers * BANK_DRAWER_ROW_IN) : undefined,
        }).panels);
      }
      for (let i = 0; i < zones.length - 1; i++) {
        const x = zones[i].x + zones[i].w;
        panels.push(panel("divider", "Bay divider", x, yBottom, backT, P, Math.max(P, yTop - yBottom), Math.max(P, D - backT - P)));
      }
      const doorZones = zones.filter((z) => z.doors > 0);
      const rise = doorRise(0, H);
      sideDoorBays = [];
      for (const zone of doorZones) {
        // A door bay wider than the span limit gets dividers behind the doors so the top and shelves stay supported.
        const subN = Math.max(1, Math.ceil((zone.w + P) / (sideSpanLimit + P)));
        const subW = (zone.w - (subN - 1) * P) / subN;
        for (let b = 0; b < subN; b++) sideDoorBays.push({ x: zone.x + b * (subW + P), w: subW });
        for (let b = 1; b < subN; b++) {
          const label = doorZones.length === 1 ? (subN === 2 ? "Door bay divider" : "Door bay divider " + b) : "Door bay divider";
          panels.push(panel("divider", label, zone.x + b * (subW + P) - P, yBottom, backT, P, Math.max(P, yTop - yBottom), Math.max(P, D - backT - P)));
        }
        for (const leaf of doorLeaves({ x: zone.x, w: zone.w, count: zone.doors })) {
          const sideName = zone.x + zone.w / 2 < 0 ? "Left" : "Right";
          const name = doorZones.length === 1 ? leaf.name : zone.doors === 1 ? `${sideName} door` : `${sideName} ${leaf.name.charAt(0).toLowerCase()}${leaf.name.slice(1)}`;
          panels.push(panel("door", name, leaf.x, rise.y, D - P, leaf.w, rise.h, P));
        }
      }
      doorsBuilt = false;
      // The door bay keeps its shelves; they stop at the bay dividers.
    } else {
    // A center bank that could not be laid out keeps its drawers across the width, and the note says why.
    if (centerBay) stackNote = `You asked for drawers in the middle and doors on each side. ${zonesWanted ? `This ${inchFrac(W)}" width cannot fit a drawer bank between two real doors` : (doorFaceAsk(prompt).sliding ? "Sliding doors ride one track across the whole front, so a drawer bank cannot sit between them" : "This build cannot put a drawer bank between two doors here")}, so the drawers run across the width instead.`;
    const lowerShared = (doorsBuilt && (!upper || hutchLowerDoors)) || (shelvesTyped && !upper) || (hangSection && !upper);
    const yTop = upper ? u.upperStart! : H - P;
    const banded = bandedDrawers({
      prompt: frontLower,
      x0: x0 + P,
      innerW: W - P * 2,
      width: W,
      depth: D,
      yBottom: bottomY + P,
      yTop,
      fallbackCount: u.drawersPerBank,
      doors: doorsBuilt && (!upper || hutchLowerDoors),
      upperDoors: hutchUpperDoors && !hutchBothDoors,
    });
    if (banded) {
      bandedFront = true;
      panels.push(...banded.panels);
      seatDrawerBayWalls(panels);
      drawerSectionY0 = banded.y0;
      drawerBelowTop = banded.belowTop;
      drawerAboveBottom = banded.aboveBottom;
      drawersFillLower = banded.fills;
      doorsAboveDrawers = banded.doorsAbove;
      if (banded.note) stackNote = banded.note;
      if (banded.fills && doorsBuilt) doorsBuilt = false;
    } else {
    // A carcase too tall for its drawers alone keeps a drawer bank at its foot and the rest stays an open section.
    // Drawers under a hutch's upper doors are a bank at the foot of the base, not fronts stretched over its whole height.
    const bank = !lowerShared && (!upper || (hutchUpperDoors && !hutchBothDoors)) && drawersTooTallToFill(u.drawersPerBank, W, yTop - (bottomY + P));
    const sec = drawerSection({
      x0: x0 + P,
      innerW: W - P * 2,
      yBottom: bottomY + P,
      yTop,
      depth: D,
      count: perBank ? bankTotal : u.drawersPerBank,
      width: W,
      shares: lowerShared || bank,
      atFoot: bank,
      rowIn: bank ? BANK_DRAWER_ROW_IN : undefined,
      columns: u.grid?.family === "drawer" ? u.grid.cols : perBank && (W - 3 * P) / 2 <= DRAWER_COLUMN_MAX_IN ? 2 : bank && upper ? evenBankCols(u.drawersPerBank ?? 0, { width: W, innerW: W - P * 2, depth: D, yBottom: bottomY + P, yTop, rowIn: BANK_DRAWER_ROW_IN }) ?? undefined : undefined,
    });
    panels.push(...sec.panels);
    drawerSectionY0 = sec.y0;
    drawerBelowTop = sec.belowTop;
    drawerAboveBottom = sec.aboveBottom;
    drawersFillLower = sec.belowTop == null && sec.aboveBottom == null;
    }
    }
  }

  // Media shelf behind a desk: ABOVE/behind the top — never eats knee clear.
  const deskMediaBehind =
    spec.program === "desk" &&
    hasKnee &&
    /media\s*shelf|shelf behind|laptop|upright/.test(prompt.toLowerCase());
  if (deskMediaBehind) {
    const laptopM = prompt.match(/(\d+(?:\.\d+)?)\s*"?\s*laptop/i);
    const laptopH = laptopM ? parseFloat(laptopM[1]) : 13;
    const behindD = Math.max(8, Math.min(12, Math.round(laptopH * 0.7)));
    // Sit on the worktop face (typed counterY/H) — not stacked above thickness.
    panels.push(
      panel("shelf", "Media shelf behind", x0 + P, counterY, -behindD, W - P * 2, P, behindD),
    );
    panels.push(
      panel(
        "rail",
        "Laptop upright stop",
        x0 + P,
        counterY + P,
        -behindD,
        W - P * 2,
        Math.min(2, Math.max(1, laptopH * 0.12)),
        P,
      ),
    );
  }

  const wbLowerShelf =
    isStandingShopTop(prompt.toLowerCase()) &&
    ((u.shelfCount ?? 0) > 0 || /lower\s+shel|bottom\s+shel/.test(prompt.toLowerCase()));
  const shelfZone0 = wbLowerShelf
    ? P
    : hasKnee
      ? (u.upperStart ?? counterY + 2)
      : drawerAboveBottom ?? bottomY + P;
  const shelfZone1 = wbLowerShelf
    ? Math.max(P * 2, (u.counterH ?? counterY) - 2)
    : u.upperStart
      ? H
      : drawerBelowTop ?? H - P;
  if (u.upperStart && u.upperStart < H - 4) {
    panels.push(panel("bottom", "Upper bottom", x0 + P, u.upperStart, 0, W - P * 2, P, D));
    if (W >= 36) {
      panels.push(panel("divider", "Upper divider", -P / 2, u.upperStart, 0, P, H - u.upperStart, D));
      const up = u.upperStart;
      // The upper bottom carries the upper section. Over an open lower section it would be a free span (I7),
      // so a divider stands under it on the same line (on a drawer bank's top when one sits at the foot),
      // unless drawers, shelves or a bay wall are already there.
      const y0 = Math.max(bottomY + P, ...panels.filter((q) => /^Drawer bay top\b/.test(q.name) && q.position.y < up).map((q) => q.position.y + q.size.height));
      const inTheWay = panels.some((q) => !["upright", "back", "top", "bottom", "kick", "door"].includes(q.type) &&
        q.position.x < P / 2 && q.position.x + q.size.width > -P / 2 && q.position.y < up - 0.1 && q.position.y + q.size.height > y0 + 0.1);
      const freeSpan = W - 2 * P > allowSpanIn(P, "shelf") * SPAN_TOL;
      // An open lower space the prompt asked to keep clear (knee space, a toilet, a fridge, "no middle divider") gets no divider.
      const keepClear = OPEN_LOWER_ASK.test(prompt.toLowerCase());
      if (freeSpan && !inTheWay && !keepClear && up - y0 > 2) panels.push(panel("divider", "Lower divider", -P / 2, y0, 0, P, up - y0, D));
    }
  }

  const hang = !!u.rod && (spec.program === "wardrobe" || spec.program === "closet");
  // Side-to-side only when a hanger fits. A shallower box is refused later; it does not grow a fake pull-out.
  const sideOk = hang && sideHangFits(D - backT);
  // A typed rod count the bays can't take one per bay is rebuilt as double hang (withRodPairs) and trimmed to the count (row 438).
  const doubleHang = sideOk && /\bdouble\s*(?:hang|rod)s?\b/i.test(prompt);
  const centers = hang ? rodCenters(H, doubleHang) : [];
  const rodWant = centers.length ? centers[centers.length - 1] : null;
  // The rod hangs in the door or open section only: under a drawer section, with hanging room below it, else none.
  const rodRoom = drawersFillLower && !u.upperStart ? null : drawerBelowTop != null && !u.upperStart ? drawerBelowTop - 3.25 : H;
  let rodY = !hang || rodWant == null || rodRoom == null ? null : rodWant <= rodRoom ? rodWant : rodRoom - (bottomY + P) >= MIN_HANG_ROOM_IN ? rodRoom : null;
  // A typed shelf count keeps 7" clear. Lower a default rod to a 40" hang, or leave it out and say so.
  // A rod the person typed stays, and the refusal (shelfCountRefusal) names the taller height.
  let omitRodForShelves = false;
  let rodLowered = false;
  const typedShelves = typedShelfDemand(prompt);
  // Any count the person typed (13 and up too) is never trimmed; typedShelfDemand reads only 1-12.
  const countTyped = typedShelves != null || shelfCountTyped(prompt);
  if (rodY != null && sideOk && typedShelves != null) {
    const plan = rodPlanForTypedShelves({
      rodY,
      zoneTop: shelfZone1,
      hangFloor: bottomY + P + MIN_HANG_ROOM_IN,
      fullZone0: u.upperStart ?? shelfZone0,
      count: typedShelves,
      thick: P,
    });
    if ("rodY" in plan) {
      rodLowered = Math.abs(plan.rodY - rodY) > 0.01;
      rodY = plan.rodY;
    } else if ("omitRod" in plan && !typedRodDemand(prompt)) {
      rodY = null;
      omitRodForShelves = true;
    }
  }
  const lowY = rodY != null && centers.length > 1 && centers[0] <= rodY - 30 ? centers[0] : null;
  const rodYs = [lowY, rodY].filter((y): y is number => y != null && sideOk);
  const shelvesAsked = u.shelfCount ?? (spec.program === "bookcase" ? 5 : spec.program === "closet" ? 1 : spec.program === "pantry" || spec.program === "wardrobe" ? 4 : spec.program === "media" ? 2 : 0);
  // Shelves live only in a door or open section: drawers that fill the carcase leave no room for them.
  let shelves = drawersFillLower && !u.upperStart ? 0 : shelvesAsked;
  // The stored item sizes the openings: a tall item keeps one clear bay at the bottom, a short one
  // sets the shelf pitch. A typed shelf count still wins.
  const forItem = purposeOf(prompt);
  const need = forItem && !forItem.item.outdoor && !/\b(?:\d+|one|two|three|four|five|six)\s+(?:adjustable\s+|fixed\s+)?shel(?:f|ves)\b/i.test(prompt) ? forItem.item.clear : null;
  const zoneY0 = rodY != null ? rodY + ROD_DIA : (u.upperStart ?? shelfZone0);
  // Only the default count is trimmed, down to what keeps a closet gap above the rod.
  // A typed count is built as typed, or the build is refused (shelfCountRefusal).
  if (rodY != null && !countTyped) shelves = Math.min(shelves, shelvesThatFit(shelfZone1 - zoneY0, P));
  // A placed drawer row leaves a shorter opening: a default shelf count only takes the lines that keep the shelf clear floor.
  if (bandedFront && !countTyped) shelves = Math.min(shelves, shelvesThatFit(shelfZone1 - zoneY0, P, SHELF_CLEAR_FLOOR_IN));
  // Storage, cabinet and shelving carcases ship an empty box when no family default
  // names a count (program storage's fallback is 0). A plain one whose opening can
  // hold a shelf gets that family's count, capped by shelvesThatFit so every gap
  // stays at the clear-shelf limit. A purpose stand-in, a drawer carcase, frame
  // stock, stock thicker than 1 1/2", and sheet thinner than 1/2" stay empty.
  // A drawer carcase keeps its slides on the uprights. Thin sheet gets no pin step.
  if (
    shelves === 0 &&
    !countTyped &&
    typedCounts(prompt).shelves !== 0 &&
    !(drawersFillLower && !u.upperStart) &&
    !panels.some((p) => p.type === "drawer") &&
    spec.program === "storage" &&
    !primitive &&
    !interiorShelfStockBlocked(prompt, materialId) &&
    house?.family === "floor-carcase" &&
    house.use === "store" &&
    W - P * 2 + 1e-6 >= closetShelfClearIn() &&
    !isPlanterBox(frontLower) &&
    !isHingedLidChest(frontLower) &&
    !isOpenTopChest(frontLower) &&
    !isStorageBox(frontLower) &&
    !isToyChest(frontLower)
  ) {
    const n = tallInteriorShelfCount(prompt);
    const fit = shelvesThatFit(shelfZone1 - zoneY0, P);
    if (n != null && fit > 0) shelves = Math.min(n, fit);
  }
  // A door place with no drawers ("on the bottom", "lower doors", "on top") closes only that zone.
  // The shelf at the cut is the zone cap. The other shelves stay in the open part of the case.
  // A hanging rod needs the full height under it, so a wardrobe keeps full-height doors (the place note says so).
  // So does a case too short to keep one opening at the shelf clear past the cap.
  const placed =
    doorsBuilt && !kneeDoorsDone && !hutchLowerDoors && !u.upperStart && !u.drawersPerBank && rodY == null
      ? placedDoorOpening(prompt, 0, H)
      : null;
  const zoneYs = placed ? placedDoorShelfYs(placed, zoneY0, shelfZone1, Math.max(1, shelves), countTyped) : null;
  const doorOnly = zoneYs ? placed : null;
  if (zoneYs && shelves < zoneYs.length) shelves = zoneYs.length;
  const shelfYs: number[] = (() => {
    if (zoneYs) return zoneYs;
    const y0 = zoneY0;
    const y1 = shelfZone1;
    // No room between the rod (or the floor) and the drawer section above: no shelf there.
    if (y1 - y0 < P * 2 + 2) return [];
    if (!need || y1 - y0 < need.h) return Array.from({ length: shelves }, (_, k) => y0 + ((y1 - y0) * (k + 1)) / (shelves + 1));
    if (need.h > (y1 - y0) / 2) {
      // One tall clear bay, shelves above it at a 10" pitch or more.
      const first = y0 + need.h;
      if (y1 - first - P < 10) return [];
      const more = Math.max(0, Math.min(shelves - 1, Math.floor((y1 - first) / (10 + P)) - 1));
      return [first, ...Array.from({ length: more }, (_, k) => first + ((y1 - first) * (k + 1)) / (more + 1))];
    }
    const n = Math.max(0, Math.floor((y1 - y0) / (need.h + P)) - 1);
    return Array.from({ length: n }, (_, k) => y0 + ((y1 - y0) * (k + 1)) / (n + 1));
  })().map((y) => (need ? Math.round(y * 16) / 16 : y));
  const purposeNote = need && forItem
    ? (() => {
        const tops = [zoneY0, ...shelfYs.map((y) => y + P)];
        const clear = tops.map((t, k) => (shelfYs[k] ?? shelfZone1) - t);
        const tallest = Math.max(...clear);
        const fits = tallest >= need.h - 1e-6 && D - backT >= need.d - 1e-6;
        const fitting = fits && forItem.item.fitting ? ` ${forItem.item.fitting(bayClearExact)}` : "";
        return fits
          ? `Sized for ${forItem.item.label}: ${need.h > (shelfZone1 - zoneY0) / 2 && shelfYs.length ? `a ${inchFrac(clear[0])}" clear bay at the bottom` : `${clear.length === 1 ? "an opening" : `${clear.length} openings`} ${inchFrac(Math.min(...clear))}" clear`} (${inchFrac(need.h)}" needed) and ${inchFrac(D - backT)}" deep inside.${fitting}`
          : `Made for ${forItem.item.label}, which want ${inchFrac(need.h)}" of clear height and ${inchFrac(need.d)}" of depth; this size gives ${inchFrac(tallest)}" and ${inchFrac(D - backT)}". Type a bigger size to fit them.`;
      })()
    : null;
  const shelvesPlaced = need ? shelfYs.length : Math.min(shelves, shelfYs.length);
  shelves = shelvesPlaced;
  if (shelvesPlaced > 0) {
    for (let i = 1; i <= shelvesPlaced; i++) {
      const y = shelfYs[i - 1];
      if (sideDoorBays.length) {
        sideDoorBays.forEach((bay, b) => {
          const label = sideDoorBays.length > 1 ? "Bay " + (b + 1) + " shelf " + i : shelvesPlaced === 1 ? "Shelf" : "Shelf " + i;
          panels.push(panel("shelf", label, bay.x, y, 0.1, bay.w, P, D - 0.2));
        });
      } else if (bayN >= 2) {
        for (let b = 0; b < bayN; b++) {
          const x = x0 + P + b * (bayClearExact + P);
          panels.push(panel("shelf", `Bay ${b + 1} shelf ${i}`, x, y, backT, bayShelfW, P, D - backT));
        }
      } else if (u.upperStart && W >= 36) {
        const bay = (W - P * 3) / 2;
        panels.push(panel("shelf", `Left shelf ${i}`, x0 + P, y, 0.1, bay, P, D - 0.2));
        panels.push(panel("shelf", `Right shelf ${i}`, P / 2, y, 0.1, bay, P, D - 0.2));
      } else {
        const shelfLabel =
          spec.program === "media" &&
          (isAvTower(prompt.toLowerCase()) || /\b(?:\d+|two|three|four)\s+(?:open\s+)?bays?\b/.test(prompt.toLowerCase()))
            ? `Bay ${i} shelf`
            : isFilingShelf(prompt.toLowerCase())
              ? `Bay ${i} shelf`
            : (isStandingShopTop(prompt.toLowerCase()) || isPrinterStand(prompt.toLowerCase())) && shelves === 1
              ? /lower|bottom/.test(prompt.toLowerCase())
                ? "Bottom shelf"
                : "Lower shelf"
            : shelves === 1
              ? "Shelf"
              : `Shelf ${i}`;
        panels.push(panel("shelf", shelfLabel, x0 + P, y, 0.1, W - P * 2, P, D - 0.2));
      }
    }
  }

  // Soundbar hold envelope on media shelf — front lip cradles a real bar, never a flat decal.
  const promptForMedia = prompt.toLowerCase();
  if (
    spec.program === "media" &&
    (wantsSoundbarHold(promptForMedia) || isMediaShelf(promptForMedia)) &&
    !hasKnee
  ) {
    const lipH = Math.min(2.5, Math.max(1.5, Math.min(4, H * 0.2)));
    panels.push(
      panel("rail", "Soundbar front lip", x0 + P, P, D - P, W - P * 2, lipH, P),
    );
  }
  // Linen / closet climb step-shelf — weight-bearing mid tread; freeze envelope stays typed.
  const climbStepShelf =
    (spec.program === "closet" || /linen/.test(prompt.toLowerCase())) &&
    /step-?shelf|climb\s+step|weight-bearing/.test(prompt.toLowerCase());
  if (climbStepShelf) {
    const midY = Math.round(H * 0.45);
    const treadD = Math.min(D + 4, Math.max(D, 10));
    const treadW = W - P * 2;
    panels.push(panel("shelf", "Climb step-shelf", x0 + P, midY, 0.1, treadW, P, treadD - 0.2));
    panels.push(panel("rail", "Step nosing", x0 + P, midY + P, treadD - P - 0.2, treadW, 1.25, P));
  }

  if (rodYs.length) {
    // One rod per bay. A single span through full-height dividers cannot be seated.
    const zSeat = rodSeatZ(D, backT);
    for (const y of rodYs) {
      if (bayN >= 2) {
        for (let b = 0; b < bayN; b++) {
          const x = x0 + P + b * (bayClearExact + P);
          panels.push(panel("rail", `Bay ${b + 1} hanging rod`, x, y, zSeat, bayClearExact, ROD_DIA, ROD_DIA));
          panels[panels.length - 1].materialId = "closet-rod";
        }
      } else {
        panels.push(panel("rail", "Hanging rod", x0 + P, y, zSeat, W - P * 2, ROD_DIA, ROD_DIA));
        panels[panels.length - 1].materialId = "closet-rod";
      }
    }
  }

  const cubbyN = u.cubbies ?? 0;
  if (cubbyN >= 2 && !hasKnee) {
    // Interior clear: top and bottom already take P each.
    const cubbyH = Math.max(P, H - 2 * P);
    for (let i = 1; i < cubbyN; i++) {
      const x = x0 + (W * i) / cubbyN - P / 2;
      panels.push(panel("divider", `Cubby divider ${i}`, x, P, 0, P, cubbyH, D));
    }
  }

  // Media defaults open-front (TV console), but stereo/cabinet prompts that ask for doors keep them.
  // Spoken door negation / open-front never densifies leaves (isNoDoorsPrompt → u.doors false).
  const mediaPromptLower = frontLower;
  if (doorsBuilt && !kneeDoorsDone) {
    // Storage-hutch class: lower cabinet doors + open upper shelves (china silhouette).
    // Vanity dual-zone keeps doors on the upper; hutch flips doors to the base.
    // A named door place with no drawers uses that zone. Drawers, a hutch and an upper still use the lines below.
    const doorY = doorOnly
      ? doorOnly.y0
      : doorsAboveDrawers && drawerAboveBottom != null
        ? drawerAboveBottom
        : hutchLowerDoors
          ? 0
          : (u.upperStart ?? 0);
    // A drawer section above the doors closes its own opening: the doors stop half a ply under its floor.
    // A bottom row leaves the doors in the opening above its cap.
    const doorTop = doorOnly
      ? doorOnly.y1
      : !doorsAboveDrawers && drawerSectionY0 != null && drawerBelowTop != null && doorY < drawerSectionY0
        ? drawerSectionY0 - P / 2
        : hutchLowerDoors
          ? u.upperStart!
          : H;
    const typedDoors = typedDoorCount(prompt);
    // One layout for every count: typed, the count on the door place, one per bay, a pair over a wide box, or a single door.
    // A sliding count that fits the opening is that many leaves, not one leaf per bay.
    const count = countSliding(W, typedDoors ?? doorOnly?.count ?? (bayN >= 2 ? bayN : W > 28 ? 2 : 1));
    // A hutch door set with its own count ("3 upper doors and 2 lower doors") hangs that many; the other set keeps the count above.
    const setCount = (place: "top" | "bottom") => {
      const n = hutchDoorBands.find((b) => b.place === place && b.count != null)?.count;
      return n == null ? count : countSliding(W, n);
    };
    const upN = setCount("top");
    const lowN = setCount("bottom");
    // A hutch with doors on top and bottom hangs a second set on its upper section.
    if (hutchBothDoors) zoneDoorNote = `${upN} ${upN === 1 ? "door" : "doors"} on the upper section and ${lowN} on the base.`;
    const zones: [number, number, string, number][] = hutchBothDoors
      ? [[doorY, doorTop, "Lower ", lowN], [u.upperStart!, H, "Upper ", upN]]
      : [[doorY, doorTop, "", hutchUpperDoors ? upN : hutchLowerDoors ? lowN : count]];
    for (const [y0, y1, tag, n] of zones) {
      for (const [i, leaf] of doorLeaves({ x: x0, w: W, count: n }).entries()) {
        const name = typedDoors == null && bayN >= 2 ? `Bay ${i + 1} door` : leaf.name;
        const rise = doorRise(y0, y1 - y0);
        panels.push(panel("door", tag ? tag + name.charAt(0).toLowerCase() + name.slice(1) : name, leaf.x, rise.y, D - P, leaf.w, rise.h, P));
      }
    }
  }

  const alcove = spec.opening.kind === "alcove" || spec.opening.kind === "pocket";
  // "Open bays, full height" is only true when nothing splits the bay: no door, no drawer front.
  const openFullHeightBays = !panels.some((p) => p.type === "door" || /drawer front/i.test(p.name));
  const notes = [
    `${spec.name}. ${alcove ? "Fitted to the opening." : "Stands on its own on the floor."}`,
    `Unit ${u.width}" W × ${u.depth}" D × ${u.height}" H. ¾" plywood. Front reads straight.`,
    ...(sideBankClamp ? [sideBankClamp] : []),
    ...(stackNote ? [stackNote] : []),
    ...(zoneDoorNote ? [zoneDoorNote] : []),
    hasKnee
      ? deskMediaBehind
        ? `Work surface at ${counterY}". Knee ${u.kneeW}" clear stays open — media shelf behind holds a laptop upright without eating the knee.`
        : (u.drawersPerBank ?? 0) > 0
          ? `Work surface at ${counterY}". Knee ${u.kneeW}" clear, drawers in the wings.`
          : `Work surface at ${counterY}". Knee ${u.kneeW}" clear — open pedestals, no drawers.`
      : spec.program === "media"
        ? [
            wantsSoundbarHold(mediaPromptLower) || isMediaShelf(mediaPromptLower)
              ? `Media shelf / ledge carcase with a real soundbar hold envelope — front lip cradles the bar, never a flat decal.`
              : isAvTower(mediaPromptLower)
                ? mediaWantsDoors
                  ? `AV tower floor carcase with doors that earn their keep.`
                  : `AV tower floor carcase with three usable open bays matching the cut list. Open front. No leftover doors.`
                : isStereoCabinet(mediaPromptLower)
                  ? `Stereo cabinet floor carcase${mediaWantsDoors ? " with doors that earn their keep" : ""}.`
                  : mediaWantsDoors
                    ? bayN >= 2
                      ? `${bayN} bays with divider${bayN > 2 ? "s" : ""} so the top and shelves don't span the full ${W}", with doors that earn their keep.${/\b(?:tv|media\s*console|console)\b/.test(mediaPromptLower) && !/\b(?:sideboard|buffet|credenza)\b/.test(mediaPromptLower) ? " TV sits on top." : ""}`
                      : `Floor carcase with doors that earn their keep.${/\b(?:tv|media\s*console|console)\b/.test(mediaPromptLower) && !/\b(?:sideboard|buffet|credenza)\b/.test(mediaPromptLower) ? " TV sits on top." : ""}`
                    : bayN >= 2
                      ? `Open front. ${bayN} bays with divider${bayN > 2 ? "s" : ""} so the top and shelves don't span the full ${W}".${/\b(?:sideboard|buffet|credenza)\b/.test(mediaPromptLower) ? "" : " TV sits on top."} No leftover doors.`
                      : /\b(?:sideboard|buffet|credenza)\b/.test(mediaPromptLower)
                        ? "Open front. No leftover doors."
                        : "Open front. TV sits on top. No leftover doors.",
            isAvTower(mediaPromptLower) || /\b(?:three|3)\s+(?:open\s+)?bays?\b/.test(mediaPromptLower)
              ? `${Math.max(3, shelves + 1)} usable open bays (stacked). Glue and screw the shelves; do not pin them.`
              : shelves
                ? `${shelves} fixed ${mediaWantsDoors ? "" : "open "}shelf line${shelves === 1 ? "" : "s"}. Glue and screw; do not pin them.`
                : openFullHeightBays
                  ? "Open bays, full height between the bottom and the top."
                  : "",
          ].filter((line) => line).join(" ")
        : kitchenBase
          ? [
              `Kitchen base cabinet — floor carcase with door${u.doors ? "(s)" : ""}, 3½" toekick, counter height ~${H}".`,
              shelves
                ? `${shelves} fixed shelf line${shelves === 1 ? "" : "s"} inside. Glue and screw; do not pin them.`
                : "Solid carcase with door(s).",
            ].join(" ")
          : climbStepShelf
            ? `One weight-bearing climb step-shelf at mid height to reach the top — freeze dims stay ${boxPhrase(W, D, H)}.`
          : isFilingShelf(prompt.toLowerCase())
            ? (() => {
                const bayN = Math.max(2, shelves + 1);
                return `Filing shelf — ${bayN} open bays (stacked), open front, not a drawer File cabinet. ${shelves} fixed open shelf line${shelves === 1 ? "" : "s"}. Glue and screw; do not pin them.`;
              })()
          : isPrinterStand(prompt.toLowerCase())
            ? shelves === 1
              ? `Printer stand with exactly one lower shelf under the top. Honor typed W×D×H.`
              : shelves
                ? `Printer stand with ${shelves} shelf line${shelves === 1 ? "" : "s"}.`
                : `Printer stand carcase. Shelf only when typed.`
          : shelves
            ? (spec.affordances ?? house?.affordances ?? []).includes("cubbies") || wantsShoes(frontLower)
              ? `${shelves} fixed shelf line${shelves === 1 ? "" : "s"}. Glue and screw; do not pin them.`
              : `${shelves} adjustable shelf line${shelves === 1 ? "" : "s"}.`
            : "Solid carcase.",
    ...(rodYs.length
      ? [
          rodYs.length > 1
            ? `A 1 1/4" closet rod in two sockets runs side to side ${Math.round(rodYs[rodYs.length - 1])}" up, with a second rod at ${Math.round(rodYs[0])}" for double hang${shelfYs.length ? ", and shelves above" : ""}.`
            : singleRodNote(rodYs[0], rodLowered),
        ]
      : omitRodForShelves
        ? [`The hanging rod is left out so the shelves keep ${closetShelfClearIn()}" clear between them.`]
        : []),
    alcove
      ? "Anchor uprights into studs. Shim the tight side. Do not rack the box to match a wonky wall."
      : "Level it. Add a back (already on the bench) so it cannot rack.",
    ...(!alcove && isKidsBookcase(prompt.toLowerCase())
      ? [
          `Kids bookcase: ${inchFrac(H)}" tall so a child reaches the top shelf. Anti-tip: strap the top to a wall stud anyway — kids climb shelves.`,
        ]
      : []),
    guidanceConfirmTalk(`${prompt} ${spec.name ?? ""}`, alcove ? "alcove" : "floor"),
  ];
  if (purposeNote) {
    for (let k = 0; k < notes.length; k++) notes[k] = notes[k].replace(/\s*TV sits on top\./, "");
    notes.splice(Math.min(3, notes.length), 0, purposeNote);
  }

  if (spec.typedAxes && isClassDefaultDensifyPrompt(prompt)) {
    const promptLowerAssumed = prompt.toLowerCase();
    // Universal densify Assumed klass — stem from identity, not a growing per-noun cascade.
    const stem =
      identityTitleStem(promptLowerAssumed) ||
      mediaIdentityLabel(promptLowerAssumed) ||
      (/linen/.test(promptLowerAssumed)
        ? "Linen"
        : spec.program === "vanity" || /\bvanity\b/.test(promptLowerAssumed)
          ? "Vanity"
          : isHingedLidChest(promptLowerAssumed) || (/\bchest\b/.test(promptLowerAssumed) && !/of\s+drawers/.test(promptLowerAssumed))
            ? "Chest"
            : /\bhutch\b/.test(promptLowerAssumed)
              ? "Hutch"
              : spec.program === "bookcase"
                ? "Bookcase"
                : spec.program === "media"
                  ? "Media console"
                  : spec.program === "closet" || spec.program === "wardrobe" || spec.program === "pantry"
                    ? "Closet"
                    : "Unit");
    const klass = `${stem.toLowerCase()} class default`;
    // Densified envelope honesty — stamp only typed axes into the title; note the rest.
    if (!spec.typedAxes.width) {
      notes.push(`Assumed ${W}" wide (${klass}) — type a width to lock it.`);
    }
    if (!spec.typedAxes.height) {
      notes.push(`Assumed ${H}" tall (${klass}) — type a height to lock it.`);
    }
    if (!spec.typedAxes.depth) {
      notes.push(`Assumed ${D}" deep (${klass}) — type a depth to lock it.`);
    }
  }

  // Keep TV / Media console identity through Measure dim merges — never naked "Media",
  // and always stamp live W×H×D onto the title.
  const promptLower = prompt.toLowerCase();
  const mediaStem =
    spec.program === "media"
      ? identityTitleStem(promptLower) || mediaIdentityLabel(promptLower) || "Media console"
      : identityTitleStem(promptLower);
  const storageAxes = spec.typedAxes;
  // Class-default densify: stamp only typed axes (incl. bare = stem only). Full triple keeps classic.
  const storagePartial =
    isClassDefaultDensifyPrompt(prompt) &&
    storageAxes &&
    !(storageAxes.width && storageAxes.height && storageAxes.depth);
  const stampFull = (stem: string) =>
    storagePartial
      ? stampTypedAxesTitle(stem, storageAxes!, { width: W, height: H, depth: D })
      : `${stem} ${boxPhrase(W, D, H)}`;
  const name = mediaStem
    ? stampFull(mediaStem)
    : kitchenBase && !/base|kitchen/i.test(spec.name)
      ? stampFull(/kitchen/.test(promptLower) ? "Kitchen base" : "Base cabinet")
      : (() => {
          const cleaned = stripSizeStamp(spec.name);
          // Scrub leftover naked Media / naked Bench (named sit) from an older brief.
          let stem = /^Media$/i.test(cleaned) ? "Media console" : cleaned || spec.name;
          const sitScrub = sitBenchTitleStem(promptLower);
          if (/^Bench$/i.test(stem) && sitScrub) {
            stem = sitScrub;
          }
          return stampFull(stem);
        })();
  if (slidingDoorNote) notes.push(slidingDoorNote);
  const notesNamed = notes.map((n, i) => (i === 0 ? n.replace(spec.name, name) : n));

  return {
    id: createId("proj"),
    name,
    prompt,
    kind: "closet",
    overall: { width: W, height: H, depth: D },
    instances: [],
    panels,
    primaryMaterialId: PLY,
    notes: notesNamed,
    historic: false,
    opening: spec.opening,
    fitted: {
      ...spec,
      name,
      unit: { ...spec.unit, shelfCount: rodY != null && !countTyped ? shelves : spec.unit.shelfCount },
    },
    assumptions: {
      load: spec.program === "bookcase" || spec.program === "pantry" ? "heavy" : "medium",
      units: "inches",
      installMode: alcove ? "alcove" : "freestanding",
      wallType: "wood_stud",
    },
  };
}

export function fittedFromPocketProject(project: YardProject): FittedSpec | undefined {
  return project.fitted ?? undefined;
}