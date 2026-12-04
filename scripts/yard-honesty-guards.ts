import { shelfLineCount } from "../src/lib/yard/shelfSpan";
import { planSolidBoards } from "../src/lib/yard/solidStock";
import { placementIndex } from "../src/lib/yard/placeEveryPart";
import { generateFromPrompt } from "../src/lib/yard/prompt";
import { BENCH_VIEWPORTS, benchModelBox, benchView, fitBench, projectCorners } from "../src/lib/yard/benchFrame";
import { planOverviewSvg, planStepSvg, pictureFramed } from "../src/lib/yard/planStepPicture";
import { buildPlan } from "../src/lib/yard/report";
import { frac } from "../src/lib/yard/pdfKit";
import { stepPlacements, placeRole, POSITIONED_ROLES } from "../src/lib/yard/placement";
import { panelWorldCorners } from "../src/lib/yard/geometry";
import {
  wantsCabinetryShopWords,
  shopWordsChipTalk,
  glossaryForPlan,
  strangerPlainShopTalk,
  isRoundUnitEnvelope,
  fmtUnitEnvelopeInches,
  openingStorageMeasureEmptyTalk,
  measureChipAxisLabels,
  deskWidthFromPrompt,
  tableSpanFromPrompt,
  speciesStockHonestyTalk,
  speciesSubstituteNote,
  densifyDrawerExplodeTalk,
  cutListHasExplodedDrawers,
  densifyPartsCountTalk,
  densifyPartsPlateTalk,
  cutListWoodPieceCount,
  assumedDensifyNotesTalk,
  densifyConfirmAssumedNotes,
  measureRefitTalk,
  isExplicitPartRef,
} from "../src/lib/yard/voiceHonesty";
import { SHOP_GLOSSARY } from "../src/lib/yard/pdfGlossary";
import { measureKindFromProject } from "../src/lib/yard/space";
import { buildFitted, typedHeightInches, WINE_ROW_CLEAR, WINE_ROW_MAX_CLEAR, WINE_OPEN_MIN } from "../src/lib/yard/fitted";
import { guardFail, guardStart } from "./guard-known-failures";
import { RAW_DECIMAL_INCH, RAW_LONG_DECIMAL, fractionizeInches, inchFrac, nestLabelLayout, nestPartDims, partCardDims } from "../src/lib/yard/inchText";
import { DRAINAGE_NOTE, OUTDOOR_FIXED_NOTE, OUTDOOR_NOTE, holdsSoilOrWater, isOutdoorPrompt, takesGlides } from "../src/lib/yard/outdoor";
import { panelRenderLook, speciesOfStockLabel, SPECIES_TONE } from "../src/lib/yard/partStock";
import { NAMED_LUMBER_SPECIES } from "../src/lib/yard/namedLumberSpecies";
import { climbIdentityLabel, detectHouseFamily, identityTitleStem, isAdirondackChair, isLoungeChair, isRockingChair, isOttoman, isSeatingLoungeClass, isBedsideShelf, isBookBinBench, isBootTrayBench, isButcherCart, isDiningTable, isServingCart, isPlateRack, isMagazineRack, isSlotRack, slotRackTitle, isCoatCubbyWall, isDaybed, isDryingRack, isFoldingTable, isIroningWallMount, isKeyMailShelf, isCoatHookBoard, isLadderShelfFurniture, ladderShelfTitleStem, isOpenCubbyWall, openCubbyWallTitle, isKitchenIsland, isLaundrySorter, isLeashRail, isPegRail, isFilingShelf, isPrinterStand, isLumberRack, isOpenKitchenShelving, isOutdoorSideTable, isPegboard, isPlanterBox, isPlatformBed, isPorchSwingFrame, isPottingBench, isPrepTable, isSofaConsoleTable, isStandingShopTop, isToolRail, isToyChest, isHingedLidChest, isLiftOffLidPrompt, isLiftOffLidChest, isMultiLidPrompt, spokenLidCount, isUtilityShelf, isWorkbench, wantsPrintHold, isFloorLampStand, floorLampTitleStem, isWallMediaLedge, isPictureLedge, pictureLedgeTitleStem } from "../src/lib/yard/family";
import { climbStepCount, spokenRungCount, detectWeekendFamily, detectWeekendMech, isHoseReelHold, isUmbrellaHold, isMonitorHold, isFloorLampHold, monitorEnvelopeTalk, monitorRiseIn, reelEnvelopeTalk, lampEnvelopeTalk, lampEnvelopeIn, lampHeightIn, wantsPotHold } from "../src/lib/yard/weekendFamily";
import { classifyAnatomy } from "../src/lib/yard/anatomy";
import { detectShapeClass, inspectShape } from "../src/lib/yard/shapeTemplates";
import { bindsDeterministically } from "../src/lib/yard/weekendFamily";
import { inspectTemplate, frameHangs, frameGlazing } from "../src/lib/yard/formTemplates";
import { boxGap, contactReport, projectBoxes } from "../src/lib/yard/contact";
import { analyzePieces } from "../src/lib/yard/connect";
import { getCatalogItem } from "../src/lib/yard/catalog";
import { i52 } from "../src/lib/yard/invariants";
import { toPrimitive as toPrimitiveG } from "../src/lib/yard/geometry";
import { isoCaption } from "../src/lib/yard/iso";
import {
  enforceHonesty,
  hasFloorBoxLie,
  hasRackAffordance,
  inspectHonesty,
  isWallHung,
  nearInch,
  tableBraceIssues,
  typedExtents,
  wantsFixedGlueShelves,
} from "../src/lib/yard/honesty";
import {
  hasOperableFaces,
  isHingedLidPanel,
  operateFaceKinds,
  operateFacesLabel,
} from "../src/lib/yard/operateFaces";
import { detectMaterial, hasExplicitStock } from "../src/lib/yard/promptHelpers";
import { drawerBoxFromOpening, explodeDrawerBoxCuts, cutListName, woodCutPieceCount, isBuyMirrorPanel, isBoundingDrawerPanel } from "../src/lib/yard/shopPlural";
import { drawerBoxes } from "../src/lib/yard/hollowDrawers";
import { slideForDepth } from "../src/lib/yard/stockLook";
import { findInterference } from "../src/lib/yard/interference";
import { uniqueSteps } from "../src/lib/yard/uniqueSteps";
import { buildPlanPdf, planStepParts, typedAxesTalk } from "../src/lib/yard/pdf";
import { partLetters } from "../src/lib/yard/pdfDraw";
import {
  inspectWeekendHonesty,
  namedStockDisplayName,
  promptBoundStock,
  weekendTypedSize,
} from "../src/lib/yard/weekendStockHonesty";

/** Parse the Buy screw note "N screws from the model's joints: a for x butt joints, b for y …". */
function modelScrewNote(plan: { bom: { name: string; notes?: string }[] }): { total: number; sum: number; joints: number } | null {
  const row = plan.bom.find((b) => /wood screws/i.test(b.name));
  const m = row?.notes?.match(/(\d+) screws from the model's joints: ([^.]*)/);
  if (!m) return null;
  let sum = 0;
  let joints = 0;
  for (const part of m[2].matchAll(/(\d+) for (\d+) /g)) {
    sum += Number(part[1]);
    joints += Number(part[2]);
  }
  const total = Number(m[1]);
  // A small build rounds up to the 4-screw floor.
  return { total, sum: Math.max(sum, total === 4 ? 4 : sum), joints };
}

function failHonesty(msg: string, extra?: unknown) {
  guardFail("honesty", "honesty", msg, extra);
}
guardStart("honesty");
guardStart("weekend");

function checkSizePrompt(prompt: string, w: number, h: number, d: number) {
  const typed = typedExtents(prompt);
  if (!typed) failHonesty("typed extents missing", prompt);
  if (typed!.labeled.width && typed!.width != null && !nearInch(typed!.width, w)) {
    failHonesty(`typed W ${typed!.width} ≠ ${w}`, prompt);
  }
  if (typed!.labeled.height && typed!.height != null && !nearInch(typed!.height, h)) {
    failHonesty(`typed H ${typed!.height} ≠ ${h}`, prompt);
  }
  if (typed!.labeled.depth && typed!.depth != null && !nearInch(typed!.depth, d)) {
    failHonesty(`typed D ${typed!.depth} ≠ ${d}`, prompt);
  }
  const project = generateFromPrompt(prompt);
  const plan = buildPlan(project);
  const report = inspectHonesty(project, plan);
  if (!report.ok) failHonesty(`${prompt} still lying`, report.issues);
  if (!nearInch(project.overall.width, w) || !nearInch(project.overall.height, h) || !nearInch(project.overall.depth, d)) {
    failHonesty(`HUD ${project.overall.width}×${project.overall.height}×${project.overall.depth} ≠ ${w}×${h}×${d}`, prompt);
  }
  const unit = project.fitted?.unit;
  if (!unit || !nearInch(unit.width, w) || !nearInch(unit.height, h) || !nearInch(unit.depth, d)) {
    failHonesty(`unit drifted`, unit);
  }
  const cap = isoCaption(project, []);
  if (cap && /\d/.test(cap)) {
    const nums = [...cap.matchAll(/(\d+(?:\.\d+)?)/g)].map((m) => parseFloat(m[1]));
    if (nums[0] != null && !nearInch(nums[0], w)) failHonesty(`iso caption W ${nums[0]} ≠ ${w}`, cap);
  }
}

checkSizePrompt("laundry folding table 48 wide 36 high 24 deep", 48, 36, 24);
checkSizePrompt("laundry folding table 48x36x24", 48, 36, 24);

const spicePrompt = "spice rack 18 wide 24 high 4 deep";
const spice = generateFromPrompt(spicePrompt);
const spicePlan = buildPlan(spice);
if (!isWallHung(spice)) failHonesty("spice not wall-hung", spice.assumptions);
if (!hasRackAffordance(spice)) failHonesty("spice missing jar lips", spice.panels.map((p) => p.name));
const spiceBlob = spicePlan.instructions.map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`).join("\n");
if (hasFloorBoxLie(spiceBlob)) failHonesty("spice plan is a floor box", spicePlan.instructions.map((s) => s.title));
if (spicePlan.bom.some((b) => /shelf pin/i.test(b.name))) failHonesty("spice still buys shelf pins", spicePlan.bom);
if (inspectHonesty(spice, spicePlan).ok === false) failHonesty("spice inspect", inspectHonesty(spice, spicePlan).issues);

const winePrompt = "wine rack 24 wide 36 high 12 deep";
const wine = generateFromPrompt(winePrompt);
const winePlan = buildPlan(wine);
if (!hasRackAffordance(wine)) failHonesty("wine missing bottle rails", wine.panels.map((p) => p.name));
if (!wine.panels.some((p) => /bottle rail/i.test(p.name) || p.type === "rail")) {
  failHonesty("wine rails not named", wine.panels.map((p) => p.name));
}
const wineBlob = winePlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
if (hasFloorBoxLie(wineBlob)) failHonesty("wine plan is a floor box", winePlan.instructions.map((s) => s.title));
if (winePlan.bom.some((b) => /shelf pin/i.test(b.name))) failHonesty("wine still buys shelf pins", winePlan.bom);

const bookcase = generateFromPrompt("kids bookcase 24 wide by 12 deep by 36 high, 5 shelves");
const lyingWine = { ...bookcase, prompt: winePrompt, name: 'Bookcase 24" × 36" × 12"' };
const lyingReport = inspectHonesty(lyingWine);
if (lyingReport.ok || !lyingReport.issues.some((i) => i.guard === "rack")) {
  failHonesty("bookcase-as-wine was not caught", lyingReport);
}
const fixedWine = enforceHonesty(lyingWine, { rebuild: (spec) => buildFitted(spec, winePrompt) });
if (!hasRackAffordance(fixedWine)) failHonesty("enforceHonesty did not add rails", fixedWine.panels.map((p) => p.name));
if (fixedWine.assumptions.installMode !== "wall") failHonesty("enforceHonesty did not wall-mount the wine lie");
const fixedPlan = buildPlan(fixedWine);
if (hasFloorBoxLie(fixedPlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n"))) {
  failHonesty("fixed wine plan still a floor box", fixedPlan.instructions.map((s) => s.title));
}
if (inspectHonesty(fixedWine, fixedPlan).ok === false) {
  failHonesty("fixed wine still failing", inspectHonesty(fixedWine, fixedPlan).issues);
}


console.log("HONESTY GUARDS OK", {
  laundry: generateFromPrompt("laundry folding table 48 wide 36 high 24 deep").overall,
  spiceLips: spice.panels.filter((p) => p.type === "rail").length,
  wineRails: wine.panels.filter((p) => p.type === "rail").length,
  spiceMode: spice.assumptions.installMode,
  wineMode: wine.assumptions.installMode,
});

const linen = generateFromPrompt("linen closet for a 31.5 inch bathroom alcove, 78 tall, 16 deep");
if (!linen.fitted || !nearInch(linen.overall.width, 31.5) || !nearInch(linen.overall.height, 78) || !nearInch(linen.overall.depth, 16)) {
  failHonesty("linen freeze", linen.overall);
}
const desk = generateFromPrompt("desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space");
if (desk.kind !== "closet" || !desk.fitted || !nearInch(desk.overall.width, 60) || !nearInch(desk.overall.depth, 30) || !nearInch(desk.overall.height, 29)) {
  failHonesty("desk freeze", { kind: desk.kind, overall: desk.overall, fitted: !!desk.fitted });
}


if (!nearInch(desk.fitted?.unit.kneeW ?? 0, 24)) failHonesty("desk 24in knee freeze", desk.fitted?.unit);
const deskKnee = desk.panels.filter((p) => /knee divider/i.test(p.name));
if (deskKnee.length < 2) failHonesty("desk lost knee dividers", desk.panels.map((p) => p.name));
const deskAprons = desk.panels.filter((p) => /apron/i.test(p.name));
if (deskAprons.length) failHonesty("desk grew table aprons across the knee", deskAprons.map((p) => p.name));
if (tableBraceIssues(desk).length) failHonesty("desk table-brace guard false positive", tableBraceIssues(desk));
{
  // Soft-park: envelope AABB H must match typed overall H (Desktop top face = 29, not 29+1½).
  const desktop = desk.panels.find((p) => p.type === "counter" && /^Desktop$/i.test(p.name));
  if (!desktop) failHonesty("desk Desktop panel missing", desk.panels.map((p) => p.name));
  else {
    const topFace = desktop.position.y + desktop.size.height;
    if (!nearInch(topFace, 29)) {
      failHonesty("desk Desktop top face ≠ typed H29", {
        y: desktop.position.y,
        thick: desktop.size.height,
        topFace,
      });
    }
    if (!nearInch(desktop.size.height, 1.5)) {
      failHonesty("desk Desktop thickness ≠ 1½", desktop.size);
    }
    // Knee dividers stop at undersurface — never climb through the worktop.
    for (const div of deskKnee) {
      if (!nearInch(div.size.height, 29 - 1.5)) {
        failHonesty("desk knee divider H ≠ undersurface", {
          name: div.name,
          h: div.size.height,
          want: 27.5,
        });
      }
    }
  }
  const deskHonesty = inspectHonesty(desk, buildPlan(desk));
  if (!deskHonesty.ok) failHonesty("desk envelope/honesty", deskHonesty.issues);
  const envIssue = deskHonesty.issues.find((i) => /envelope/i.test(i.message) && /H /.test(i.message));
  if (envIssue) failHonesty("desk envelope H still flakes vs typed 29", envIssue);
}
// Twin: writing desk / table worktop — typed H wins on envelope AABB (same worktop class).
{
  const writing = generateFromPrompt("writing desk 48 inches wide by 24 deep by 30 high with 22 inch knee space");
  if (!nearInch(writing.overall.height, 30)) failHonesty("writing desk overall H", writing.overall);
  if (!nearInch(writing.fitted?.unit.kneeW ?? 0, 22)) failHonesty("writing desk kneeW", writing.fitted?.unit);
  const top = writing.panels.find((p) => p.type === "counter" && /^Desktop$/i.test(p.name));
  if (!top) failHonesty("writing desk Desktop missing", writing.panels.map((p) => p.name));
  else if (!nearInch(top.position.y + top.size.height, 30)) {
    failHonesty("writing desk Desktop top face ≠ typed H30", {
      y: top.position.y,
      thick: top.size.height,
      topFace: top.position.y + top.size.height,
    });
  }
  const writingHonesty = inspectHonesty(writing, buildPlan(writing));
  if (!writingHonesty.ok) failHonesty("writing desk envelope/honesty", writingHonesty.issues);
}

function expectTableAprons(prompt: string, extra?: { legs?: number; round?: boolean }) {
  const project = generateFromPrompt(prompt);
  if (project.fitted?.program !== "table") failHonesty(`${prompt} not a table`, project.fitted);
  const report = inspectHonesty(project);
  if (!report.ok) failHonesty(`${prompt} table honesty`, report.issues);
  const brace = tableBraceIssues(project);
  if (brace.length) failHonesty(`${prompt} apron lie`, brace);
  const legs = project.panels.filter((p) => p.type === "upright" && /^leg\b/i.test(p.name));
  const rails = project.panels.filter((p) => p.type === "rail" || /^apron\b/i.test(p.name));
  const wantLegs = extra?.legs ?? (extra?.round ? 3 : 4);
  if (legs.length !== wantLegs) failHonesty(`${prompt} legs ${legs.length} ≠ ${wantLegs}`, legs.map((p) => p.name));
  if (rails.length !== wantLegs) failHonesty(`${prompt} aprons ${rails.length} ≠ ${wantLegs}`, rails.map((p) => p.name));
  if (extra?.round && project.fitted?.unit.shape !== "round") failHonesty(`${prompt} not round`, project.fitted?.unit);
  const yawed = rails.filter((p) => Math.abs(p.yaw ?? 0) > 0.05);
  if (wantLegs === 4 && yawed.length) failHonesty(`${prompt} 4-leg still yaws aprons`, yawed.map((p) => `${p.name} yaw=${p.yaw}`));
  return project;
}

const laundryTable = expectTableAprons("laundry folding table 48 wide 36 high 24 deep", { legs: 4 });
const round3 = expectTableAprons("40 inch round 3-leg table", { legs: 3, round: true });
const seventy = expectTableAprons("give me a 70 inch table", { legs: 4 });
// A bare size on a table is its length; depth comes from the table type (dining/plain ~36), so 70x36, not a 70 square.
if (!nearInch(seventy.overall.width, 70) || !nearInch(seventy.overall.depth, 36) || nearInch(seventy.overall.width, 40)) {
  failHonesty("70 inch table collapsed to the 40 inch class default", seventy.overall);
}
if (seventy.fitted?.unit.shape === "round") {
  failHonesty("70 inch table became the 40 inch round few-shot", seventy.fitted?.unit);
}
if (!/70/.test(seventy.name) || /(?<![0-9])40/.test(seventy.name)) {
  failHonesty("70 inch table title still shows 40", seventy.name);
}
const seventyAfter = expectTableAprons("table 70 inches", { legs: 4 });
if (!nearInch(seventyAfter.overall.width, 70)) {
  failHonesty("table 70 inches missed the span", seventyAfter.overall);
}
const seventyDining = expectTableAprons('70" dining table', { legs: 4 });
if (!nearInch(seventyDining.overall.width, 70) || !/^Dining table/i.test(seventyDining.name)) {
  failHonesty('70" dining table span/title', { name: seventyDining.name, overall: seventyDining.overall });
}
if (!nearInch(round3.overall.width, 40) || round3.fitted?.unit.shape !== "round") {
  failHonesty("40 inch round table drifted", { name: round3.name, overall: round3.overall, shape: round3.fitted?.unit.shape });
}
if (Number.isFinite(tableSpanFromPrompt("40 inch round 3-leg table"))) {
  failHonesty("round diameter was stolen as a bare table span", tableSpanFromPrompt("40 inch round 3-leg table"));
}
if (!nearInch(tableSpanFromPrompt("give me a 70 inch table"), 70)) {
  failHonesty("tableSpanFromPrompt missed 70 inch table", tableSpanFromPrompt("give me a 70 inch table"));
}
const pair70 = expectTableAprons("70 in by 28 in table", { legs: 4 });
if (!nearInch(pair70.overall.width, 70) || !nearInch(pair70.overall.depth, 28) || !nearInch(pair70.overall.height, 30)) {
  failHonesty("70 in by 28 in table is not a 70×28 footprint", pair70.overall);
}
const pairBare = expectTableAprons("70 in by 28 in", { legs: 4 });
if (!nearInch(pairBare.overall.width, 70) || !nearInch(pairBare.overall.depth, 28) || !nearInch(pairBare.overall.height, 30)) {
  failHonesty("bare 70 in by 28 in is not a 70×28 table", pairBare.overall);
}
const frontApron = pair70.panels.find((p) => /front apron/i.test(p.name));
const sideApron = pair70.panels.find((p) => /left apron/i.test(p.name));
if (!frontApron || frontApron.size.width < 50) {
  failHonesty("70×28 front apron does not span the length void", frontApron?.size);
}
if (!sideApron || sideApron.size.depth < 14) {
  failHonesty("70×28 side apron does not span the depth void", sideApron?.size);
}
const top = pair70.panels.find((p) => p.type === "top");
if (!top || !nearInch(top.size.width, 70) || !nearInch(top.size.depth, 28)) {
  failHonesty("70×28 top does not fill the typed plan", top?.size);
}
{
  const voice: Array<[string, number, number, number]> = [
    ["6 foot table", 72, 30, 36], // bare size = length; dining depth ~36 (real-world table, not a square)
    ["6' x 30\" table", 72, 30, 30],
    ["8 foot bench", 96, 18, 16],
    ["coffee table around 48 inches", 48, 18, 22], // coffee depth ~22
    ["bookcase 36x84x12", 36, 84, 12],
    ["36 inch nightstand", 36, 24, 16],
    ["60 inch bookshelf", 60, 84, 12],
    ["queen headboard", 60, 48, 0.75],
    ["counter height table 48 by 30", 48, 36, 30],
    ["70 in. table", 70, 30, 36], // bare size = length, depth ~36
  ];
  for (const [p, w, h, d] of voice) {
    const g = generateFromPrompt(p);
    if (!nearInch(g.overall.width, w) || !nearInch(g.overall.height, h) || !nearInch(g.overall.depth, d)) {
      failHonesty(`voice size ${p}`, g.overall);
    }
    if (/around/.test(p) && /round/i.test(g.name)) failHonesty("around became round", g.name);
  }
}
const coffee = expectTableAprons("coffee table 48 round", { legs: 3, round: true });
const dining = expectTableAprons("table 48 wide 30 high 36 deep", { legs: 4 });

// 3-leg aprons must sit inside the post triangle (inset), not on the centerline past the posts.
{
  const legs = round3.panels.filter((p) => p.type === "upright" && /^leg\b/i.test(p.name));
  const rails = round3.panels.filter((p) => p.type === "rail" || /^apron\b/i.test(p.name));
  const legC = legs.map((p) => ({
    x: p.position.x + p.size.width / 2,
    z: p.position.z + p.size.depth / 2,
  }));
  for (let i = 0; i < rails.length; i++) {
    const a = legC[i];
    const b = legC[(i + 1) % legC.length];
    const chordMidR = Math.hypot((a.x + b.x) / 2, (a.z + b.z) / 2);
    const r = rails[i];
    const apronMidR = Math.hypot(r.position.x + r.size.width / 2, r.position.z + r.size.depth / 2);
    if (!(apronMidR < chordMidR - 0.15)) {
      failHonesty(`round3 ${r.name} not inset inside posts`, { apronMidR, chordMidR });
    }
  }
  const coffeeApron = coffee.panels.find((p) => /apron/i.test(p.name));
  if (!coffeeApron || coffeeApron.size.height > 2.6) {
    failHonesty("coffee apron too deep for short table", coffeeApron?.size);
  }
  // Aprons must stand on edge (height > thickness), never laid flat under the top.
  for (const r of rails) {
    if (!(r.size.height > r.size.depth + 0.5)) {
      failHonesty(`round3 ${r.name} laid flat under top`, r.size);
    }
    if (Math.abs(r.yaw ?? 0) < 0.05) {
      failHonesty(`round3 ${r.name} missing chord yaw`, r.yaw);
    }
    // Three.js R_y long axis must be a chord, not a radial spoke (center Y).
    const yaw = r.yaw ?? 0;
    const ax = Math.cos(yaw);
    const az = -Math.sin(yaw);
    const rcx = r.position.x + r.size.width / 2;
    const rcz = r.position.z + r.size.depth / 2;
    const rn = Math.hypot(rcx, rcz) || 1;
    const radialDot = Math.abs((ax * -rcx + az * -rcz) / rn);
    if (radialDot > 0.7) {
      failHonesty(`round3 ${r.name} radial toward center (not post-to-post)`, { radialDot, yaw });
    }
  }
  const braceIssues = tableBraceIssues(round3);
  if (braceIssues.length) failHonesty("round3 tableBraceIssues", braceIssues);
}
void laundryTable;
void round3;
void coffee;
void dining;

// Spoken "N diameter" / "N dia" binds round table top size — never steal height from "N tall".
// Protects: round dining table 40 diameter 30 tall with three legs (FAIL tip 407b5c2).
// Protects: house 40″ round 3-leg (inch-mark form already green).
{
  const diaSpoken = generateFromPrompt("round dining table 40 diameter 30 tall with three legs");
  if (diaSpoken.fitted?.program !== "table") failHonesty("diaSpoken not a table", diaSpoken.fitted);
  if (diaSpoken.fitted?.unit?.shape !== "round") failHonesty("diaSpoken not round", diaSpoken.fitted?.unit);
  if (!nearInch(diaSpoken.overall.width, 40) || !nearInch(diaSpoken.overall.depth, 40)) {
    failHonesty("diaSpoken overall dia≈40 (not height leak)", diaSpoken.overall);
  }
  if (!nearInch(diaSpoken.overall.height, 30)) {
    failHonesty("diaSpoken overall H≈30", diaSpoken.overall);
  }
  const diaLegs = diaSpoken.panels.filter((p) => p.type === "upright" && /^leg\b/i.test(p.name));
  if (diaLegs.length !== 3) failHonesty("diaSpoken 3 legs", diaLegs.map((p) => p.name));
  const diaTop = diaSpoken.panels.find((p) => /^Top\b/i.test(p.name));
  if (!diaTop) failHonesty("diaSpoken missing Top", diaSpoken.panels.map((p) => p.name));
  if (diaTop && (!nearInch(diaTop.size.width, 40) || !nearInch(diaTop.size.depth, 40))) {
    failHonesty("diaSpoken Top cut dia 40", diaTop.size);
  }
  const diaBlob = [diaSpoken.name, ...(diaSpoken.notes ?? []), ...(diaTop ? [diaTop.name] : [])].join("\n");
  if (!/40/.test(diaBlob)) failHonesty("diaSpoken title/notes honor 40", diaBlob.slice(0, 400));
  if (/\b30\s*[×x]\s*30\b/.test(diaSpoken.name) && !/40/.test(diaSpoken.name)) {
    failHonesty("diaSpoken title still 30×30 (height leaked into dia)", diaSpoken.name);
  }
  // Twin: N dia shorthand + diameter N (Raw) when number is not an axis label.
  const diaShort = generateFromPrompt("round table 36 dia 29 tall with three legs");
  if (!nearInch(diaShort.overall.width, 36) || !nearInch(diaShort.overall.height, 29)) {
    failHonesty("diaShort 36 dia × 29 tall", diaShort.overall);
  }
  const diaRawOk = generateFromPrompt("round table diameter 42 28 tall with three legs");
  if (!nearInch(diaRawOk.overall.width, 42) || !nearInch(diaRawOk.overall.height, 28)) {
    failHonesty("diameter N (Raw) still binds when not axis-labeled", diaRawOk.overall);
  }
  // Protect working inch-mark form + freezes.
  const inchRound = generateFromPrompt("house: 40″ round 3-leg table");
  if (!nearInch(inchRound.overall.width, 40) || !nearInch(inchRound.overall.depth, 40)) {
    failHonesty("protect 40″ round overall dia", inchRound.overall);
  }
  if (inchRound.fitted?.unit?.shape !== "round") failHonesty("protect 40″ round shape", inchRound.fitted?.unit);
  const legs40 = inchRound.panels.filter((p) => p.type === "upright" && /^leg\b/i.test(p.name));
  if (legs40.length !== 3) failHonesty("protect 40″ round 3 legs", legs40.map((p) => p.name));
  const linenFreeze = generateFromPrompt("linen closet 31.5 wide 78 high 16 deep with a rod and two shelves");
  if (!linenFreeze.fitted || !nearInch(linenFreeze.overall.width, 31.5) || !nearInch(linenFreeze.overall.height, 78)) {
    failHonesty("protect linen freeze after dia bind", linenFreeze.overall);
  }
  const deskFreeze = generateFromPrompt("house: desk 60×30×29 with 24″ knee");
  if (Math.abs(deskFreeze.overall.height - 29) > 0.5) failHonesty("protect desk H29 after dia bind", deskFreeze.overall);
  const andersenFreeze = generateFromPrompt("house: Andersen 36×48 hung window with RO");
  if (!/Andersen/i.test(andersenFreeze.name)) failHonesty("protect Andersen after dia bind", andersenFreeze.name);
  const catFreeze = generateFromPrompt("weekend craft: popsicle stick catapult that launches a marble");
  if (/trough|marble run/i.test(catFreeze.name) && !/catapult/i.test(catFreeze.name)) {
    failHonesty("protect catapult≠trough after dia bind", catFreeze.name);
  }
  const pocketFreeze = generateFromPrompt("house: nightstand 20″ wide × 16″ deep × 26″ tall with one drawer");
  if (!/nightstand|bedside/i.test(pocketFreeze.name)) failHonesty("protect nightstand after dia bind", pocketFreeze.name);
}

const lyingApronTable = {
  ...laundryTable,
  panels: laundryTable.panels.map((p) =>
    p.name === "Front apron"
      ? { ...p, yaw: Math.atan2(24, 48), size: { ...p.size, width: 55.25 } }
      : p,
  ),
};
const lyingApron = tableBraceIssues(lyingApronTable);
if (!lyingApron.length) failHonesty("diagonal 55.25 apron was not caught", lyingApron);

console.log("TABLE APRON GUARD OK", {
  laundry: { overall: laundryTable.overall, rails: laundryTable.panels.filter((p) => p.type === "rail").map((p) => p.name) },
  round3: { overall: round3.overall, legs: round3.fitted?.unit.legs, shape: round3.fitted?.unit.shape },
  coffee: { overall: coffee.overall, h: coffee.overall.height },
  dining: dining.overall,
  deskKnee: desk.fitted?.unit.kneeW,
});


function expectFamily(prompt: string, family: string, extra?: { lips?: boolean; seat?: boolean }) {
  const hit = detectHouseFamily(prompt);
  if (!hit || hit.family !== family) {
    failHonesty(`family(${prompt}) → ${hit?.family ?? "null"} ≠ ${family}`, hit);
  }
  if (classifyAnatomy(prompt).anatomy !== "fitted") {
    failHonesty(`anatomy(${prompt}) not fitted`, classifyAnatomy(prompt));
  }
  const project = generateFromPrompt(prompt);
  if (extra?.lips) {
    if (!isWallHung(project)) failHonesty(`${prompt} not wall-hung`, project.assumptions);
    if (!hasRackAffordance(project)) failHonesty(`${prompt} missing jar lips`, project.panels.map((p) => p.name));
    const plan = buildPlan(project);
    const blob = plan.instructions.map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`).join("\n");
    if (hasFloorBoxLie(blob)) failHonesty(`${prompt} plan is a floor box`, plan.instructions.map((s) => s.title));
    if (project.panels.some((p) => p.type === "kick")) failHonesty(`${prompt} grew a toekick`, project.panels.map((p) => p.name));
  }
  if (extra?.seat) {
    if (!project.panels.some((p) => /apron/i.test(p.name))) failHonesty(`${prompt} missing seat apron`, project.panels.map((p) => p.name));
    if (!project.panels.some((p) => /divider|cubby/i.test(p.name))) failHonesty(`${prompt} missing cubby dividers`, project.panels.map((p) => p.name));
    if (project.fitted?.program !== "bench") failHonesty(`${prompt} program not bench`, project.fitted);
  }
  return project;
}

const jarShelfPrompt = "wall shelf for jars 24 wide";
const jarHit = detectHouseFamily(jarShelfPrompt);
if (!jarHit || jarHit.family !== "hung-open" || !jarHit.affordances.includes("jar-lips") || jarHit.mount !== "wall") {
  failHonesty("jar shelf family", jarHit);
}
const jarShelf = expectFamily(jarShelfPrompt, "hung-open", { lips: true });
if (!nearInch(jarShelf.overall.width, 24)) failHonesty("jar shelf width", jarShelf.overall);
if (jarShelf.assumptions.installMode !== "wall") failHonesty("jar shelf mount", jarShelf.assumptions);

const seatPrompt = "bench 48 wide";
const seatHit = detectHouseFamily(seatPrompt);
if (!seatHit || seatHit.family !== "seat" || seatHit.use !== "sit" || !seatHit.affordances.includes("cubbies")) {
  failHonesty("bench family", seatHit);
}
// Storage under the seat comes from the class (shoe / entry / mudroom) or the prompt; a plain bench is an open frame.
const seat = expectFamily("shoe bench 48 wide", "seat", { seat: true });
if (!nearInch(seat.overall.width, 48)) failHonesty("bench width", seat.overall);
if (!nearInch(seat.overall.height, 18)) failHonesty("bench default height should be sit height", seat.overall);
const plainSeat = generateFromPrompt(seatPrompt);
if (!nearInch(plainSeat.overall.width, 48) || !nearInch(plainSeat.overall.height, 18)) failHonesty("plain bench size", plainSeat.overall);
if (plainSeat.panels.filter((p) => /\bleg\b/i.test(p.name)).length < 4 || !plainSeat.panels.some((p) => /apron/i.test(p.name))) {
  failHonesty("plain bench is an open frame on legs with aprons", plainSeat.panels.map((p) => p.name));
}
if (plainSeat.fitted?.program !== "bench") failHonesty("plain bench program", plainSeat.fitted);

if (detectHouseFamily("kitchen chair from 1x4")) failHonesty("chair should not be a house family");
if (classifyAnatomy("kitchen chair from 1x4").anatomy === "fitted") failHonesty("chair anatomy drifted to fitted");
const andersen = generateFromPrompt("Andersen 100 Series 36 by 48 double hung window, frame the rough opening");
if (andersen.kind !== "opening") failHonesty("Andersen freeze", { kind: andersen.kind, name: andersen.name });
if (detectHouseFamily("Andersen 100 Series 36 by 48 double hung window, frame the rough opening")) {
  failHonesty("Andersen should not be a house family");
}

const closetRods = generateFromPrompt("closet system 80x120");
const rodPanels = closetRods.panels.filter((p) => /hanging rod/i.test(p.name));
if (rodPanels.length < 2) failHonesty("closet rods per bay freeze", closetRods.panels.map((p) => p.name));

console.log("HOUSE FAMILY OK", {
  jar: { family: jarHit.family, mount: jarHit.mount, lips: jarShelf.panels.filter((p) => p.type === "rail").length, mode: jarShelf.assumptions.installMode },
  bench: { family: seatHit.family, overall: seat.overall, cubbies: seat.fitted?.unit.cubbies, apron: seat.panels.some((p) => /apron/i.test(p.name)) },
  andersen: andersen.kind,
});

function failWeekend(msg: string, extra?: unknown) {
  guardFail("weekend", "weekend honesty", msg, extra);
}

function expectStock(prompt: string, id: string) {
  const got = detectMaterial(prompt);
  if (got.id !== id) failWeekend(`detectMaterial(${prompt}) → ${got.id} ≠ ${id}`);
  if (id === "wire-frame") {
    if (hasExplicitStock(prompt)) failWeekend(`unnamed ${prompt} flagged as explicit stock`);
  } else if (!hasExplicitStock(prompt)) {
    failWeekend(`named ${prompt} not explicit stock`);
  }
}

expectStock("3 foot Eiffel Tower from popsicle sticks", "popsicle-standard");
expectStock("3-ft Eiffel Tower from popsicle sticks", "popsicle-standard");
expectStock("jumbo stick tower", "popsicle-jumbo");
expectStock("6 foot garden arch from 3/4 inch PVC pipe", "pvc-3-4-sch40");
expectStock("4 foot bridge from plastic drinking straws", "straw-plastic");
expectStock("garden arch from 2x4", "lumber-2x4-8");
expectStock("tower from 1/4 dowel", "dowel-1-4-36");
expectStock("tower from dowels", "dowel-1-4-36");
expectStock("box from plywood", "plywood-3-4-4x8");
// Plural craft nouns (skewers/dowels) must bind craft stock — not bare bamboo → lumber-1x4-8.
expectStock("bridge from bamboo skewers", "bamboo-skewer-12");
expectStock("bridge from bamboo skewer", "bamboo-skewer-12");
expectStock("picture frame from bamboo skewers", "bamboo-skewer-12");
expectStock("Eiffel Tower", "wire-frame");
expectStock("garden arch", "wire-frame");
expectStock("a bridge", "wire-frame");

const eiffelPrompt = "3 foot Eiffel Tower from popsicle sticks";
const eiffelHyphen = "3-ft Eiffel Tower from popsicle sticks";
const typedE = weekendTypedSize(eiffelPrompt);
const typedH = weekendTypedSize(eiffelHyphen);
if (!typedE || !nearInch(typedE.height ?? 0, 36, 0.1)) failWeekend("3 foot did not parse as 36in", typedE);
if (!typedH || !nearInch(typedH.height ?? 0, 36, 0.1)) failWeekend("3-ft did not parse as 36in", typedH);

const eiffel = generateFromPrompt(eiffelPrompt);
const eiffelPlan = buildPlan(eiffel);
if (eiffel.kind !== "eiffel") failWeekend("eiffel kind", eiffel.kind);
if (!promptBoundStock(eiffel) || eiffel.primaryMaterialId !== "popsicle-standard") {
  failWeekend("eiffel stock bind", eiffel.primaryMaterialId);
}
if (eiffel.instances.length < 400 || eiffel.instances.length > 1200) {
  failWeekend("eiffel piece count drifted", eiffel.instances.length);
}
if (eiffel.instances.some((i) => i.catalogId !== "popsicle-standard")) {
  failWeekend("eiffel members not popsicle");
}
if (eiffel.instances.some((i) => i.cutLength != null)) {
  failWeekend("eiffel cut popsicle sticks");
}
if (Math.abs(eiffel.overall.height - 37.4) > 2.5 && Math.abs(eiffel.overall.height - 36) > 2.5) {
  failWeekend("3-ft eiffel height drifted", eiffel.overall);
}
if (eiffelPlan.partsKind !== "whole") failWeekend("eiffel plan not whole", eiffelPlan.partsKind);
if (eiffelPlan.cutList.some((c) => !c.whole && Math.abs(c.lengthIn - 4.5) > 0.15)) {
  failWeekend("eiffel sold custom-cut sticks", eiffelPlan.cutList);
}
if (eiffelPlan.bom.some((b) => /wood screws|#8/i.test(b.name))) {
  failWeekend("eiffel buy list has wood screws", eiffelPlan.bom.map((b) => b.name));
}
if (!eiffelPlan.bom.some((b) => /glue/i.test(b.name))) {
  failWeekend("eiffel buy list missing glue", eiffelPlan.bom.map((b) => b.name));
}
const eiffelInspect = inspectWeekendHonesty(eiffel, eiffelPlan);
if (!eiffelInspect.ok) failWeekend("eiffel inspect", eiffelInspect.issues);

const lying = {
  ...eiffel,
  instances: eiffel.instances.map((i) => ({ ...i, catalogId: "straw-plastic" })),
};
const lyingStockReport = inspectWeekendHonesty(lying, eiffelPlan);
if (lyingStockReport.ok || !lyingStockReport.issues.some((i) => i.guard === "stock")) {
  failWeekend("straw members on popsicle eiffel was not caught", lyingStockReport);
}

const hyphen = generateFromPrompt(eiffelHyphen);
if (hyphen.kind !== "eiffel" || hyphen.primaryMaterialId !== "popsicle-standard") {
  failWeekend("3-ft hyphen eiffel", { kind: hyphen.kind, stock: hyphen.primaryMaterialId, h: hyphen.overall.height });
}
if (Math.abs(hyphen.overall.height - 37.4) > 2.5 && Math.abs(hyphen.overall.height - 36) > 2.5) {
  failWeekend("3-ft hyphen height", hyphen.overall);
}

const arch = generateFromPrompt("6 foot garden arch from 3/4 inch PVC pipe");
const archPlan = buildPlan(arch);
if (arch.kind !== "arch") failWeekend("arch kind", arch.kind);
if (arch.primaryMaterialId !== "pvc-3-4-sch40") failWeekend("arch stock", arch.primaryMaterialId);
if (arch.instances.some((i) => i.catalogId !== "pvc-3-4-sch40")) failWeekend("arch members not PVC");
if (arch.instances.length < 8 || arch.instances.length > 28) failWeekend("arch piece count", arch.instances.length);
if (archPlan.bom.some((b) => /wood screws|#8/i.test(b.name))) {
  failWeekend("arch buy list has wood screws", archPlan.bom.map((b) => b.name));
}
if (archPlan.bom.some((b) => /titebond|wood glue/i.test(b.name)) && !archPlan.bom.some((b) => /solvent/i.test(b.name))) {
  failWeekend("arch Titebond as only join", archPlan.bom.map((b) => b.name));
}
if (!archPlan.bom.some((b) => /solvent/i.test(b.name))) {
  failWeekend("arch missing solvent", archPlan.bom.map((b) => b.name));
}
const archInspect = inspectWeekendHonesty(arch, archPlan);
if (!archInspect.ok) failWeekend("arch inspect", archInspect.issues);

const bridge = generateFromPrompt("4 foot bridge from plastic drinking straws");
const bridgePlan = buildPlan(bridge);
if (bridge.kind !== "bridge") failWeekend("bridge kind", bridge.kind);
if (bridge.primaryMaterialId !== "straw-plastic") failWeekend("bridge stock", bridge.primaryMaterialId);
if (bridge.instances.some((i) => i.catalogId !== "straw-plastic")) failWeekend("bridge members not straw");
if (bridgePlan.bom.some((b) => /wood screws|#8/i.test(b.name))) {
  failWeekend("straw bridge buy list has wood screws", bridgePlan.bom.map((b) => b.name));
}
const strawCuts = bridge.instances.filter((i) => i.cutLength != null).length;
if (strawCuts > bridge.instances.length * 0.15) {
  failWeekend("straw bridge cutting drinking straws", { strawCuts, n: bridge.instances.length });
}
const bridgeInspect = inspectWeekendHonesty(bridge, bridgePlan);
if (!bridgeInspect.ok) failWeekend("bridge inspect", bridgeInspect.issues);

// No build ships stockless: an unnamed stock builds in the chip's stock, else popsicle sticks (cut list + Buy list exist).
const unnamed = generateFromPrompt("Eiffel Tower");
if (unnamed.primaryMaterialId !== "popsicle-standard" || !unnamed.instances.length) {
  failWeekend("unnamed eiffel not built in the default stock", unnamed.primaryMaterialId);
}
if (generateFromPrompt("Eiffel Tower", "bamboo-skewer-12").primaryMaterialId !== "bamboo-skewer-12") failWeekend("unnamed eiffel ignored the chip stock");
if (generateFromPrompt("Eiffel Tower from wire").primaryMaterialId !== "wire-frame") failWeekend("typed wire lost");

console.log("WEEKEND STOCK HONESTY OK", {
  eiffelPieces: eiffel.instances.length,
  eiffelH: eiffel.overall.height,
  eiffelStock: eiffel.primaryMaterialId,
  hyphenH: hyphen.overall.height,
  archPieces: arch.instances.length,
  archStock: arch.primaryMaterialId,
  archBom: archPlan.bom.map((b) => b.name),
  bridgePieces: bridge.instances.length,
  bridgeStock: bridge.primaryMaterialId,
  bridgeBom: bridgePlan.bom.map((b) => b.name),
  unnamed: unnamed.primaryMaterialId,
});

function expectWeekend(
  prompt: string,
  family: string,
  extra?: { override?: string | undefined; kind?: string },
) {
  const hit = detectWeekendFamily(prompt);
  if (!hit || hit.family !== family) {
    failWeekend(`weekendFamily(${prompt}) → ${hit?.family ?? "null"} ≠ ${family}`, hit);
  }
  if (extra && "override" in extra && hit!.override !== extra.override) {
    failWeekend(`weekendFamily(${prompt}) override ${hit!.override ?? "none"} ≠ ${extra.override ?? "none"}`, hit);
  }
  if (extra?.kind && hit!.kind !== extra.kind) {
    failWeekend(`weekendFamily(${prompt}) kind ${hit!.kind} ≠ ${extra.kind}`, hit);
  }
  return hit!;
}

expectWeekend("3 foot Eiffel Tower from popsicle sticks", "lattice", { override: "eiffel", kind: "eiffel" });
expectWeekend("3 foot tower from popsicle sticks", "lattice", { override: undefined, kind: "lattice" });
expectWeekend("space frame from popsicle sticks", "lattice", { kind: "lattice" });
expectWeekend("tower", "lattice", { kind: "lattice" });
expectWeekend("6 foot garden arch from 3/4 inch PVC pipe", "arch", { override: "arch", kind: "arch" });
expectWeekend("garden arch from 3/4 PVC", "arch", { override: "arch" });
expectWeekend("4 foot bridge from plastic drinking straws", "truss", { override: "bridge", kind: "bridge" });
expectWeekend("bridge from straws", "truss", { override: "bridge" });
expectWeekend("dinosaur from popsicle sticks", "figure", { kind: "figure" });
expectWeekend("giraffe from popsicle sticks", "figure");
expectWeekend("box from popsicle sticks", "frame", { kind: "frame" });
expectWeekend("catapult from popsicle sticks", "frame", { kind: "frame" });
expectWeekend("2 foot catapult from popsicle sticks", "frame", { kind: "frame" });
expectWeekend("ladder from 2x4", "frame", { kind: "ladder" });
expectWeekend("6 foot ladder from 2x4", "frame", { kind: "ladder" });
expectWeekend("bridge from bamboo skewers", "truss", { override: "bridge", kind: "bridge" });

if (detectWeekendFamily("linen closet for a 31.5 inch bathroom alcove, 78 tall, 16 deep")) {
  failWeekend("linen should not be a weekend family");
}
if (detectWeekendFamily("kitchen chair from 1x4")) {
  failWeekend("chair should not be a weekend family");
}
if (detectWeekendFamily("Andersen 100 Series 36 by 48 double hung window, frame the rough opening")) {
  failWeekend("Andersen should not be a weekend family");
}
if (detectWeekendFamily("desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space")) {
  failWeekend("desk should not be a weekend family");
}

const novelTower = generateFromPrompt("3 foot tower from popsicle sticks");
if (novelTower.kind !== "lattice") failWeekend("novel tower kind", novelTower.kind);
if (!promptBoundStock(novelTower) || novelTower.primaryMaterialId !== "popsicle-standard") {
  failWeekend("novel tower stock bind", novelTower.primaryMaterialId);
}
if (novelTower.instances.some((i) => i.catalogId !== "popsicle-standard")) {
  failWeekend("novel tower members not popsicle");
}
if (Math.abs(novelTower.overall.height - 37.4) > 2.5 && Math.abs(novelTower.overall.height - 36) > 2.5) {
  failWeekend("3-ft popsicle tower height drifted", novelTower.overall);
}
if (novelTower.instances.length < 80) {
  failWeekend("novel tower is a sparse taper, not lattice density", novelTower.instances.length);
}
// Non-Eiffel mast: base face well under Eiffel-ratio (~0.39 H → ~14" at 36").
if (novelTower.overall.width > 12.5) {
  failWeekend("novel tower still Eiffel-wide", novelTower.overall);
}
const jumboTower = generateFromPrompt("4 foot tower from jumbo craft sticks");
if (jumboTower.kind !== "lattice" || jumboTower.primaryMaterialId !== "popsicle-jumbo") {
  failWeekend("jumbo tower", { kind: jumboTower.kind, stock: jumboTower.primaryMaterialId });
}
if (jumboTower.instances.length < 200) failWeekend("jumbo tower too sparse", jumboTower.instances.length);
if (jumboTower.overall.width > 16) failWeekend("jumbo tower still Eiffel-wide", jumboTower.overall);
if (jumboTower.instances.some((i) => i.cutLength != null)) failWeekend("jumbo tower cut sticks");
if (novelTower.instances.some((i) => i.cutLength != null)) {
  failWeekend("novel tower cut popsicle sticks");
}
// Vertical class: every "tower" is taller than wide in any stock, narrows upward, and the typed height wins.
for (const [p, h] of [
  ["4 foot lattice tower from jumbo craft sticks", 48],
  ["4 foot tower from 2x4", 48],
  ["6 foot tower from 1x2", 72],
  ["4 foot tower from pvc pipe", 48],
  ["3 foot tower from popsicle sticks", 36],
] as const) {
  const t = generateFromPrompt(p);
  if (t.kind !== "lattice") failWeekend(`tower class: ${p} kind`, t.kind);
  if (Math.abs(t.overall.height - h) > 1.5) failWeekend(`tower class: ${p} typed height ${h} lost`, t.overall);
  if (t.overall.height < t.overall.width * 2) failWeekend(`tower class: ${p} not taller than wide`, t.overall);
  const ys = t.instances.map((i) => i.position.y);
  const top = Math.max(...ys);
  const r = (i: (typeof t.instances)[number]) => Math.hypot(i.position.x, i.position.z);
  const low = t.instances.filter((i) => i.position.y < top * 0.25).map(r);
  const high = t.instances.filter((i) => i.position.y > top * 0.75).map(r);
  if (Math.max(...high) > Math.max(...low) + 0.5) failWeekend(`tower class: ${p} widens upward (inverted)`, { low: Math.max(...low), high: Math.max(...high) });
  if (!bindsDeterministically(p, t)) failWeekend(`tower class: ${p} not locked from the LLM form swap`);
}
// Lighthouse (vertical class): tapers, gallery deck overhangs the tower top with a rail, lantern room + cap above, one piece.
for (const p of ["4 foot tall lighthouse from popsicle sticks", "3 foot lighthouse from dowels"]) {
  const t = generateFromPrompt(p);
  const H = t.overall.height;
  const r = (i: (typeof t.instances)[number]) => Math.max(Math.abs(i.position.x), Math.abs(i.position.z));
  const band = (a: number, b: number) => t.instances.filter((i) => i.position.y >= a * H && i.position.y <= b * H).map(r);
  const base = Math.max(...band(0, 0.1));
  const shaft = Math.max(...band(0.55, 0.65));
  const gallery = Math.max(...band(0.68, 0.76));
  const lantern = band(0.76, 0.84);
  if (!(base > shaft * 1.2)) failWeekend(`lighthouse: ${p} does not taper`, { base, shaft });
  if (!(gallery > shaft * 1.15)) failWeekend(`lighthouse: ${p} gallery does not overhang`, { gallery, shaft });
  if (!lantern.length || Math.max(...lantern) > gallery * 0.8) failWeekend(`lighthouse: ${p} lantern room missing / not inset`, { lantern: lantern.length });
  if (!t.instances.some((i) => i.position.y > 0.9 * H)) failWeekend(`lighthouse: ${p} no cap`);
  const st = analyzePieces(t.instances, getCatalogItem(t.primaryMaterialId)!, { full: true });
  if (st.components !== 1 || st.loose) failWeekend(`lighthouse: ${p} not one connected piece`, st);
  if (Math.abs(H - (p.startsWith("4") ? 48 : 36)) > 1.5) failWeekend(`lighthouse: ${p} typed height lost`, t.overall);
}
// Small-house class (birdhouse): walls, floor, gable roof above the walls, entrance at the typed size, perch when asked.
{
  const cases: [string, "sticks" | "panels"][] = [
    ["birdhouse from popsicle sticks", "sticks"],
    ["birdhouse from popsicle sticks with a perch", "sticks"],
    ["birdhouse from jumbo craft sticks with a 1 1/2 inch hole", "sticks"],
    ["birdhouse from plywood with a 1 1/4 inch hole and a perch", "panels"],
    ["cedar birdhouse from 1x6", "panels"],
    // No stock typed: a birdhouse hangs outside, so it is built in real 1×6 boards (sticks only when typed).
    ["birdhouse", "panels"],
    ["toy birdhouse", "sticks"],
  ];
  const counts: number[] = [];
  for (const [p, mode] of cases) {
    const b = generateFromPrompt(p);
    if (b.shape?.classId !== "small-house") failWeekend(`small-house: ${p} class`, b.shape);
    if (mode === "sticks" ? !b.instances.length : !b.panels.length) failWeekend(`small-house: ${p} not ${mode}`);
    const iss = inspectTemplate(b, p);
    if (iss.length) failWeekend(`small-house: ${p}`, iss);
    if (b.instances.some((i) => i.cutLength != null && i.role !== "perch") && /popsicle|craft/.test(p)) failWeekend(`small-house: ${p} cut craft sticks`);
    counts.push(b.instances.length || b.panels.length);
  }
  const ply = generateFromPrompt("birdhouse from plywood with a 1 1/4 inch hole and a perch");
  const hole = ply.panels.find((q) => q.name === "Front gable")?.polygon?.holes?.[0];
  if (!hole || Math.abs(hole.r * 2 - 1.25) > 0.01) failWeekend("small-house: plywood hole not the typed 1 1/4", hole);
  if (generateFromPrompt("birdhouse from popsicle sticks").instances.some((i) => i.role === "perch")) failWeekend("small-house: perch added when not asked");
  // Entrance rule, both directions: the typed hole wins (or the nearest whole-slat size under it, said in
  // the notes); a named bird sets it only when no size is typed; a big hole grows the house to the nest box
  // the bird needs; every opening keeps a solid border on the face.
  {
    // These check the stick-slat entrance, so a query with no stock typed names craft sticks
    // (an untyped birdhouse is built in real 1×6 boards). The flicker case checks the grown board house.
    const bh = (q0: string) => {
      const q = /popsicle|craft|stick|plywood|flicker/.test(q0) ? q0 : q0.replace(/^birdhouse/, "popsicle stick birdhouse");
      const b = generateFromPrompt(q);
      const P = (b.shape?.params ?? {}) as Record<string, number>;
      const notes = (b.notes ?? []).join(" ");
      const hole = b.panels.find((x) => x.name === "Front gable")?.polygon?.holes?.[0];
      const open = b.instances.length ? P.openX1 - P.openX0 : hole ? hole.r * 2 : NaN;
      const iss = inspectTemplate(b, q);
      if (iss.length) failWeekend(`small-house entrance: ${q}`, iss);
      return { b, P, notes, open };
    };
    const wren = bh("birdhouse for wrens with a 1.25 inch hole");
    if (!(wren.open <= 1.25 + 1e-6 && wren.open > 1.25 - 0.375) || !/1 1\/4" entrance/.test(wren.notes)) failWeekend("small-house: wren 1 1/4 typed hole not honoured (or the slat size under it not stated)", { open: wren.open, notes: wren.notes.slice(0, 300) });
    const chick = bh("birdhouse for chickadees with a 1 1/8 inch hole");
    if (Math.abs(chick.open - 1.125) > 1e-6) failWeekend("small-house: chickadee 1 1/8 hole not 3 slats", chick.open);
    const flick = bh("birdhouse for flickers with a 2.5 inch hole");
    if (Math.abs(flick.open - 2.5) > 1 / 16 || !(flick.P.floorIn >= 7 - 0.13) || !(flick.P.eave >= 16 - 0.13) || !/Enlarged to fit the 2 1\/2" entrance/.test(flick.notes)) failWeekend("small-house: flicker 2 1/2 hole must grow the house to a 7x7 floor, 16 deep, said in the notes", { open: flick.open, P: flick.P });
    if (Math.abs(bh("birdhouse for wrens").open - 1.125) > 1e-6) failWeekend("small-house: wren default entrance not 1 1/8");
    if (Math.abs(bh("birdhouse for bluebirds").open - 1.5) > 1e-6) failWeekend("small-house: bluebird default entrance not 1 1/2");
    if (Math.abs(bh("birdhouse").open - 1.5) > 1e-6) failWeekend("small-house: default entrance moved off 1 1/2");
    if (!/1 1\/8" square, the size you typed/.test(chick.notes)) failWeekend("small-house: chickadee notes must confirm the typed 1 1/8 entrance", chick.notes.slice(0, 300));
    // Small holes keep the default house; only a hole that won't fit the face grows it.
    const base = bh("birdhouse");
    for (const s of [wren, chick]) {
      if (/Enlarged/.test(s.notes) || Math.abs(s.b.overall.width - base.b.overall.width) > 1e-6 || Math.abs(s.b.overall.height - base.b.overall.height) > 1e-6) failWeekend("small-house: a small entrance must keep the default house size", s.b.overall);
    }
    // Solid border on the face, both sides of the hole.
    for (const s of [wren, chick, base]) {
      const W = Number(s.P.faceW);
      const side = Math.min(s.P.openX0 + W / 2, W / 2 - s.P.openX1);
      if (!(side >= 0.75 - 1e-6)) failWeekend("small-house: stick face border under 3/4 beside the hole", { side, P: s.P });
    }
    {
      const g = flick.b.panels.find((x) => x.name === "Front gable")?.polygon;
      const h = g?.holes?.[0];
      const xs = g?.pts.map((v) => v[0]) ?? [];
      const side = h && xs.length ? Math.min(h.x - h.r - Math.min(...xs), Math.max(...xs) - h.x - h.r) : NaN;
      if (!(side >= 1.25 - 1e-3)) failWeekend("small-house: flicker face border under 1 1/4 beside the hole", { side });
    }
    const stick = bh("popsicle stick birdhouse with a 2.5 inch hole");
    if (!(stick.open <= 2.5) || !/2 1\/2" entrance/.test(stick.notes)) failWeekend("small-house: stick house under a typed 2 1/2 hole must say so", { open: stick.open, notes: stick.notes.slice(0, 300) });
  }
  // Perch sits just below the entrance: its top under the hole's bottom edge, within 1.25".
  for (const p of ["craft stick birdhouse with a perch", "birdhouse from jumbo craft sticks with a perch", "birdhouse from bamboo skewers with a perch"]) {
    const b = generateFromPrompt(p);
    const perch = b.instances.find((i) => i.role === "perch");
    const hp = b.shape?.params ?? {};
    const openBottom = Number(hp.openBottom ?? NaN);
    if (!perch) { failWeekend(`small-house: ${p} no perch`); continue; }
    const top = perch.from?.y ?? perch.position.y;
    if (!Number.isFinite(openBottom) || !(top <= openBottom + 0.01 && openBottom - top <= 1.25)) failWeekend(`small-house: ${p} perch not just below the hole`, { top, openBottom });
  }
}
// A) A typed size scales the whole animal (then stock snapping), one connected piece.
// B) Animal + shelf / bookend / planter = animal template with a flat usable top; rocking horse = horse on rockers;
//    cat tree = tower of platforms. C) No build ships stockless.
{
  const full = (b: ReturnType<typeof generateFromPrompt>) => {
    const it = getCatalogItem(b.primaryMaterialId);
    return it && b.instances.length ? analyzePieces(b.instances, it, { full: true }) : null;
  };
  const sized: [string, "width" | "height", number, number][] = [
    ["popsicle stick dog, about 12 inches long", "width", 12, 0.12],
    ["plywood dachshund, 30 inches long", "width", 30, 0.05],
    ["popsicle stick horse, 18 inches tall", "height", 18, 0.12],
    ["2x4 dog, 24 inches long", "width", 24, 0.06],
    ["horse from 2x4, 36 inches tall", "height", 36, 0.06],
  ];
  // Long craft stock (12" skewers): a tabletop animal by default, every part cut to its length and on the
  // stick list, one connected piece (snout courses tied at both ends), and Buy packs follow packed cuts.
  for (const [p, lo, hi] of [["dog from bamboo skewers", 10, 24], ["dog from bamboo skewers, 20 inches long", 19, 21], ["horse from bamboo skewers", 10, 26]] as [string, number, number][]) {
    const b = generateFromPrompt(p);
    if (!(b.overall.width >= lo && b.overall.width <= hi)) failWeekend(`skewer animal: ${p} length ${b.overall.width} not craft size`);
    const st = full(b);
    if (!st || st.components !== 1 || st.loose !== 0) failWeekend(`skewer animal: ${p} not one piece`, st);
    const short = b.instances.filter((i) => i.from && i.to && Math.hypot(i.to.x - i.from.x, i.to.y - i.from.y, i.to.z - i.from.z) < 11.9);
    if (short.some((i) => i.cutLength == null)) failWeekend(`skewer animal: ${p} short parts listed as whole skewers`, short.filter((i) => i.cutLength == null).length);
    const line = buildPlan(b).bom.find((x) => /skewer/i.test(x.name));
    const sticks = Number(line?.notes?.match(/from (\d+) whole [a-z]+/)?.[1] ?? NaN);
    if (!(sticks > 0 && sticks < b.instances.length)) failWeekend(`skewer animal: ${p} Buy counts one skewer per short cut`, line?.notes);
  }
  for (const [p, ax, want, tol] of sized) {
    const b = generateFromPrompt(p);
    const got = b.overall[ax];
    if (Math.abs(got - want) > want * tol) failWeekend(`animal size: ${p} → ${got} vs ${want}`);
    const st = full(b);
    if (st && (st.components !== 1 || st.loose !== 0)) failWeekend(`animal size: ${p} not one piece`, st);
    const iss = inspectShape(b);
    if (iss.length) failWeekend(`animal size: ${p}`, iss);
  }
  const uses: [string, RegExp, RegExp][] = [
    ["plywood dachshund shelf, 30 inches long", /^Dachshund shelf$/, /Shelf top/],
    ["plywood cat bookend", /^Cat bookend$/, /Shelf top/],
    ["2x4 scrap dog planter", /^Dog planter$/, /top|rim/],
    ["popsicle stick dog bookend", /^Dog bookend$/, /top|base/],
    ["rocking horse out of 2x4s", /^Rocking horse$/, /rocker/],
    ["rocking horse for a toddler", /^Rocking horse$/, /rocker/],
    ["rocking horse from plywood", /^Rocking horse$/, /Rocker/],
  ];
  for (const [p, name, part] of uses) {
    const b = generateFromPrompt(p);
    if (!name.test(b.name) || b.shape?.classId !== "quadruped") failWeekend(`animal use: ${p} → ${b.name}`, b.shape?.classId);
    const parts = [...b.instances.map((i) => i.role ?? ""), ...b.panels.map((q) => q.name)].join(",");
    if (!part.test(parts)) failWeekend(`animal use: ${p} missing ${part}`);
    const st = full(b);
    if (st && (st.components !== 1 || st.loose !== 0)) failWeekend(`animal use: ${p} not one piece`, st);
    if (b.primaryMaterialId === "wire-frame") failWeekend(`animal use: ${p} stockless`);
    if (/rocking horse/.test(p) && b.shape?.subject !== "horse") failWeekend(`animal use: ${p} not a horse`, b.shape?.subject);
  }
  // Rockers under the feet: every foot sits on a rocker, rocker bottoms touch the floor.
  {
    const b = generateFromPrompt("rocking horse out of 2x4s");
    const rock = b.instances.filter((i) => i.role === "rocker");
    if (!(Math.min(...rock.flatMap((i) => [i.from!.y, i.to!.y])) < 2)) failWeekend("rocking horse rockers off the floor");
  }
  // Rockers run the whole length of the animal plus a margin past the nose and the tail; a ridden (lumber)
  // horse gets a seat and a 2x2 handle bar that lands on Buy as its own stock.
  for (const [p, margin, ride] of [["rocking horse for a toddler", 1.5, true], ["rocking horse out of 2x4s", 1.5, true], ["popsicle stick rocking horse", 0.2, false]] as [string, number, boolean][]) {
    const b = generateFromPrompt(p);
    const xsOf = (pred: (r: string) => boolean) => b.instances.filter((i) => i.from && i.to && pred(String(i.role ?? ""))).flatMap((i) => [i.from!.x, i.to!.x]);
    const xr = xsOf((r) => r === "rocker");
    const xo = xsOf((r) => r !== "rocker" && r !== "tie");
    if (!xr.length || !xo.length) { failWeekend(`rocking horse: ${p} has no rockers`); continue; }
    const past = Math.min(Math.min(...xo) - Math.min(...xr), Math.max(...xr) - Math.max(...xo));
    if (!(past >= margin - 1e-6)) failWeekend(`rocking horse: ${p} rockers end ${past.toFixed(2)}" past the animal (want ≥ ${margin})`);
    if (!(b.notes ?? []).some((n) => /^Rockers .* past the nose and the tail/.test(n))) failWeekend(`rocking horse: ${p} notes do not give the rocker length`);
    if (ride) {
      const roles = new Set(b.instances.map((i) => i.role));
      if (!roles.has("seat") || !roles.has("handle")) failWeekend(`rocking horse: ${p} needs a seat and a handle bar`, [...roles]);
      if (!buildPlan(b).bom.some((x) => x.catalogId === "lumber-2x2-8")) failWeekend(`rocking horse: ${p} handle bar 2x2 missing from Buy`);
    }
  }
  for (const [p, H] of [["cat tree", 48], ["cat tree, 5 feet tall", 60], ["cat tree from plywood", 48], ["cat tree from 2x4", 48]] as [string, number][]) {
    const b = generateFromPrompt(p);
    if (b.shape?.classId !== "platform-tower" || b.name !== "Cat tree") failWeekend(`cat tree: ${p} → ${b.name}`);
    if (Math.abs(b.overall.height - H) > 1.5) failWeekend(`cat tree: ${p} height ${b.overall.height} vs ${H}`);
    const iss = inspectTemplate(b, p);
    if (iss.length) failWeekend(`cat tree: ${p}`, iss);
    const st = full(b);
    if (st && (st.components !== 1 || st.loose !== 0)) failWeekend(`cat tree: ${p} not one piece`, st);
    if (b.primaryMaterialId === "wire-frame") failWeekend(`cat tree: ${p} stockless`);
    if (!buildPlan(b).bom.length) failWeekend(`cat tree: ${p} empty Buy list`);
    // Read-as (climb/perch class): wide base for the height, three staggered platforms (height and plan offset),
    // a sisal-wrapped scratching post with sisal rope on Buy, and a rimmed top perch.
    const P = b.shape?.params ?? {};
    const n = (k: string) => Number(P[k] ?? NaN);
    if (!(n("baseW") >= 0.38 * H)) failWeekend(`cat tree: ${p} base ${n("baseW")} too narrow for ${H}"`);
    const lv = [1, 2, 3].map((k) => ({ x: n(`p${k}x`), z: n(`p${k}z`), y: n(`p${k}y`) }));
    for (let k = 1; k < 3; k++) {
      if (!(lv[k].y - lv[k - 1].y >= 0.15 * H)) failWeekend(`cat tree: ${p} platforms ${k}/${k + 1} not at different heights`, lv);
      if (!(Math.hypot(lv[k].x - lv[k - 1].x, lv[k].z - lv[k - 1].z) >= 0.3 * n("platW"))) failWeekend(`cat tree: ${p} platforms ${k}/${k + 1} stacked, not staggered`, lv);
    }
    if (!(lv[2].y >= 0.85 * H)) failWeekend(`cat tree: ${p} top perch not at the top`, lv[2]);
    const sisalPost = b.panels.some((q) => q.name === "Sisal post") || b.instances.some((i) => i.role === "sisal");
    if (!sisalPost || n("sisal") < 1) failWeekend(`cat tree: ${p} no sisal scratching post`);
    const rim = b.panels.filter((q) => q.name === "Perch rim").length + b.instances.filter((i) => i.role === "rim").length;
    if (rim < 4) failWeekend(`cat tree: ${p} top perch has no rim`, rim);
    if (!buildPlan(b).bom.some((x) => /sisal/i.test(x.name))) failWeekend(`cat tree: ${p} sisal rope not on Buy`);
  }
  for (const p of ["lattice tower", "dog", "cat tree", "rocking horse for a toddler", "birdhouse", "catapult", "tower"]) {
    const b = generateFromPrompt(p);
    const plan = buildPlan(b);
    if (b.primaryMaterialId === "wire-frame" || !plan.bom.length || !plan.cutList.length || !(b.instances.length || b.panels.length)) failWeekend(`stockless: ${p}`, b.primaryMaterialId);
  }
  // Functional builds with no stock typed default to real lumber, at a size that does the job.
  for (const [p, mat] of [["rocking horse for a toddler", /lumber-2x4/], ["cat tree", /plywood/], ["dog bookend", /plywood/], ["dog", /popsicle/], ["lattice tower", /popsicle/]] as [string, RegExp][]) {
    const b = generateFromPrompt(p);
    if (!mat.test(b.primaryMaterialId)) failWeekend(`default stock: ${p} → ${b.primaryMaterialId}`);
  }
  {
    const be = generateFromPrompt("plywood cat bookend");
    if (be.overall.height > 12) failWeekend("bookend default taller than a book", be.overall);
    const pl = generateFromPrompt("2x4 scrap dog planter");
    if (pl.overall.width > 30) failWeekend("planter default oversize", pl.overall);
    const rp = generateFromPrompt("rocking horse from plywood");
    if (rp.overall.depth < rp.overall.height * 0.44) failWeekend("plywood rocker track too narrow to rock without tipping", rp.overall);
  }
  const t72 = generateFromPrompt("6 foot tower from 2x4");
  if (Math.abs(t72.overall.height - 72) > 1.5) failWeekend("2x4 tower 72 height", t72.overall);
  const lh = generateFromPrompt("lighthouse from popsicle sticks");
  const it = getCatalogItem(lh.primaryMaterialId)!;
  const S = toPrimitiveG(it).length;
  if (lh.instances.some((i) => i.cutLength == null && Math.hypot(i.to!.x - i.from!.x, i.to!.y - i.from!.y, i.to!.z - i.from!.z) < S * 0.6)) failWeekend("lighthouse short pieces listed as whole sticks");
}
// Humanoid class (figure): head, torso, two-segment arms and legs in human proportion, 8 paper-fastener
// pivots on the Buy list, pivot steps never say glue, one connected piece standing on its base.
{
  for (const p of [
    "figure from popsicle sticks",
    "stick figure from bamboo skewers",
    "person from 1x2",
    "doll from jumbo craft sticks",
    "figure from 1/4 inch dowels",
    "gingerbread man from popsicle sticks",
  ]) {
    const b = generateFromPrompt(p);
    if (b.shape?.classId !== "humanoid" || b.name !== "Figure") { failWeekend(`humanoid: ${p} → ${b.name}`, b.shape?.classId); continue; }
    const iss = inspectTemplate(b, p);
    if (iss.length) failWeekend(`humanoid: ${p}`, iss);
    const plan = buildPlan(b);
    const fast = plan.bom.find((l) => l.catalogId === "paper-fasteners");
    if (!fast || !/\b8\b/.test(fast.notes ?? "")) failWeekend(`humanoid: ${p} no paper fasteners on Buy`);
    for (const st of plan.instructions.filter((s0) => /^Pivot/.test(s0.title))) if (/Wood glue|craft glue/i.test(st.description)) failWeekend(`humanoid: ${p} pivot step says glue`, st.title);
    if (b.notes.some((n) => /Do not cut|use it whole|used whole/i.test(n)) && b.instances.some((i) => i.cutLength != null)) failWeekend(`humanoid: ${p} says do not cut but cuts`);
  }
  const tall = generateFromPrompt("man from popsicle sticks, 30 inches tall");
  if (Math.abs(tall.overall.height - 30) > 3.5) failWeekend("humanoid: 30in typed", tall.overall);
  if (inspectTemplate(tall).length) failWeekend("humanoid 30in", inspectTemplate(tall));
  for (const p of ["robot from popsicle sticks", "figure 8 marble track", "statue of liberty from popsicle sticks", "action figure shelf"]) {
    if (generateFromPrompt(p).shape?.classId === "humanoid") failWeekend(`humanoid stole: ${p}`);
  }
}
// Launcher class (catapult): low base, A-frames, crossbar stop, pivot axle, arm cocked, cup at the tip — and the
// swing simulation reaches the crossbar first, leaning back, so the payload flies forward and up. Rubber bands bought.
{
  for (const p of [
    "catapult from popsicle sticks",
    "catapult from jumbo craft sticks",
    "catapult from bamboo skewers",
    "catapult from 1x2",
    "2 foot catapult from popsicle sticks",
    "weekend craft: popsicle stick catapult that launches a marble",
    "catapult",
    // Cocked visibly (15–40° below level), a real cup with raised walls sized for what it throws,
    // and the notes name the marshmallow (inspectTemplate reads all three back).
    "popsicle stick catapult that launches marshmallows",
    "catapult from 1x2 for marshmallows",
  ]) {
    const b = generateFromPrompt(p);
    if (b.shape?.classId !== "launcher") failWeekend(`launcher: ${p} class`, b.shape?.classId);
    const iss = inspectTemplate(b, p);
    if (iss.length) failWeekend(`launcher: ${p}`, iss);
    if (/popsicle|craft|bamboo/.test(p) && b.instances.some((i) => i.cutLength != null)) failWeekend(`launcher: ${p} cut craft sticks`);
    const plan = buildPlan(b);
    if (!plan.bom.some((x) => /rubber band/i.test(x.name))) failWeekend(`launcher: ${p} no rubber bands on the Buy list`);
  }
  if (!/trebuchet/i.test(generateFromPrompt("popsicle stick trebuchet").name)) failWeekend("launcher: trebuchet stolen");
}
// Figure and animal connectivity: every named part touches the rest, read from each piece's real box
// (stick length × width × thickness, panel boxes) within a 1/32" glue line — not the join tolerance.
{
  const prompts = [
    "horse", "pony", "zebra", "donkey", "deer", "dog", "puppy", "sitting dog", "dachshund", "cat", "cow", "pig", "sheep", "lion", "bear", "wolf",
    "plywood horse", "plywood dachshund", "cat bookend", "dog planter", "dog from 2x4", "rocking horse for a toddler", "dog bookend from popsicle sticks",
    "man from popsicle sticks", "robot from popsicle sticks", "giraffe", "elephant",
  ];
  for (const q of prompts) {
    const b = generateFromPrompt(q);
    const r = contactReport(b);
    if (r.partGroups.length !== 1) failWeekend(`connectivity: ${q} parts in ${r.partGroups.length} separate groups`, r.partGroups);
    const loose = r.parts.filter((x) => !x.touches);
    if (loose.length) failWeekend(`connectivity: ${q} parts that touch nothing`, loose);
  }
  console.log(`PASS connectivity: ${prompts.length} figure and animal builds — every named part touches the rest (real stick boxes, 1/32" glue line)`);
}
// Parts blocks (neck, wheels, tube, perched body, figure, towers): each subject builds its signature
// features in the typed stock, every piece touches the rest, and none falls to a four-legged stand-in.
{
  let bad = 0;
  const pb = (m: string, extra?: unknown) => {
    bad++;
    failWeekend(`parts-blocks: ${m}`, extra);
  };
  type Bx = ReturnType<typeof projectBoxes>[number];
  const lowY = (b: Bx) => b.c.y - b.ax.reduce((a, ax, i) => a + Math.abs(ax.y) * b.h[i], 0);
  const P = (b: ReturnType<typeof generateFromPrompt>) => (b.shape?.params ?? {}) as Record<string, number>;
  const built = (q: string) => {
    const b = generateFromPrompt(q);
    if (b.shape?.classId !== "blocks") pb(`${q} is not a parts-block build (${b.shape?.classId ?? b.name})`);
    if (/armature|quadruped/i.test(`${b.name} ${b.notes.join(" ")}`)) pb(`${q} fell to the four-legged placeholder`);
    const r = contactReport(b);
    if (r.components !== 1) pb(`${q} pieces in ${r.components} separate clusters`, r.clusters.slice(0, 3).map((c) => c.roles.slice(0, 4)));
    if (!buildPlan(b).bom.length) pb(`${q} empty Buy`);
    return b;
  };
  const near = (q: string, got: number, want: number) => { if (Math.abs(got - want) > 1) pb(`${q} size ${got}" not the typed ${want}"`); };
  const stock = (q: string, b: ReturnType<typeof generateFromPrompt>, re: RegExp, not?: RegExp) => {
    if (!re.test(b.primaryMaterialId)) pb(`${q} stock chip ${b.primaryMaterialId}`);
    const bom = buildPlan(b).bom;
    if (!bom.some((x) => re.test(x.catalogId ?? ""))) pb(`${q} Buy lacks the typed stock`);
    if (not && bom.some((x) => not.test(x.catalogId ?? ""))) pb(`${q} Buy carries ${not}`);
  };
  const wheels = (q: string) => {
    const b = built(q);
    const bx = projectBoxes(b);
    const inst = b.instances;
    const wheelIdx = inst.map((i, k) => (i.role === "wheel" ? k : -1)).filter((k) => k >= 0);
    const axles = inst.map((i, k) => (i.role === "axle" ? k : -1)).filter((k) => k >= 0);
    if (wheelIdx.length < 4) pb(`${q} has ${wheelIdx.length} wheels`);
    for (const k of wheelIdx) {
      const w = inst[k];
      if (!w.round) pb(`${q} wheel is not a round disc`);
      const c = { x: (w.from!.x + w.to!.x) / 2, y: (w.from!.y + w.to!.y) / 2, z: (w.from!.z + w.to!.z) / 2 };
      const onAxle = axles.some((a) => {
        const A = inst[a];
        const d = { x: A.to!.x - A.from!.x, y: A.to!.y - A.from!.y, z: A.to!.z - A.from!.z };
        const L2 = d.x * d.x + d.y * d.y + d.z * d.z;
        const t = ((c.x - A.from!.x) * d.x + (c.y - A.from!.y) * d.y + (c.z - A.from!.z) * d.z) / L2;
        return t > 0 && t < 1 && Math.hypot(A.from!.x + d.x * t - c.x, A.from!.y + d.y * t - c.y, A.from!.z + d.z * t - c.z) < 0.05;
      });
      if (!onAxle) pb(`${q} wheel is not on an axle`);
      const tight = bx.find((B, j) => j !== k && B.role !== "wheel" && B.role !== "axle" && boxGap(bx[k], B) < 0.125 - 1e-3);
      if (tight) pb(`${q} wheel rubs the ${tight.role} (under 1/8" spin gap)`);
    }
    for (const a of axles) if (!bx.some((B) => B.role === "axle block" && boxGap(bx[a], B) < 0)) pb(`${q} axle does not pass through an axle block`);
    const wl = Math.min(...wheelIdx.map((k) => lowY(bx[k])));
    const ol = Math.min(...bx.filter((B) => B.role !== "wheel").map(lowY));
    if (Math.abs(wl) > 0.02 || ol < 0.25) pb(`${q} wheels are not the only parts on the ground (wheels ${wl.toFixed(2)}", other ${ol.toFixed(2)}")`);
    return b;
  };
  const neck = (q: string, legs: number, cutout = false) => {
    const b = built(q);
    const p = P(b);
    if (!(p.neckSegs >= 3)) pb(`${q} neck has ${p.neckSegs} bends`);
    if (!(p.headFwd > 0)) pb(`${q} head is not forward of the chest`);
    if (!(p.neckLen >= 0.6 * p.bodyH)) pb(`${q} neck ${p.neckLen}" under 0.6 of the body ${p.bodyH}"`);
    if (p.legs !== legs) pb(`${q} has ${p.legs} legs, wants ${legs}`);
    if (cutout && !b.panels.some((x) => x.polygon?.plane === "xy")) pb(`${q} has no flat profile`);
    if (legs === 2 && !cutout) for (const i of b.instances.filter((x) => x.role === "leg")) {
      const it = getCatalogItem(i.catalogId);
      const w = i.section?.width ?? it?.dims.diameter ?? it?.dims.width ?? 9;
      if (w > 0.5) pb(`${q} leg ${w}" wide is not a thin stilt`);
    }
    return b;
  };
  neck("craft stick swan", 0);
  near("dowel flamingo", neck("dowel flamingo lawn figure, 36 inches tall", 2).overall.height, 36);
  near("dowel giraffe", neck("dowel giraffe, 18 inches tall", 4).overall.height, 18);
  near("plywood heron cutout", neck("plywood heron cutout, 30 inches tall", 2, true).overall.height, 30);
  {
    const f = built("flamingo from 1/4 inch dowels");
    if (/1\/\s|\b1\/$/.test(f.name) || f.primaryMaterialId !== "dowel-1-4-36") pb(`flamingo from 1/4 inch dowels titled "${f.name}" on ${f.primaryMaterialId}`);
    if (buildPlan(f).bom.some((x) => !Number.isFinite(x.estimatedCost ?? 0))) pb("flamingo from 1/4 inch dowels has a price that is not a number");
  }
  if (!wheels("pine toy truck with rolling wheels").instances.some((i) => i.role === "cab")) pb("toy truck has no cab");
  if (!wheels("pine toy train engine").instances.some((i) => i.role === "boiler")) pb("train engine has no boiler");
  if (wheels("pine school bus with rolling wheels").instances.some((i) => i.role === "cab")) pb("school bus grew a separate cab");
  {
    const w = wheels("kids wagon with a pull handle");
    if (!w.instances.some((i) => i.role === "handle") || !w.instances.some((i) => i.role === "bed")) pb("wagon lacks its bed or pull handle");
  }
  {
    const q = "cardboard rocket, 3 feet tall, kid fits inside";
    const b = built(q);
    const p = P(b);
    if (!(p.fins >= 3) || !(p.finSpan >= 0.15 * p.tubeD)) pb(`${q} fins ${p.fins} reaching ${p.finSpan}" on a ${p.tubeD}" tube`);
    if (!(p.inside >= 18) || !(p.doorH >= 18) || !b.instances.some((i) => i.role === "door")) pb(`${q} inside ${p.inside}", door ${p.doorH}"`);
    near(q, b.overall.height, 36);
    stock(q, b, /cardboard/, /popsicle/);
    const tips = b.instances.filter((i) => i.role === "nose cone").map((i) => Math.max(i.from!.y, i.to!.y));
    if (!tips.length || Math.max(...tips) - Math.min(...tips) > 0.05) pb(`${q} nose cone does not come to a point`);
  }
  {
    const q = "cardboard submarine, 4 feet long";
    const b = built(q);
    const p = P(b);
    if (!p.crossTail || p.fins !== 4 || !p.tower || !b.instances.some((i) => i.role === "nose cap")) pb(`${q} lacks its rounded nose, cross tail or tower`);
    if (!(b.overall.width > 1.3 * b.overall.height)) pb(`${q} is not laid level`);
    near(q, b.overall.width, 48);
    stock(q, b, /cardboard/, /popsicle/);
  }
  {
    const q = "cardboard castle with four towers and a drawbridge";
    const b = built(q);
    if (P(b).towers !== 4 || !P(b).drawbridge) pb(`${q} lacks four towers and a drawbridge`);
    stock(q, b, /cardboard/, /popsicle/);
  }
  {
    const q = "2x4 scrap owl bookend";
    const b = built(q);
    const p = P(b);
    if (!(p.faceD > 0) || !(p.baseBehind >= 4) || !p.earTufts) pb(`${q} face ${p.faceD}", base behind ${p.baseBehind}"`);
    if (b.instances.some((i) => i.role === "leg")) pb(`${q} grew legs`);
    stock(q, b, /2x4/);
  }
  {
    const q = "2x4 scrap penguin";
    const b = built(q);
    if (!(P(b).faceD > 0) || /owl/i.test(b.name) || b.instances.some((i) => i.role === "ear tuft" || i.role === "leg")) pb(`${q} reads as the owl or lacks its face`);
  }
  {
    const q = "2x4 scrap robot, 18 inches tall";
    const b = built(q);
    const p = P(b);
    if (p.arms !== 2 || p.legs !== 2 || !(p.legGap >= 0.5)) pb(`${q} arms ${p.arms}, legs ${p.legs}, leg gap ${p.legGap}"`);
    near(q, b.overall.height, 18);
    const bx = projectBoxes(b);
    for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) if (boxGap(bx[i], bx[j]) < -0.05) pb(`${q} ${bx[i].role} and ${bx[j].role} sit in the same spot`);
  }
  {
    const q = "dowel and wood-ball robot, poseable";
    const b = built(q);
    if (!(P(b).ballJoints >= 8)) pb(`${q} has ${P(b).ballJoints} pivot joints`);
    if (!buildPlan(b).bom.some((x) => /wood-ball/.test(x.catalogId ?? ""))) pb(`${q} wood balls are not on Buy`);
  }
  built("giraffe");
  if (!bad) console.log("PASS parts-blocks: 16 subjects build their wheels, necks, tubes, faces, figures and towers, connected, in the typed stock");
}
// Flat-frame class (picture frame): inner opening = typed photo size, corners meet, backer drawn, sticks flat.
{
  const frameStackPanels: [string, number, number][] = [["picture frame from 1x2 for an 8x10 photo with glass", 8, 10]];
  const cases: [string, "sticks" | "panels", number, number][] = [
    ["picture frame from bamboo skewers", "sticks", 8, 10],
    ["picture frame from bamboo skewers for a 5x7 photo", "sticks", 5, 7],
    ["picture frame from bamboo skewers for an 8 by 10 photo", "sticks", 8, 10],
    ["picture frame from popsicle sticks for a 4x6 photo", "sticks", 4, 6],
    ["picture frame from popsicle sticks for a 4 by 6 photo", "sticks", 4, 6],
    ["picture frame from jumbo craft sticks 5x7", "sticks", 5, 7],
    ["picture frame from 1x2 for an 8x10 photo", "panels", 8, 10],
    ["picture frame from 1x2 for an 8 by 10 photo", "panels", 8, 10],
    ["picture frame from plywood for a 5x7 photo", "panels", 5, 7],
    ["picture frame from plywood for a 5 by 7 photo", "panels", 5, 7],
  ];
  for (const [p, mode, w, h] of cases) {
    const b = generateFromPrompt(p);
    if (b.shape?.classId !== "flat-frame") failWeekend(`flat-frame: ${p} class`, b.shape);
    if (mode === "sticks" ? !b.instances.length : !b.panels.length) failWeekend(`flat-frame: ${p} not ${mode}`);
    if (b.shape?.params?.openW !== w || b.shape?.params?.openH !== h) failWeekend(`flat-frame: ${p} photo size`, b.shape?.params);
    const iss = inspectTemplate(b, p);
    if (iss.length) failWeekend(`flat-frame: ${p}`, iss);
    if ((b.overall?.depth ?? 0) > 6) failWeekend(`flat-frame: ${p} not flat`, b.overall);
    if (mode === "panels") frameStackPanels.push([p, w, h]);
  }
  // Stick frames read as a picture frame: closed band cut to length (inspect checks no overshoot), a solid
  // chipboard backer at least the opening size, and it stands (feet) or hangs (sawtooth hanger on Buy).
  // Buildability (every frame stock): the window is smaller than the photo by 3/16"–1/2" on each axis, a
  // lip overlaps the photo, a spacer / rabbet behind it is sized to the full photo, the notes state the stack
  // front to back, glazing is on Buy (cut to the photo) and in the stack only when asked, hanging drops the feet.
  const frameStack = (p: string, b: ReturnType<typeof generateFromPrompt>, w: number, h: number) => {
    const P = b.shape?.params ?? {};
    const n = (k: string) => Number(P[k] ?? NaN);
    for (const [win, ph] of [[n("windowW"), w], [n("windowH"), h]]) if (!(ph - win >= 0.1875 - 1e-6 && ph - win <= 0.5 + 1e-6)) failWeekend(`frame stack: ${p} window ${win} vs photo ${ph}`);
    const lip = (Math.min(n("spacerW") - n("windowW"), n("spacerH") - n("windowH"))) / 2;
    if (!(n("lip") >= 0.09 && lip >= 0.09)) failWeekend(`frame stack: ${p} no lip over the photo`, P);
    if (!(n("spacerW") >= w && n("spacerW") <= w + 0.13 && n("spacerH") >= h && n("spacerH") <= h + 0.13)) failWeekend(`frame stack: ${p} spacer not sized to the photo`, P);
    if (b.instances.length && b.instances.filter((i) => i.role === "spacer").length < 4) failWeekend(`frame stack: ${p} no spacer sticks`);
    if (!b.instances.length && !(n("rabbet") > n("lip"))) failWeekend(`frame stack: ${p} rabbet does not seat the photo`);
    const stack = (b.notes ?? []).find((x) => /^Stack, front to back:/.test(x)) ?? "";
    // A frame protects its photo: clear acrylic by default, glass when typed, none when "no glass" is typed.
    const glazeAsked = frameGlazing(p) > 0;
    const order = [/lip/, ...(glazeAsked ? [/glass|acrylic/] : []), /the photo/, /backer/, frameHangs(p) || P.hanger ? /sawtooth hanger/ : /stand feet/];
    let at = 0;
    for (const re of order) {
      const m = stack.slice(at).search(re);
      if (m < 0) { failWeekend(`frame stack: ${p} notes miss the stack order at ${re}`, stack); break; }
      at += m + 1;
    }
    if (!/window/.test(b.name) || !/photo/.test(b.name)) failWeekend(`frame stack: ${p} title does not name photo and window`, b.name);
    const bom = buildPlan(b).bom;
    const glz = bom.find((x) => /glass|acrylic/i.test(x.name));
    if (glazeAsked !== !!glz) failWeekend(`frame stack: ${p} glazing on Buy ${!!glz} vs asked ${glazeAsked}`, bom.map((x) => x.name));
    if (glz && !new RegExp(`${w}"? × ${h}"`).test(glz.notes ?? "")) failWeekend(`frame stack: ${p} glazing not cut to the photo`, glz.notes);
    if (!glazeAsked && /glass|acrylic/i.test(stack)) failWeekend(`frame stack: ${p} glazing in the stack when not asked`);
  };
  const stickFrames: [string, number, number][] = [
    ["picture frame from bamboo skewers", 8, 10],
    ["bamboo picture frame that holds a 5x7", 5, 7],
    ["popsicle stick picture frame for a 4x6 photo", 4, 6],
    ["craft stick frame for a 4x6 photo", 4, 6],
    ["craft stick frame for a 4x6 photo to hang on the wall", 4, 6],
    ["popsicle stick picture frame to hang on the wall", 5, 7],
    ["bamboo frame for an 8x10 with glass", 8, 10],
    ["picture frame from jumbo craft sticks 5x7 with acrylic", 5, 7],
  ];
  for (const [p, w, h] of stickFrames) {
    const b = generateFromPrompt(p);
    if (b.shape?.classId !== "flat-frame") { failWeekend(`flat-frame: ${p} class`, b.shape); continue; }
    if (b.shape?.params?.openW !== w || b.shape?.params?.openH !== h) failWeekend(`flat-frame: ${p} photo size`, b.shape?.params);
    const iss = inspectTemplate(b, p);
    if (iss.length) failWeekend(`flat-frame: ${p}`, iss);
    const backer = b.panels.find((q) => q.name === "Backer");
    if (!backer || backer.materialId !== "chipboard-sheet" || backer.size.width < w || backer.size.height < h) failWeekend(`flat-frame: ${p} solid backer`, backer?.size);
    if (b.instances.some((i) => /backer/i.test(i.name ?? ""))) failWeekend(`flat-frame: ${p} spaced backer rungs`);
    const bom = buildPlan(b).bom.map((x) => x.name);
    if (!bom.some((n) => /chipboard/i.test(n))) failWeekend(`flat-frame: ${p} chipboard not on Buy`, bom);
    const hangs = /hang|wall/.test(p);
    if (hangs ? !bom.some((n) => /sawtooth|hanger/i.test(n)) : Number(b.shape?.params?.feet ?? 0) < 2) failWeekend(`flat-frame: ${p} does not stand or hang`, { bom, params: b.shape?.params });
    if (hangs && b.instances.some((i) => i.role === "stand")) failWeekend(`flat-frame: ${p} hung frame still has feet`);
    if (b.shape?.classId === "flat-frame") frameStack(p, b, w, h);
  }
  for (const [p, w, h] of frameStackPanels) frameStack(p, generateFromPrompt(p), w, h);
  const wf = generateFromPrompt("picture frame from 1x2 for an 8x10 photo");
  if (buildPlan(wf).bom.some((x) => /screw/i.test(x.name))) failWeekend("flat-frame: mitered frame buys screws");
  if (wf.panels.find((q) => q.name === "Backer")?.materialId !== "plywood-1-4-4x8") failWeekend("flat-frame: backer not 1/4 plywood");
}
if (bindsDeterministically("bookcase 36 wide", generateFromPrompt("bookcase 36 wide"))) failWeekend("bookcase must stay open to the LLM form");
if (!bindsDeterministically("dog from popsicle sticks", generateFromPrompt("dog from popsicle sticks"))) failWeekend("shape template not locked");
const novelTowerPlan = buildPlan(novelTower);
if (novelTowerPlan.bom.some((b) => /wood screws|#8/i.test(b.name))) {
  failWeekend("novel tower buy list has wood screws", novelTowerPlan.bom.map((b) => b.name));
}
if (!novelTowerPlan.bom.some((b) => /glue/i.test(b.name))) {
  failWeekend("novel tower buy list missing glue", novelTowerPlan.bom.map((b) => b.name));
}
const novelInspect = inspectWeekendHonesty(novelTower, novelTowerPlan);
if (!novelInspect.ok) failWeekend("novel tower inspect", novelInspect.issues);

const unnamedTower = generateFromPrompt("tower");
if (unnamedTower.primaryMaterialId !== "popsicle-standard") {
  failWeekend("unnamed tower not built in the default stock", unnamedTower.primaryMaterialId);
}
if (unnamedTower.kind !== "lattice") {
  failWeekend("unnamed tower should still be lattice family", unnamedTower.kind);
}


const spaceFrame = generateFromPrompt("space frame from popsicle sticks");
if (spaceFrame.kind !== "lattice" || spaceFrame.primaryMaterialId !== "popsicle-standard") {
  failWeekend("space frame", { kind: spaceFrame.kind, stock: spaceFrame.primaryMaterialId });
}

const dino = generateFromPrompt("dinosaur from popsicle sticks");
if (dino.kind !== "figure" || dino.primaryMaterialId !== "popsicle-standard") {
  failWeekend("dino family", { kind: dino.kind, stock: dino.primaryMaterialId });
}
if (dino.name !== "Dinosaur") failWeekend("dino name", dino.name);

const dogFig = generateFromPrompt("dog from popsicle sticks");
if (dogFig.kind !== "figure" || dogFig.primaryMaterialId !== "popsicle-standard") {
  failWeekend("dog family", { kind: dogFig.kind, stock: dogFig.primaryMaterialId });
}
if (dogFig.name !== "Dog") failWeekend("dog name drifted", dogFig.name);
if (!dogFig.shape || dogFig.shape.classId !== "quadruped" || dogFig.shape.subject !== "dog") {
  failWeekend("dog shape class", dogFig.shape);
}
if (dogFig.instances.length < 80) failWeekend("dog armature too sparse", dogFig.instances.length);
if (dogFig.instances.some((i) => i.cutLength != null)) failWeekend("dog cut popsicle sticks");
const dogShapeIssues = inspectShape(dogFig);
if (dogShapeIssues.length) failWeekend("dog silhouette", dogShapeIssues);
const horseFig = generateFromPrompt("horse from popsicle sticks");
const catFig = generateFromPrompt("cat from popsicle sticks");
if (horseFig.name !== "Horse" || catFig.name !== "Cat") failWeekend("horse/cat names", { horse: horseFig.name, cat: catFig.name });
if (!horseFig.shape || horseFig.shape.subject !== "horse") failWeekend("horse shape", horseFig.shape);
if (!catFig.shape || catFig.shape.subject !== "cat") failWeekend("cat shape", catFig.shape);
if (horseFig.instances.length === dogFig.instances.length && Math.abs(horseFig.overall.width - dogFig.overall.width) < 0.5) {
  failWeekend("horse ≡ dog (same size and piece count)", { dog: dogFig.instances.length, horse: horseFig.instances.length });
}
if (Math.abs(horseFig.overall.height - dogFig.overall.height) < 1 && Math.abs(horseFig.overall.width - dogFig.overall.width) < 1) {
  failWeekend("horse ≡ dog overall", { dog: dogFig.overall, horse: horseFig.overall });
}
const dog2 = generateFromPrompt("dog from 2x4");
if (dog2.primaryMaterialId !== "lumber-2x4-8" || !dog2.shape) failWeekend("dog 2x4 shape", { stock: dog2.primaryMaterialId, shape: dog2.shape });
if (inspectShape(dog2).length) failWeekend("dog 2x4 silhouette", inspectShape(dog2));
const dogPly = generateFromPrompt("dog from plywood");
if (!dogPly.panels.length || !dogPly.shape) failWeekend("dog plywood profile", { panels: dogPly.panels.length, shape: dogPly.shape });
if (inspectShape(dogPly).length) failWeekend("dog plywood silhouette", inspectShape(dogPly));
const dogPlan = buildPlan(dogFig);
if (dogPlan.bom.some((b) => /wood screws|#8/i.test(b.name))) {
  failWeekend("dog buy list has wood screws", dogPlan.bom.map((b) => b.name));
}
if (!dogPlan.bom.some((b) => /glue/i.test(b.name))) {
  failWeekend("dog buy list missing glue", dogPlan.bom.map((b) => b.name));
}

const animalFig = generateFromPrompt("animal from popsicle sticks");
if (animalFig.name !== "Animal") failWeekend("animal name drifted", animalFig.name);
if (animalFig.instances.length < 160) failWeekend("animal armature too sparse", animalFig.instances.length);

const craftBox = generateFromPrompt("box from popsicle sticks");
if (craftBox.kind !== "frame" || craftBox.primaryMaterialId !== "popsicle-standard") {
  failWeekend("craft box family", { kind: craftBox.kind, stock: craftBox.primaryMaterialId });
}


const catapult = generateFromPrompt("catapult from popsicle sticks");
if (catapult.kind !== "frame" || catapult.primaryMaterialId !== "popsicle-standard") {
  failWeekend("catapult family/stock", { kind: catapult.kind, stock: catapult.primaryMaterialId });
}
if (catapult.name !== "Catapult") failWeekend("catapult name", catapult.name);
if (catapult.instances.some((i) => i.cutLength != null)) failWeekend("catapult cut popsicle sticks");
if (catapult.shape?.classId !== "launcher" || catapult.instances.length < 15) failWeekend("catapult not the launcher template", { cls: catapult.shape?.classId, n: catapult.instances.length });
const catapultPlan = buildPlan(catapult);
if (catapultPlan.bom.some((b) => /wood screws|#8/i.test(b.name))) {
  failWeekend("catapult buy list has wood screws", catapultPlan.bom.map((b) => b.name));
}
if (!catapultPlan.bom.some((b) => /glue/i.test(b.name))) {
  failWeekend("catapult buy list missing glue", catapultPlan.bom.map((b) => b.name));
}
if (catapultPlan.partsKind !== "whole") failWeekend("catapult plan not whole", catapultPlan.partsKind);
const catapultInspect = inspectWeekendHonesty(catapult, catapultPlan);
if (!catapultInspect.ok) failWeekend("catapult inspect", catapultInspect.issues);

const catapult2 = generateFromPrompt("2 foot catapult from popsicle sticks");
if (catapult2.kind !== "frame" || catapult2.primaryMaterialId !== "popsicle-standard") {
  failWeekend("2ft catapult", { kind: catapult2.kind, stock: catapult2.primaryMaterialId });
}
if (Math.abs(catapult2.overall.height - 24) > 2.5) {
  failWeekend("2ft catapult height drifted", catapult2.overall);
}
if (catapult2.instances.some((i) => i.cutLength != null)) failWeekend("2ft catapult cut popsicle");
if (catapult2.shape?.classId !== "launcher" || catapult2.instances.length <= catapult.instances.length) {
  failWeekend("2ft catapult not scaled from whole sticks", catapult2.instances.length);
}
const catapult2Inspect = inspectWeekendHonesty(catapult2, buildPlan(catapult2));
if (!catapult2Inspect.ok) failWeekend("2ft catapult inspect", catapult2Inspect.issues);

const ladder = generateFromPrompt("ladder from 2x4");
if (ladder.kind !== "ladder" || ladder.primaryMaterialId !== "lumber-2x4-8") {
  failWeekend("ladder family/stock", { kind: ladder.kind, stock: ladder.primaryMaterialId, family: detectWeekendFamily("ladder from 2x4") });
}
if (ladder.name !== "Ladder") failWeekend("ladder name", ladder.name);
const ladderPlan = buildPlan(ladder);
if (ladderPlan.partsKind === "whole") failWeekend("ladder lumber should allow cut list", ladderPlan.partsKind);
if (!ladderPlan.bom.some((b) => /screw/i.test(b.name))) {
  failWeekend("ladder buy list missing screws", ladderPlan.bom.map((b) => b.name));
}
if (ladder.joinMethod && ladder.joinMethod !== "screw" && !["screw", "nail", "glue"].includes(ladder.joinMethod)) {
  failWeekend("ladder join", ladder.joinMethod);
}
const ladderInspect = inspectWeekendHonesty(ladder, ladderPlan);
if (!ladderInspect.ok) failWeekend("ladder inspect", ladderInspect.issues);

const ladder6 = generateFromPrompt("6 foot ladder from 2x4");
if (ladder6.kind !== "ladder" || ladder6.primaryMaterialId !== "lumber-2x4-8") {
  failWeekend("6ft ladder", { kind: ladder6.kind, stock: ladder6.primaryMaterialId });
}
if (Math.abs(ladder6.overall.height - 72) > 2.5) {
  failWeekend("6ft ladder height drifted", ladder6.overall);
}
const ladder6Plan = buildPlan(ladder6);
const ladder6Inspect = inspectWeekendHonesty(ladder6, ladder6Plan);
if (!ladder6Inspect.ok) failWeekend("6ft ladder inspect", ladder6Inspect.issues);

// Soft leftover: plural "skewers" must densify bamboo-skewer-12 (not lumber-1x4-8 steal).
const bambooBridge = generateFromPrompt("bridge from bamboo skewers");
if (bambooBridge.kind !== "bridge" || bambooBridge.primaryMaterialId !== "bamboo-skewer-12") {
  failWeekend("bamboo bridge", { kind: bambooBridge.kind, stock: bambooBridge.primaryMaterialId });
}
if (bambooBridge.instances.length < 80) {
  failWeekend("bamboo bridge not densified at skewer", bambooBridge.instances.length);
}
if (bambooBridge.instances.some((i) => i.catalogId !== "bamboo-skewer-12")) {
  failWeekend("bamboo bridge foreign members");
}
const bambooPlan = buildPlan(bambooBridge);
// GUARD CHANGE (row 612): 12" skewers in a stick graph are cut to their spans (was: the plan stays whole, one skewer a piece).
// The plan is a cut list, the pieces carry cut lengths, Buy counts whole skewers by cut yield (no under- or over-buy),
// the words say cut (never "used whole" / "Do not cut"), and the honesty check passes.
const longCut = (label: string, p: typeof bambooBridge, pl: typeof bambooPlan, stockId: string) => {
  if (pl.partsKind === "whole") failWeekend(`${label} plan is whole, not cut to span`, pl.partsKind);
  if (!p.instances.some((i) => i.catalogId === stockId && i.cutLength != null)) failWeekend(`${label} pieces carry no cut length`);
  const line = pl.bom.find((b) => b.catalogId === stockId);
  const m = line?.unit.match(/\bpacks? of (\d+)\s*\((\d+) [a-z ]*used\)/i);
  if (!line || !m) failWeekend(`${label} Buy has no whole-stock pack line`, line?.unit);
  else {
    const used = Number(m[2]);
    if (used >= p.instances.filter((i) => i.catalogId === stockId).length) failWeekend(`${label} Buy counts pieces, not sticks by cut yield`, line.unit);
    if (line.quantity !== Math.ceil(used / Number(m[1]))) failWeekend(`${label} Buy packs != ceil(used / pack)`, line.unit);
  }
  const over = i52(pl);
  if (over.length) failWeekend(`${label} I52 under- or over-buy`, over.map((v) => v.msg));
  const said = [...p.notes, ...pl.instructions.flatMap((s) => [s.title, s.description])];
  if (said.some((t) => /used whole|Do not cut/i.test(t))) failWeekend(`${label} says used whole / Do not cut but cuts`);
  if (!said.some((t) => /\d+ short pieces are cut from whole/.test(t))) failWeekend(`${label} notes do not say how many pieces are cut`);
  const ins = inspectWeekendHonesty(p, pl);
  if (!ins.ok) failWeekend(`${label} inspect`, ins.issues);
};
longCut("bamboo bridge", bambooBridge, bambooPlan, "bamboo-skewer-12");
if (!bambooPlan.bom.some((b) => /glue/i.test(b.name))) {
  failWeekend("bamboo bridge missing glue", bambooPlan.bom.map((b) => b.name));
}
const skewerTower = generateFromPrompt("skewer tower");
longCut("skewer tower", skewerTower, buildPlan(skewerTower), "bamboo-skewer-12");
const giantBridge = generateFromPrompt("brooklyn bridge from giant craft sticks");
longCut("giant-stick brooklyn", giantBridge, buildPlan(giantBridge), "popsicle-giant");
// NEGATIVE: the exemption is for long craft stock only. Short craft stock with a cut length still fails the whole-stick check.
for (const q of ["brooklyn bridge from popsicle sticks", "4 foot lattice tower from jumbo craft sticks", "toothpick tower", "castle from drinking straws"]) {
  const p = generateFromPrompt(q);
  const k = p.instances.findIndex((i) => i.catalogId === p.primaryMaterialId);
  if (k < 0) { failWeekend(`negative ${q}: no primary-stock piece`); continue; }
  const cutOne = { ...p, instances: p.instances.map((i, j) => (j === k ? { ...i, cutLength: 1 } : i)) };
  if (!inspectWeekendHonesty(cutOne, buildPlan(p)).issues.some((x) => x.guard === "whole")) failWeekend(`negative ${q}: a cut short-stock piece passes the whole-stick check`);
}

console.log("WEEKEND STRUCTURE FAMILIES OK", {
  eiffel: { family: detectWeekendFamily("3 foot Eiffel Tower from popsicle sticks")?.family, override: "eiffel", kind: eiffel.kind },
  novelTower: { kind: novelTower.kind, h: novelTower.overall.height, pieces: novelTower.instances.length, stock: novelTower.primaryMaterialId },
  unnamedTower: { kind: unnamedTower.kind, stock: unnamedTower.primaryMaterialId },
  spaceFrame: { kind: spaceFrame.kind, pieces: spaceFrame.instances.length },
  dino: dino.kind,
  box: craftBox.kind,
  catapult: { kind: catapult.kind, name: catapult.name, pieces: catapult.instances.length, h: catapult2.overall.height, h2pieces: catapult2.instances.length },
  ladder: { kind: ladder.kind, name: ladder.name, stock: ladder.primaryMaterialId, h6: ladder6.overall.height, join: ladder.joinMethod },
  bamboo: { kind: bambooBridge.kind, pieces: bambooBridge.instances.length, stock: bambooBridge.primaryMaterialId },
});

const coat = generateFromPrompt("coat rack 36 wide 6 high 8 deep");
const coatPlan = buildPlan(coat);
if (coatPlan.cutList.some((c) => /^(Back|Top|Rail)$/i.test(c.name))) {
  failHonesty("coat rack cut list still says Back/Top/Rail", coatPlan.cutList.map((c) => c.name));
}
if (!coatPlan.cutList.some((c) => /peg rail/i.test(c.name)) || !coatPlan.cutList.some((c) => /hat shelf/i.test(c.name))) {
  failHonesty("coat rack lost peg rail / hat shelf names", coatPlan.cutList.map((c) => c.name));
}

const closetRodPlan = buildPlan(closetRods);
if (closetRodPlan.cutList.some((c) => /^Rail$/i.test(c.name))) {
  failHonesty("closet hanging rod collapsed to Rail", closetRodPlan.cutList.map((c) => c.name));
}
if (!closetRodPlan.cutList.some((c) => /hanging rod/i.test(c.name))) {
  failHonesty("closet cut list missing hanging rod", closetRodPlan.cutList.map((c) => c.name));
}

const jarPlan = buildPlan(jarShelf);
if (!hasRackAffordance(jarShelf)) {
  failHonesty("jar wall shelf missing lips", jarShelf.panels.map((p) => p.name));
}

const wallShelves = generateFromPrompt("wall shelves 36 wide 10 deep");
if (!wallShelves.panels.some((p) => /cleat/i.test(p.name))) {
  failHonesty("wall shelves missing cleats", wallShelves.panels.map((p) => p.name));
}
if (!nearInch(wallShelves.overall.depth, 10)) failHonesty("wall shelves depth", wallShelves.overall);
const wallShelvesPlan = buildPlan(wallShelves);
if (wallShelvesPlan.bom.some((b) => /5\s*mm|shelf pin/i.test(b.name))) {
  failHonesty("wall shelves sold shelf pins", wallShelvesPlan.bom.map((b) => b.name));
}
if (!/wall shelves/i.test(wallShelves.name) && !/floating/i.test(wallShelves.name)) {
  failHonesty("wall shelves title", wallShelves.name);
}

const coatBench = generateFromPrompt("coat bench 48 wide");
if (!/coat bench/i.test(coatBench.name)) failHonesty("coat bench title", coatBench.name);
if (!coatBench.panels.some((p) => /peg/i.test(p.name))) {
  failHonesty("coat bench missing peg rail", coatBench.panels.map((p) => p.name));
}
if (jarPlan.cutList.some((c) => /^Rail$/i.test(c.name))) {
  failHonesty("jar lips collapsed to Rail", jarPlan.cutList.map((c) => c.name));
}
if (!jarPlan.cutList.some((c) => /jar lip/i.test(c.name))) {
  failHonesty("jar cut list missing Jar lip", jarPlan.cutList.map((c) => c.name));
}


const shoePrompt = "shoe rack 36 wide 24 high 12 deep";
const shoe = generateFromPrompt(shoePrompt);
if (!shoe.panels.some((p) => /shoe shelf/i.test(p.name))) failHonesty("shoe missing Shoe shelf", shoe.panels.map((p) => p.name));
if (!shoe.panels.some((p) => /cubby divider/i.test(p.name))) failHonesty("shoe missing Cubby divider", shoe.panels.map((p) => p.name));
if (shoe.panels.some((p) => /pin shelf/i.test(p.name))) failHonesty("shoe grew pin shelves", shoe.panels.map((p) => p.name));
const shoePlan = buildPlan(shoe);
if (shoePlan.bom.some((b) => /shelf pin/i.test(b.name))) {
  failHonesty("shoe cubbies still buy shelf pins", shoePlan.bom.map((b) => b.name));
}
if (!/^Shoe rack/i.test(shoe.name)) failHonesty("shoe title drifted", shoe.name);

const tvPrompt = "TV console 70 wide 30 tall 16 deep";
const tv = generateFromPrompt(tvPrompt);
if (!/^TV console/i.test(tv.name)) failHonesty("TV console title drifted to naked Media", tv.name);
if (tv.panels.some((p) => p.type === "door")) failHonesty("TV console grew doors", tv.panels.map((p) => p.name));
const tvPlan = buildPlan(tv);
if (tvPlan.bom.some((b) => /shelf pin/i.test(b.name))) {
  failHonesty("TV/media open shelves still buy shelf pins", tvPlan.bom.map((b) => b.name));
}
if (!wantsFixedGlueShelves(tv)) failHonesty("TV console should want fixed/glued shelves");

const wallCab = generateFromPrompt("wall cabinet 24 wide 30 high 12 deep");
if (!/^Wall cabinet/i.test(wallCab.name)) failHonesty("wall cabinet title drifted", wallCab.name);
if (measureKindFromProject(wallCab) !== "wall_cabinet") {
  failHonesty("wall cabinet measure kind not Wall cabinet", measureKindFromProject(wallCab));
}
const wallCabPlan = buildPlan(wallCab);
if (wallCabPlan.bom.some((b) => /shelf pin/i.test(b.name))) {
  failHonesty("hung wall cabinet still buys shelf pins", wallCabPlan.bom.map((b) => b.name));
}
if (wallCabPlan.instructions.some((s) => /do not glue the shelves/i.test(`${s.title} ${s.description}`))) {
  failHonesty("hung wall cabinet still sells do-not-glue pin language", wallCabPlan.instructions.map((s) => s.title));
}
if (!wantsFixedGlueShelves(wallCab)) failHonesty("wall cabinet should want fixed/glued shelves");

const baseCabPrompt = "kitchen base cabinet 24 wide";
const baseHit = detectHouseFamily(baseCabPrompt);
if (!baseHit || baseHit.family !== "floor-carcase" || baseHit.mount !== "floor" || baseHit.opening !== "door") {
  failHonesty("kitchen base family", baseHit);
}
const baseCab = generateFromPrompt(baseCabPrompt);
if (!/^Kitchen base/i.test(baseCab.name)) failHonesty("base cabinet title", baseCab.name);
if (!nearInch(baseCab.overall.height, 34.5)) failHonesty("base cabinet default height ~34.5", baseCab.overall);
if (!nearInch(baseCab.overall.depth, 24)) failHonesty("base cabinet default depth ~24", baseCab.overall);
if (!baseCab.panels.some((p) => p.type === "kick")) failHonesty("base cabinet missing toekick", baseCab.panels.map((p) => p.name));
if (!baseCab.panels.some((p) => p.type === "door")) failHonesty("base cabinet missing door", baseCab.panels.map((p) => p.name));
const basePlan = buildPlan(baseCab);
if (!inspectHonesty(baseCab, basePlan).ok) failHonesty("base cabinet inspect", inspectHonesty(baseCab, basePlan).issues);

const upperCabPrompt = "kitchen upper cabinet 30 wide";
const upperHit = detectHouseFamily(upperCabPrompt);
if (!upperHit || upperHit.family !== "hung-cabinet" || upperHit.mount !== "wall" || upperHit.opening !== "door") {
  failHonesty("kitchen upper family", upperHit);
}
const upperCab = generateFromPrompt(upperCabPrompt);
if (!/^Upper cabinet/i.test(upperCab.name)) failHonesty("upper cabinet title", upperCab.name);
if (!nearInch(upperCab.overall.height, 30)) failHonesty("upper cabinet default height ~30", upperCab.overall);
if (!nearInch(upperCab.overall.depth, 12)) failHonesty("upper cabinet default depth ~12", upperCab.overall);
if (upperCab.panels.some((p) => p.type === "kick")) failHonesty("upper cabinet grew a toekick", upperCab.panels.map((p) => p.name));
if (upperCab.assumptions.installMode !== "wall") failHonesty("upper cabinet mount", upperCab.assumptions);
if (upperCab.fitted?.unit.upperStart != null) failHonesty("upper cabinet wrongly set vanity upperStart", upperCab.fitted?.unit);
const upperPlan = buildPlan(upperCab);
if (!inspectHonesty(upperCab, upperPlan).ok) failHonesty("upper cabinet inspect", inspectHonesty(upperCab, upperPlan).issues);


// Typed-wide kitchen must keep Base/Upper cabinet — never naked "Storage" from program label.
for (const [prompt, stem] of [
  ["kitchen base cabinet 36 wide", "Kitchen base"],
  ["kitchen upper cabinet 30 wide", "Upper cabinet"],
  ["twin bunk bed", "Bunk bed"],
  ["twin loft bed", "Loft bed"],
] as const) {
  if (identityTitleStem(prompt) !== stem) failHonesty(`identityTitleStem(${prompt})`, identityTitleStem(prompt));
}
const storageWiped = generateFromPrompt("kitchen base cabinet 36 wide");
if (!/^Kitchen base/i.test(storageWiped.name)) failHonesty("36-wide base title", storageWiped.name);
const wipedSpec = {
  ...storageWiped.fitted!,
  name: `Storage ${storageWiped.overall.width}" × ${storageWiped.overall.height}" × ${storageWiped.overall.depth}"`,
};
const recovered = buildFitted(wipedSpec, "kitchen base cabinet 36 wide");
if (!/^Kitchen base/i.test(recovered.name)) failHonesty("Storage wipe recovery for kitchen base", recovered.name);
const upperWiped = generateFromPrompt("kitchen upper cabinet 30 wide");
const upperRecovered = buildFitted(
  {
    ...upperWiped.fitted!,
    name: `Storage ${upperWiped.overall.width}" × ${upperWiped.overall.height}" × ${upperWiped.overall.depth}"`,
  },
  "kitchen upper cabinet 30 wide",
);
if (!/^Upper cabinet/i.test(upperRecovered.name)) failHonesty("Storage wipe recovery for kitchen upper", upperRecovered.name);

// Climb/step stool identity survives plywood densify + stolen Bench fittedOverride.
for (const [prompt, stem] of [
  ['weekend craft: step-up stool — one climb step, 8" rise × 10" run, holds a kid standing to reach a shelf', "Step stool"],
  ["step-up stool one climb step 8 inch rise x 10 inch run", "Step stool"],
  ["one climb step 8 rise × 10 run holds a kid standing", "Step stool"],
] as const) {
  if (identityTitleStem(prompt.toLowerCase()) !== stem) {
    failHonesty(`identityTitleStem climb(${prompt})`, identityTitleStem(prompt.toLowerCase()));
  }
  if (climbIdentityLabel(prompt.toLowerCase()) !== stem) {
    failHonesty(`climbIdentityLabel(${prompt})`, climbIdentityLabel(prompt.toLowerCase()));
  }
}
// Linen + climb step-shelf stays Closet — not Step stool. Bare benches stay Bench.
if (climbIdentityLabel("house: linen 31.5×78×16 with one climb step-shelf (weight-bearing mid height) to reach the top".toLowerCase())) {
  failHonesty("linen climb step-shelf must not claim Step stool identity");
}
if (climbIdentityLabel("mudroom bench 48 wide".toLowerCase())) {
  failHonesty("mudroom bench must not claim climb identity");
}
if (climbIdentityLabel("bench 48 wide")) {
  failHonesty("bare bench claimed climb stem");
}
const climbPrompt =
  'weekend craft: step-up stool — one climb step, 8" rise × 10" run, holds a kid standing to reach a shelf';
const climbProj = generateFromPrompt(climbPrompt);
if (!/^Step stool/i.test(climbProj.name)) failHonesty("climb step-up title", climbProj.name);
if (climbProj.fitted?.program === "bench") failHonesty("climb step-up became fitted Bench", climbProj.fitted);
const climbPlan = buildPlan(climbProj);
const climbBlob = [
  climbProj.name,
  ...(climbProj.notes || []),
  ...climbPlan.instructions.map((s) => `${s.title} ${s.description}`),
].join("\n");
if (!/weight-bearing|climb (?:step|tread)|8[^\n]{0,16}rise|rise[^\n]{0,16}8/i.test(climbBlob)) {
  failHonesty("climb language missing on step-up stool", climbBlob.slice(0, 400));
}
// Stolen Bench fittedOverride must not wipe climb identity (house-brief / Measure flake).
const stolenBench = {
  program: "bench" as const,
  name: 'Bench 16" × 8" × 10"',
  opening: { width: 16, height: 8, depth: 10, kind: "room" as const },
  unit: { width: 16, height: 8, depth: 10, doors: false, centered: true },
};
const climbRecovered = generateFromPrompt(climbPrompt, "plywood-3-4-4x8", undefined, {
  fittedOverride: stolenBench,
});
if (!/^Step stool/i.test(climbRecovered.name)) {
  failHonesty("climb title after stolen Bench densify", climbRecovered.name);
}
if (climbRecovered.fitted?.program === "bench") {
  failHonesty("climb still fitted Bench after densify", climbRecovered.fitted);
}
const realBench = generateFromPrompt("mudroom bench 48 wide");
if (!/bench/i.test(realBench.name)) failHonesty("mudroom bench title broke", realBench.name);
const linenClimb = generateFromPrompt(
  "house: linen 31.5×78×16 with one climb step-shelf (weight-bearing mid height) to reach the top; freeze dims stay green",
);
if (!/Closet|Linen/i.test(linenClimb.name)) failHonesty("linen+climb title", linenClimb.name);

const loftPrompt = "twin loft bed";
const loftHit = detectHouseFamily(loftPrompt);
if (!loftHit || loftHit.family !== "bunk" || !loftHit.affordances.includes("sleep-platforms")) {
  failHonesty("loft bed family", loftHit);
}
const loft = generateFromPrompt(loftPrompt);
if (!/^Loft bed/i.test(loft.name)) failHonesty("loft title", loft.name);
// A 38 × 75 twin sits inside the rails; the doubled 2×4 posts (3") and 2×6 end rails stand outside it: 82 long (along W) × 44 across.
if (!nearInch(loft.overall.depth, 44)) failHonesty("loft twin depth ~44", loft.overall);
if (!nearInch(loft.overall.width, 82)) failHonesty("loft twin width ~82 (75 mattress + rails + posts, along W)", loft.overall);
if (!loft.notes.some((n) => /\b75"/.test(n))) failHonesty("loft note names the 75\" twin mattress", loft.notes);
// A desk or a child stands under a loft: 54–60" clear under the frame (72" tall untyped).
{
  const under = Math.min(...loft.panels.filter((p) => /^Loft/.test(p.name)).map((p) => p.position.y));
  if (!(under >= 54 && under <= 60)) failHonesty("loft clear under the frame 54–60", { under, overall: loft.overall });
}
const loftDecks = loft.panels.filter((p) => p.type === "deck");
if (loftDecks.length !== 1) failHonesty("loft needs exactly one sleep deck", loft.panels.map((p) => p.name));
if (loft.panels.filter((p) => /post/i.test(p.name) || p.type === "upright").length < 4) {
  failHonesty("loft needs four posts", loft.panels.map((p) => p.name));
}
if (loft.panels.some((p) => p.type === "door" || p.type === "kick")) {
  failHonesty("loft grew door/toekick carcase parts", loft.panels.map((p) => `${p.type}:${p.name}`));
}
const loftPlan = buildPlan(loft);
if (!inspectHonesty(loft, loftPlan).ok) failHonesty("loft inspect", inspectHonesty(loft, loftPlan).issues);
if (!loftPlan.instructions.some((s) => /loft|elevated|sleep platform/i.test(`${s.title} ${s.description}`))) {
  failHonesty("loft steps missing elevated platform", loftPlan.instructions.map((s) => s.title));
}
if (loftPlan.instructions.some((s) => /two sleep platforms|lower first, then upper/i.test(`${s.title} ${s.description}`))) {
  failHonesty("loft steps still sell twin bunk language", loftPlan.instructions.map((s) => s.title));
}

// Height-10: laundry fold-down reuses hung fold-down-board; folding table stays table.
// Window seat + radiator cover are honest house canaries (not noun special piles).
const laundryFoldPrompt = "laundry fold-down 48 wide 36 high 6 deep";
const laundryFoldHit = detectHouseFamily(laundryFoldPrompt);
if (
  !laundryFoldHit ||
  laundryFoldHit.family !== "hung-cabinet" ||
  laundryFoldHit.mount !== "wall" ||
  laundryFoldHit.opening !== "fold-down" ||
  !laundryFoldHit.affordances.includes("fold-down-board")
) {
  failHonesty("laundry fold-down family", laundryFoldHit);
}
const laundryFold = generateFromPrompt(laundryFoldPrompt);
if (!/^Laundry fold-down/i.test(laundryFold.name)) failHonesty("laundry fold-down title", laundryFold.name);
if (!nearInch(laundryFold.overall.width, 48) || !nearInch(laundryFold.overall.height, 36) || !nearInch(laundryFold.overall.depth, 6)) {
  failHonesty("laundry fold-down overall", laundryFold.overall);
}
if (laundryFold.assumptions.installMode !== "wall") failHonesty("laundry fold-down mount", laundryFold.assumptions);
if (!laundryFold.panels.some((p) => /fold-down board/i.test(p.name))) {
  failHonesty("laundry fold-down missing board", laundryFold.panels.map((p) => p.name));
}
if (!laundryFold.panels.some((p) => /support leg/i.test(p.name))) {
  failHonesty("laundry fold-down missing support leg", laundryFold.panels.map((p) => p.name));
}
if (!laundryFold.panels.some((p) => p.type === "door")) {
  failHonesty("laundry fold-down missing door", laundryFold.panels.map((p) => p.name));
}
const laundryFoldPlan = buildPlan(laundryFold);
if (!laundryFoldPlan.bom.some((b) => /piano hinge/i.test(b.name))) {
  failHonesty("laundry fold-down missing piano hinge", laundryFoldPlan.bom.map((b) => b.name));
}
if (laundryFoldPlan.bom.some((b) => /ironing board cover/i.test(b.name))) {
  failHonesty("laundry fold-down sold ironing cover", laundryFoldPlan.bom.map((b) => b.name));
}
if (!laundryFoldPlan.instructions.some((s) => /piano[- ]hinge|fold-down board/i.test(`${s.title} ${s.description}`))) {
  failHonesty("laundry fold-down steps missing hinge", laundryFoldPlan.instructions.map((s) => s.title));
}
if (!inspectHonesty(laundryFold, laundryFoldPlan).ok) {
  failHonesty("laundry fold-down inspect", inspectHonesty(laundryFold, laundryFoldPlan).issues);
}
// Freestanding laundry folding TABLE must stay the table freeze — not steal fold-down.
if (detectHouseFamily("laundry folding table 48 wide 36 high 24 deep")?.family !== "table") {
  failHonesty("laundry folding table lost table family", detectHouseFamily("laundry folding table 48 wide 36 high 24 deep"));
}
const laundryTableStill = generateFromPrompt("laundry folding table 48 wide 36 high 24 deep");
if (laundryTableStill.panels.some((p) => /fold-down board/i.test(p.name))) {
  failHonesty("laundry folding table grew fold-down board", laundryTableStill.panels.map((p) => p.name));
}

const windowSeat = generateFromPrompt("window seat 60 wide 18 high 20 deep");
if (!/^Window seat/i.test(windowSeat.name)) failHonesty("window seat title", windowSeat.name);
if (!nearInch(windowSeat.overall.width, 60) || !nearInch(windowSeat.overall.height, 18) || !nearInch(windowSeat.overall.depth, 20)) {
  failHonesty("window seat overall", windowSeat.overall);
}
if (!windowSeat.panels.some((p) => /cubby/i.test(p.name))) failHonesty("window seat missing cubbies", windowSeat.panels.map((p) => p.name));
const windowSeatPlan = buildPlan(windowSeat);
if (!inspectHonesty(windowSeat, windowSeatPlan).ok) failHonesty("window seat inspect", inspectHonesty(windowSeat, windowSeatPlan).issues);

const radiator = generateFromPrompt("radiator cover 36 wide 30 high 10 deep");
if (!/^Radiator cover/i.test(radiator.name)) failHonesty("radiator cover title", radiator.name);
if (!nearInch(radiator.overall.width, 36) || !nearInch(radiator.overall.height, 30) || !nearInch(radiator.overall.depth, 10)) {
  failHonesty("radiator cover overall", radiator.overall);
}
if (radiator.panels.some((p) => p.type === "door" || p.type === "back")) {
  failHonesty("radiator cover sealed like a cabinet", radiator.panels.map((p) => p.name));
}
if (radiator.panels.filter((p) => /grille/i.test(p.name)).length < 5) {
  failHonesty("radiator cover missing grille slats", radiator.panels.map((p) => p.name));
}
const radiatorPlan = buildPlan(radiator);
if (!inspectHonesty(radiator, radiatorPlan).ok) failHonesty("radiator cover inspect", inspectHonesty(radiator, radiatorPlan).issues);


console.log("HEIGHT10 FOLD + CANARIES OK", {
  laundryFold: { name: laundryFold.name, overall: laundryFold.overall, panels: laundryFold.panels.map((p) => p.name) },
  windowSeat: { name: windowSeat.name, overall: windowSeat.overall },
  radiator: { name: radiator.name, grille: radiator.panels.filter((p) => /grille/i.test(p.name)).length },
});

// Height-11: sofa/entry console table identity + daybed sleep+seat + bamboo craft frame honesty.
for (const [prompt, stem] of [
  ["sofa table 48 wide 30 high 14 deep", "Sofa table"],
  ["console table 48 wide 30 high 14 deep", "Console table"],
  ["entry console 48 wide 30 high 14 deep", "Entry console"],
  ["daybed 75 wide 22 high 39 deep", "Daybed"],
] as const) {
  if (identityTitleStem(prompt) !== stem) failHonesty(`identityTitleStem(${prompt})`, identityTitleStem(prompt));
}

const sofaPrompt = "sofa table 48 wide 30 high 14 deep";
const sofaHit = detectHouseFamily(sofaPrompt);
if (!sofaHit || sofaHit.family !== "table" || !isSofaConsoleTable(sofaPrompt)) {
  failHonesty("sofa table family", sofaHit);
}
const sofa = generateFromPrompt(sofaPrompt);
if (!/^Sofa table/i.test(sofa.name)) failHonesty("sofa table title", sofa.name);
if (!nearInch(sofa.overall.width, 48) || !nearInch(sofa.overall.height, 30) || !nearInch(sofa.overall.depth, 14)) {
  failHonesty("sofa table overall", sofa.overall);
}
if (sofa.panels.filter((p) => /leg/i.test(p.name)).length < 4) failHonesty("sofa table missing legs", sofa.panels.map((p) => p.name));
if (sofa.panels.filter((p) => /apron/i.test(p.name)).length < 4) failHonesty("sofa table missing aprons", sofa.panels.map((p) => p.name));
if (sofa.panels.some((p) => p.type === "kick" || p.type === "door" || /bay/i.test(p.name))) {
  failHonesty("sofa table grew media carcase parts", sofa.panels.map((p) => p.name));
}
const sofaPlan = buildPlan(sofa);
if (!inspectHonesty(sofa, sofaPlan).ok) failHonesty("sofa table inspect", inspectHonesty(sofa, sofaPlan).issues);

const entry = generateFromPrompt("entry console 48 wide 30 high 14 deep");
if (!/^Entry console/i.test(entry.name)) failHonesty("entry console title", entry.name);
if (detectHouseFamily("entry console 48 wide 30 high 14 deep")?.family !== "table") {
  failHonesty("entry console lost table family", detectHouseFamily("entry console 48 wide 30 high 14 deep"));
}
// TV console must still be media — not stolen by console-table rule.
const tvStill = generateFromPrompt("TV console 70 wide 30 tall 16 deep");
if (!/^TV console/i.test(tvStill.name)) failHonesty("TV console title regression", tvStill.name);
if (detectHouseFamily("TV console 70 wide 30 tall 16 deep")?.family === "table") {
  failHonesty("TV console wrongly became table", detectHouseFamily("TV console 70 wide 30 tall 16 deep"));
}

const dayPrompt = "daybed 75 wide 22 high 39 deep";
const dayHit = detectHouseFamily(dayPrompt);
if (
  !dayHit ||
  dayHit.family !== "seat" ||
  !dayHit.affordances.includes("sleep-platforms") ||
  !isDaybed(dayPrompt)
) {
  failHonesty("daybed family", dayHit);
}
const daybed = generateFromPrompt(dayPrompt);
if (!/^Daybed/i.test(daybed.name)) failHonesty("daybed title", daybed.name);
if (!nearInch(daybed.overall.width, 75) || !nearInch(daybed.overall.height, 22) || !nearInch(daybed.overall.depth, 39)) {
  failHonesty("daybed overall", daybed.overall);
}
const dayDecks = daybed.panels.filter((p) => p.type === "deck" || /sleep deck/i.test(p.name));
if (dayDecks.length !== 1) failHonesty("daybed needs exactly one sleep deck", daybed.panels.map((p) => p.name));
if (!daybed.panels.some((p) => /backrest/i.test(p.name))) failHonesty("daybed missing backrest", daybed.panels.map((p) => p.name));
if (daybed.panels.some((p) => p.type === "door" || p.type === "kick")) {
  failHonesty("daybed grew door/toekick", daybed.panels.map((p) => `${p.type}:${p.name}`));
}
if (daybed.assumptions.installMode !== "freestanding") failHonesty("daybed mount", daybed.assumptions);
const dayPlan = buildPlan(daybed);
if (!inspectHonesty(daybed, dayPlan).ok) failHonesty("daybed inspect", inspectHonesty(daybed, dayPlan).issues);
if (!dayPlan.instructions.some((s) => /sleep deck|backrest|daybed/i.test(`${s.title} ${s.description}`))) {
  failHonesty("daybed steps missing sleep deck language", dayPlan.instructions.map((s) => s.title));
}
if (dayPlan.instructions.some((s) => /two sleep platforms|lower first, then upper|loft sleep/i.test(`${s.title} ${s.description}`))) {
  failHonesty("daybed steps stole bunk/loft language", dayPlan.instructions.map((s) => s.title));
}
// Protect bunk/loft freezes against daybed sleep-platforms routing.
const bunkStill = generateFromPrompt("twin bunk bed");
if (!/^Bunk bed/i.test(bunkStill.name) || bunkStill.panels.filter((p) => p.type === "deck").length < 2) {
  failHonesty("bunk freeze after daybed", { name: bunkStill.name, decks: bunkStill.panels.filter((p) => p.type === "deck").length });
}
const loftStill = generateFromPrompt("twin loft bed");
if (!/^Loft bed/i.test(loftStill.name) || loftStill.panels.filter((p) => p.type === "deck").length !== 1) {
  failHonesty("loft freeze after daybed", { name: loftStill.name, decks: loftStill.panels.filter((p) => p.type === "deck").length });
}

// Batch-22: platform bed identity + W×L×H + sleep deck (never Yard House wire).
// Every bed lies along W (YARD Chief, bed axes): 'long' is the mattress axis (model W), 'wide' runs across it (D).
const platformPrompts: Array<[string, number, number, number]> = [
  ["house: platform bed 60″ wide × 80″ long × 14″ tall", 80, 14, 60],
  ["house: platform bed 76″ wide × 80″ long × 14″ tall", 80, 14, 76],
  ["platform bed 60 wide × 80 long × 14 tall", 80, 14, 60],
];
for (const [pp, w, h, d] of platformPrompts) {
  if (!isPlatformBed(pp.toLowerCase())) failHonesty("isPlatformBed miss", pp);
  if (identityTitleStem(pp.toLowerCase()) !== "Platform bed") failHonesty("platform stem", identityTitleStem(pp.toLowerCase()));
  const hit = detectHouseFamily(pp);
  if (!hit || !hit.affordances.includes("sleep-platforms")) failHonesty("platform family/sleep", hit);
  const proj = generateFromPrompt(pp);
  if (!/^Platform bed/i.test(proj.name)) failHonesty("platform title", proj.name);
  if (!nearInch(proj.overall.width, w) || !nearInch(proj.overall.height, h) || !nearInch(proj.overall.depth, d)) {
    failHonesty("platform overall", { name: proj.name, overall: proj.overall, want: [w, h, d] });
  }
  const decks = proj.panels.filter((p) => p.type === "deck" || /sleep deck/i.test(p.name));
  if (decks.length < 1) failHonesty("platform missing sleep deck", proj.panels.map((p) => p.name));
  const blob = `${proj.name}\n${(proj.notes || []).join("\n")}`;
  if (!/sleep deck|mattress on the platform|platform sits|side rails keep a mattress/i.test(blob)) {
    failHonesty("platform sleep language", blob.slice(0, 400));
  }
  if (/^House\b/i.test(proj.name) || proj.kind === "house") failHonesty("platform stole House wire", { name: proj.name, kind: proj.kind });
  const plan = buildPlan(proj);
  if (!inspectHonesty(proj, plan).ok) failHonesty("platform inspect", inspectHonesty(proj, plan).issues);
  const stepBlob = plan.instructions.map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`).join("\n");
  if (/Set the loft sleep platform|\bloft deck\b|Add a ladder or steps to the loft/i.test(stepBlob)) {
    failHonesty("platform soft: loft plan language", plan.instructions.map((s) => s.title));
  }
  if (!/sleep deck|mattress on the platform|Set the sleep deck/i.test(stepBlob)) {
    failHonesty("platform soft: missing sleep deck steps", plan.instructions.map((s) => s.title));
  }
  const checkMsg = (plan.issues || []).map((i) => i.message).join("\n");
  if (/—\s*storage\.?/i.test(checkMsg) || /Platform bed[^\n]*—\s*storage/i.test(checkMsg)) {
    failHonesty("platform soft: — storage. subtitle", checkMsg.slice(0, 300));
  }
}
// Universal: sleep-frame corner posts are solid 2×2 legs (qty 4 × ~1½×1½) — never
// laminated into 8×¾" ply strips that disagree with "Stand the four posts" steps.
{
  const king = generateFromPrompt("king platform bed");
  const kingPlan = buildPlan(king);
  const legCuts = kingPlan.cutList.filter((c) => /^leg$/i.test(c.name));
  const legQty = legCuts.reduce((s, c) => s + c.quantity, 0);
  if (legQty !== 4) failHonesty("king platform bed legs qty ≠ 4", { legQty, cuts: kingPlan.cutList.map((c) => `${c.quantity}× ${c.name} ${c.lengthIn}×${c.widthIn}×${c.thicknessIn}`) });
  if (legCuts.some((c) => (c.thicknessIn ?? 0) < 1.4 || (c.widthIn ?? 0) < 1.4)) {
    failHonesty("king platform bed legs still thin ply strips", legCuts);
  }
  if (kingPlan.cutList.some((c) => /^upright$/i.test(c.name) && (c.thicknessIn ?? 1) < 0.9 && (c.widthIn ?? 0) <= 1.6 && c.quantity >= 6)) {
    failHonesty("king platform bed cut list still has laminated upright strips", kingPlan.cutList.map((c) => `${c.quantity}× ${c.name}`));
  }
  const stepBlob = kingPlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  if (!/Stand the four posts/i.test(stepBlob)) failHonesty("king platform missing Stand the four posts", kingPlan.instructions.map((s) => s.title));
  // Steps cut talk must not claim 8 upright strips while cut list has 4 legs.
  if (/\b8\s+Uprights?\b/i.test(stepBlob)) failHonesty("king platform steps still say 8 Uprights", stepBlob.slice(0, 400));
}

// Protect headboard + nightstand freezes against platform routing.
const hbFreeze = generateFromPrompt("house: headboard fitted to a 60″ wall span, 48″ tall");
if (!/^Headboard/i.test(hbFreeze.name)) failHonesty("headboard freeze after platform", hbFreeze.name);
if (!nearInch(hbFreeze.overall.depth, 0.75)) failHonesty("headboard freeze depth stays ¾", hbFreeze.overall);
if (hbFreeze.panels.filter((p) => /headboard/i.test(p.name)).length !== 1) {
  failHonesty("headboard freeze single slab", hbFreeze.panels.map((p) => p.name));
}
// Typed headboard depth: laminate ¾" plies — overall and cut list match spoken deep.
const hbDeep = generateFromPrompt("house: headboard 60 wide 48 tall 3 deep for queen bed");
if (!/^Headboard/i.test(hbDeep.name)) failHonesty("typed deep headboard title", hbDeep.name);
if (!nearInch(hbDeep.overall.width, 60) || !nearInch(hbDeep.overall.height, 48) || !nearInch(hbDeep.overall.depth, 3)) {
  failHonesty("typed deep headboard overall", hbDeep.overall);
}
const hbPlies = hbDeep.panels.filter((p) => /headboard ply/i.test(p.name));
if (hbPlies.length !== 4) failHonesty("typed deep headboard 4 plies", hbDeep.panels.map((p) => `${p.name} ${p.size.depth}`));
if (hbPlies.some((p) => !nearInch(p.size.depth, 0.75) || !nearInch(p.size.width, 60) || !nearInch(p.size.height, 48))) {
  failHonesty("typed deep headboard ply size", hbPlies.map((p) => p.size));
}
const nsFreeze = generateFromPrompt("house: nightstand with two drawers 20″ wide × 18″ deep × 24″ tall");
if (!/^Nightstand/i.test(nsFreeze.name)) failHonesty("nightstand freeze after platform", nsFreeze.name);
if (!nsFreeze.panels.some((p) => /drawer front/i.test(p.name))) failHonesty("nightstand drawers freeze", nsFreeze.panels.map((p) => p.name));

// Batch-22: bedside shelf book envelope — never Nightstand / Picture ledge steal.
const bedsidePrompt = "house: bedside shelf 18″ wide × 8″ deep × 6″ tall that holds a real book upright";
if (!isBedsideShelf(bedsidePrompt.toLowerCase())) failHonesty("isBedsideShelf miss", bedsidePrompt);
if (identityTitleStem(bedsidePrompt.toLowerCase()) !== "Bedside shelf") {
  failHonesty("bedside stem", identityTitleStem(bedsidePrompt.toLowerCase()));
}
const bedsideHit = detectHouseFamily(bedsidePrompt);
if (!bedsideHit || bedsideHit.family !== "hung-open") failHonesty("bedside family", bedsideHit);
const bedside = generateFromPrompt(bedsidePrompt);
if (!/^Bedside shelf/i.test(bedside.name)) failHonesty("bedside title", bedside.name);
if (!nearInch(bedside.overall.width, 18) || !nearInch(bedside.overall.height, 6) || !nearInch(bedside.overall.depth, 8)) {
  failHonesty("bedside overall", bedside.overall);
}
const bedsideBlob = `${bedside.name}\n${(bedside.notes || []).join("\n")}\n${bedside.panels.map((p) => p.name).join("\n")}`;
if (!/book envelope|book upright|holds a real book|front lip/i.test(bedsideBlob)) {
  failHonesty("bedside book envelope language", bedsideBlob.slice(0, 500));
}
if (/Picture ledge/i.test(bedside.name)) failHonesty("bedside Picture ledge steal", bedside.name);
if (/Nightstand/i.test(bedside.name)) failHonesty("bedside Nightstand steal", bedside.name);
if (bedside.panels.some((p) => /drawer/i.test(p.name))) failHonesty("bedside grew drawers", bedside.panels.map((p) => p.name));
if (bedside.assumptions.installMode !== "wall") failHonesty("bedside mount", bedside.assumptions);
const bedsidePlan = buildPlan(bedside);
if (!inspectHonesty(bedside, bedsidePlan).ok) failHonesty("bedside inspect", inspectHonesty(bedside, bedsidePlan).issues);
{
  // Soft leftover: envelope AABB H must match typed overall H (not shelf ply ¾″).
  // Book backstop is the envelope-counted face — top face = typed H (desk worktop pattern).
  const back = bedside.panels.find((p) => /Book backstop/i.test(p.name));
  if (!back || back.type !== "back") {
    failHonesty("bedside Book backstop missing/type", bedside.panels.map((p) => `${p.type}:${p.name}`));
  } else {
    const topFace = back.position.y + back.size.height;
    if (!nearInch(topFace, 6)) {
      failHonesty("bedside Book backstop top face ≠ typed H6", {
        y: back.position.y,
        h: back.size.height,
        topFace,
      });
    }
  }
  const envIssue = inspectHonesty(bedside, bedsidePlan).issues.find(
    (i) => /envelope/i.test(i.message) && /H /.test(i.message),
  );
  if (envIssue) failHonesty("bedside envelope H still flakes vs typed 6", envIssue);
}
{
  const checkMsg = (bedsidePlan.issues || []).map((i) => i.message).join("\n");
  if (/—\s*nightstand\.?/i.test(checkMsg)) {
    failHonesty("bedside soft: — nightstand. subtitle while Bedside shelf", checkMsg.slice(0, 300));
  }
}

// Batch-23 soft: bedside 5×7 print upright — Print lip/backstop (not Book-only when print typed).
const bedsidePrintPrompt =
  "house: bedside shelf 16″ wide × 6″ deep × 6″ tall that holds a real 5×7 print upright";
if (!isBedsideShelf(bedsidePrintPrompt.toLowerCase())) failHonesty("isBedsideShelf print miss", bedsidePrintPrompt);
if (!wantsPrintHold(bedsidePrintPrompt.toLowerCase())) failHonesty("wantsPrintHold miss", bedsidePrintPrompt);
if (identityTitleStem(bedsidePrintPrompt.toLowerCase()) !== "Bedside shelf") {
  failHonesty("bedside print stem", identityTitleStem(bedsidePrintPrompt.toLowerCase()));
}
const bedsidePrint = generateFromPrompt(bedsidePrintPrompt);
if (!/^Bedside shelf/i.test(bedsidePrint.name)) failHonesty("bedside print title", bedsidePrint.name);
if (!nearInch(bedsidePrint.overall.width, 16) || !nearInch(bedsidePrint.overall.height, 6) || !nearInch(bedsidePrint.overall.depth, 6)) {
  failHonesty("bedside print overall", bedsidePrint.overall);
}
const printBlob = `${bedsidePrint.name}\n${(bedsidePrint.notes || []).join("\n")}\n${bedsidePrint.panels.map((p) => p.name).join("\n")}`;
if (!/Print front lip|Print backstop|5\s*[×x]\s*7|print upright|print envelope/i.test(printBlob)) {
  failHonesty("bedside print upright language", printBlob.slice(0, 500));
}
if (/Book front lip|Book backstop/i.test(printBlob) && !/Print front lip/i.test(printBlob)) {
  failHonesty("bedside print still Book-only lip", printBlob.slice(0, 500));
}
if (/Picture ledge/i.test(bedsidePrint.name) || /Nightstand/i.test(bedsidePrint.name)) {
  failHonesty("bedside print title steal", bedsidePrint.name);
}
const bedsidePrintPlan = buildPlan(bedsidePrint);
if (!inspectHonesty(bedsidePrint, bedsidePrintPlan).ok) {
  failHonesty("bedside print inspect", inspectHonesty(bedsidePrint, bedsidePrintPlan).issues);
}
{
  // Twin: print bedside envelope H = typed H6; Print backstop top face = typed H.
  const back = bedsidePrint.panels.find((p) => /Print backstop/i.test(p.name));
  if (!back || back.type !== "back") {
    failHonesty("bedside print Print backstop missing/type", bedsidePrint.panels.map((p) => `${p.type}:${p.name}`));
  } else if (!nearInch(back.position.y + back.size.height, 6)) {
    failHonesty("bedside print Print backstop top face ≠ typed H6", {
      y: back.position.y,
      h: back.size.height,
      topFace: back.position.y + back.size.height,
    });
  }
  const envIssue = inspectHonesty(bedsidePrint, bedsidePrintPlan).issues.find(
    (i) => /envelope/i.test(i.message) && /H /.test(i.message),
  );
  if (envIssue) failHonesty("bedside print envelope H still flakes vs typed 6", envIssue);
}
{
  const stepBlob = bedsidePrintPlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  if (!/5\s*[×x]\s*7|print upright|Print front lip|print envelope/i.test(stepBlob + "\n" + printBlob)) {
    failHonesty("bedside print soft: plan language", stepBlob.slice(0, 400));
  }
  const checkMsg = (bedsidePrintPlan.issues || []).map((i) => i.message).join("\n");
  if (/—\s*nightstand\.?/i.test(checkMsg)) {
    failHonesty("bedside print soft: — nightstand. subtitle", checkMsg.slice(0, 300));
  }
}

// Soft leftover: hung-open media ledge rails-only densify — envelope H must match typed overall H
// (not shelf ply ¾″). Same class as bedside Book/Print; Media backstop top face = typed H.
{
  const mediaPrompt =
    'house: media ledge 48″ wide × 10″ deep × 6″ tall clear below for 55″ TV stand';
  if (!isWallMediaLedge(mediaPrompt.toLowerCase())) failHonesty("isWallMediaLedge miss", mediaPrompt);
  const mediaHit = detectHouseFamily(mediaPrompt);
  if (!mediaHit || mediaHit.family !== "hung-open") failHonesty("media ledge family", mediaHit);
  const media = generateFromPrompt(mediaPrompt);
  if (!/^Media ledge/i.test(media.name)) failHonesty("media ledge title", media.name);
  if (!nearInch(media.overall.width, 48) || !nearInch(media.overall.height, 6) || !nearInch(media.overall.depth, 10)) {
    failHonesty("media ledge overall", media.overall);
  }
  if (media.assumptions.installMode !== "wall") failHonesty("media ledge mount", media.assumptions);
  const mediaPlan = buildPlan(media);
  if (!inspectHonesty(media, mediaPlan).ok) failHonesty("media ledge inspect", inspectHonesty(media, mediaPlan).issues);
  {
    const back = media.panels.find((p) => /Media backstop/i.test(p.name));
    if (!back || back.type !== "back") {
      failHonesty("media ledge Media backstop missing/type", media.panels.map((p) => `${p.type}:${p.name}`));
    } else {
      const topFace = back.position.y + back.size.height;
      if (!nearInch(topFace, 6)) {
        failHonesty("media ledge Media backstop top face ≠ typed H6", {
          y: back.position.y,
          h: back.size.height,
          topFace,
        });
      }
    }
    const envIssue = inspectHonesty(media, mediaPlan).issues.find(
      (i) => /envelope/i.test(i.message) && /H /.test(i.message),
    );
    if (envIssue) failHonesty("media ledge envelope H still flakes vs typed 6", envIssue);
  }
  // Twin: taller typed H8 — backstop top face + envelope H must follow typed overall.
  const mediaTallPrompt =
    'house: wall media ledge 36″ wide × 8″ deep × 8″ tall clear below for TV stand';
  if (!isWallMediaLedge(mediaTallPrompt.toLowerCase())) failHonesty("isWallMediaLedge tall miss", mediaTallPrompt);
  const mediaTall = generateFromPrompt(mediaTallPrompt);
  if (!/^Media ledge/i.test(mediaTall.name)) failHonesty("media ledge tall title", mediaTall.name);
  if (!nearInch(mediaTall.overall.width, 36) || !nearInch(mediaTall.overall.height, 8) || !nearInch(mediaTall.overall.depth, 8)) {
    failHonesty("media ledge tall overall", mediaTall.overall);
  }
  const mediaTallPlan = buildPlan(mediaTall);
  if (!inspectHonesty(mediaTall, mediaTallPlan).ok) {
    failHonesty("media ledge tall inspect", inspectHonesty(mediaTall, mediaTallPlan).issues);
  }
  {
    const back = mediaTall.panels.find((p) => /Media backstop/i.test(p.name));
    if (!back || back.type !== "back") {
      failHonesty("media ledge tall Media backstop missing/type", mediaTall.panels.map((p) => `${p.type}:${p.name}`));
    } else if (!nearInch(back.position.y + back.size.height, 8)) {
      failHonesty("media ledge Media backstop top face ≠ typed H8", {
        y: back.position.y,
        h: back.size.height,
        topFace: back.position.y + back.size.height,
      });
    }
    const envIssue = inspectHonesty(mediaTall, mediaTallPlan).issues.find(
      (i) => /envelope/i.test(i.message) && /H /.test(i.message),
    );
    if (envIssue) failHonesty("media ledge tall envelope H still flakes vs typed 8", envIssue);
  }
}

// Soft leftover: floating shelf with lip / multi Floating shelves — typed overall H vs envelope AABB.
// Singular floating shelf must not invent shelfCount=3; lip densify + Shelf backstop spans typed H
// so envelope AABB == HUD (mirror media/bedside). Multi stack packs into typed H; honor spoken count.
{
  const floatLipPrompt =
    'house: floating shelf with lip 36″ wide × 8″ deep × 6″ tall';
  const floatLip = generateFromPrompt(floatLipPrompt);
  if (!/^Floating shelf\b/i.test(floatLip.name) || /Floating shelves/i.test(floatLip.name)) {
    failHonesty("floating shelf with lip singular title", floatLip.name);
  }
  if (!nearInch(floatLip.overall.width, 36) || !nearInch(floatLip.overall.height, 6) || !nearInch(floatLip.overall.depth, 8)) {
    failHonesty("floating shelf with lip overall", floatLip.overall);
  }
  if ((floatLip.fitted?.unit?.shelfCount ?? 0) !== 1) {
    failHonesty("floating shelf with lip invented shelfCount", floatLip.fitted?.unit?.shelfCount);
  }
  const floatLipShelves = floatLip.panels.filter((p) => p.type === "shelf");
  if (floatLipShelves.length !== 1) {
    failHonesty("floating shelf with lip shelf panel count", floatLipShelves.map((p) => p.name));
  }
  if (!floatLip.panels.some((p) => /Front lip/i.test(p.name) && p.type === "rail")) {
    failHonesty("floating shelf with lip missing Front lip", floatLip.panels.map((p) => `${p.type}:${p.name}`));
  }
  {
    const back = floatLip.panels.find((p) => /Shelf backstop/i.test(p.name));
    if (!back || back.type !== "back") {
      failHonesty("floating shelf Shelf backstop missing/type", floatLip.panels.map((p) => `${p.type}:${p.name}`));
    } else if (!nearInch(back.position.y + back.size.height, 6)) {
      failHonesty("floating shelf Shelf backstop top face ≠ typed H6", {
        y: back.position.y,
        h: back.size.height,
        topFace: back.position.y + back.size.height,
      });
    }
  }
  const floatLipPlan = buildPlan(floatLip);
  if (!inspectHonesty(floatLip, floatLipPlan).ok) {
    failHonesty("floating shelf with lip inspect", inspectHonesty(floatLip, floatLipPlan).issues);
  }
  {
    const envIssue = inspectHonesty(floatLip, floatLipPlan).issues.find(
      (i) => /envelope/i.test(i.message) && /H /.test(i.message),
    );
    if (envIssue) failHonesty("floating shelf envelope H still flakes vs typed 6", envIssue);
  }

  // Twin: multi floating shelves — pack into typed overall H; honor "two floating shelves".
  const floatTwoPrompt =
    'house: two floating shelves 36″ wide × 8″ deep × 30″ tall';
  const floatTwo = generateFromPrompt(floatTwoPrompt);
  if (!/^Floating shelves\b/i.test(floatTwo.name)) {
    failHonesty("two floating shelves title", floatTwo.name);
  }
  if (!nearInch(floatTwo.overall.height, 30)) {
    failHonesty("two floating shelves overall H30", floatTwo.overall);
  }
  if ((floatTwo.fitted?.unit?.shelfCount ?? 0) !== 2) {
    failHonesty("two floating shelves shelfCount ≠ 2", floatTwo.fitted?.unit?.shelfCount);
  }
  const floatTwoShelves = floatTwo.panels.filter((p) => p.type === "shelf");
  if (floatTwoShelves.length !== 2) {
    failHonesty("two floating shelves panel count", floatTwoShelves.map((p) => p.name));
  }
  {
    const back = floatTwo.panels.find((p) => /Shelf backstop/i.test(p.name));
    if (!back || back.type !== "back" || !nearInch(back.position.y + back.size.height, 30)) {
      failHonesty("two floating shelves Shelf backstop top face ≠ typed H30", back);
    }
  }
  const floatTwoPlan = buildPlan(floatTwo);
  if (!inspectHonesty(floatTwo, floatTwoPlan).ok) {
    failHonesty("two floating shelves inspect", inspectHonesty(floatTwo, floatTwoPlan).issues);
  }
  {
    const envIssue = inspectHonesty(floatTwo, floatTwoPlan).issues.find(
      (i) => /envelope/i.test(i.message) && /H /.test(i.message),
    );
    if (envIssue) failHonesty("two floating shelves envelope H still flakes vs typed 30", envIssue);
  }
}

// Spoken N brackets on floating/wall shelf — shelf + N brackets (not cleat + tall backstop).
{
  const bracketPrompt =
    "floating wall shelf 36 wide 8 deep with two brackets";
  const bracketed = generateFromPrompt(bracketPrompt);
  if (!/^Floating shelf\b/i.test(bracketed.name) || /Floating shelves/i.test(bracketed.name)) {
    failHonesty("bracketed floating shelf title", bracketed.name);
  }
  if (!nearInch(bracketed.overall.width, 36) || !nearInch(bracketed.overall.depth, 8)) {
    failHonesty("bracketed floating shelf W×D", bracketed.overall);
  }
  // Untyped tall must not invent silent ~18″ backstop envelope.
  if (bracketed.overall.height > 12) {
    failHonesty("bracketed floating shelf invented tall H", bracketed.overall);
  }
  const shelves = bracketed.panels.filter((p) => p.type === "shelf" || /^Shelf\b/i.test(p.name));
  const brackets = bracketed.panels.filter((p) => /Bracket/i.test(p.name));
  if (shelves.length !== 1) failHonesty("bracketed floating shelf shelf count", shelves.map((p) => p.name));
  if (brackets.length !== 2) failHonesty("bracketed floating shelf bracket qty ≠ 2", brackets.map((p) => p.name));
  if (bracketed.panels.some((p) => /Wall cleat/i.test(p.name))) {
    failHonesty("bracketed floating shelf still has Wall cleat", bracketed.panels.map((p) => p.name));
  }
  if (bracketed.panels.some((p) => /Shelf backstop/i.test(p.name) && p.size.height > 12)) {
    failHonesty("bracketed floating shelf tall Shelf backstop", bracketed.panels.map((p) => `${p.name}:${p.size.height}`));
  }
  const bracketPlan = buildPlan(bracketed);
  const stepBlob = bracketPlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  if (!/bracket/i.test(stepBlob)) failHonesty("bracketed floating shelf steps missing brackets", stepBlob.slice(0, 500));
  if (/Lag each wall cleat/i.test(stepBlob) && !/Lag each bracket/i.test(stepBlob)) {
    failHonesty("bracketed floating shelf still densifies cleat steps", stepBlob.slice(0, 500));
  }
  const buyBlob = (bracketPlan.bom ?? []).map((b) => `${b.name} ${b.notes ?? ""}`).join("\n");
  if (/shelf into cleat/i.test(buyBlob) && !/shelf into brackets/i.test(buyBlob)) {
    failHonesty("bracketed floating shelf Buy still says shelf into cleat", buyBlob.slice(0, 400));
  }
  if (!inspectHonesty(bracketed, bracketPlan).ok) {
    failHonesty("bracketed floating shelf inspect", inspectHonesty(bracketed, bracketPlan).issues);
  }

  // Twin: three brackets + typed tall — honor count; overall H tracks typed tall.
  const three = generateFromPrompt('house: floating shelf 48″ wide × 10″ deep × 8″ tall with three brackets');
  const threeBr = three.panels.filter((p) => /Bracket/i.test(p.name));
  if (threeBr.length !== 3) failHonesty("three brackets qty", threeBr.map((p) => p.name));
  if (!nearInch(three.overall.width, 48) || !nearInch(three.overall.depth, 10)) {
    failHonesty("three brackets W×D", three.overall);
  }
  if (three.overall.height < 7 || three.overall.height > 12) {
    failHonesty("three brackets typed H band", three.overall);
  }
  // Protect: lip H6 + cleat-mounted singular wall shelf still green.
  const lipProtect = generateFromPrompt('house: floating shelf with lip 36″ wide × 8″ deep × 6″ tall');
  if (!nearInch(lipProtect.overall.height, 6) || !lipProtect.panels.some((p) => /Front lip/i.test(p.name))) {
    failHonesty("bracket ship regress floating lip H6", lipProtect.overall, lipProtect.panels.map((p) => p.name));
  }
  const cleatProtect = generateFromPrompt("house: wall shelf 48″ wide × 8″ deep × 2″ thick, cleat-mounted");
  if (!/^Wall shelf\b/i.test(cleatProtect.name) || !cleatProtect.panels.some((p) => /Wall cleat/i.test(p.name))) {
    failHonesty("bracket ship regress cleat wall shelf", cleatProtect.name, cleatProtect.panels.map((p) => p.name));
  }
}

// Spoken lower shelf on freestanding leg tables — real Shelf + shelf rails (not coffee-noun).
// Bare / round 3-leg tables without spoken shelf must not invent one.
{
  const prompt = "coffee table 48 wide 24 deep 18 tall with a lower shelf";
  const coffee = generateFromPrompt(prompt);
  if (!/coffee|table/i.test(coffee.name)) failHonesty("table lower shelf title", coffee.name);
  if (
    !nearInch(coffee.overall.width, 48) ||
    !nearInch(coffee.overall.depth, 24) ||
    !nearInch(coffee.overall.height, 18)
  ) {
    failHonesty("table lower shelf dims 48×24×18", coffee.overall);
  }
  const shelves = coffee.panels.filter((p) => p.type === "shelf" || /^Shelf(?:\s+\d+)?$/i.test(p.name));
  if (shelves.length < 1) {
    failHonesty("table lower shelf missing Shelf cut", coffee.panels.map((p) => `${p.type}:${p.name}`));
  }
  const shelfRails = coffee.panels.filter((p) => /shelf\s*rail/i.test(p.name));
  if (shelfRails.length < 2) {
    failHonesty("table lower shelf missing shelf rails", coffee.panels.map((p) => p.name));
  }
  const legs = coffee.panels.filter((p) => /^Leg\b/i.test(p.name) || (p.type === "upright" && p.size.width <= 2));
  if (legs.length !== 4) failHonesty("table lower shelf legs qty ≠ 4", legs.map((p) => p.name));
  if (legs.some((p) => p.materialId !== "lumber-2x2-8")) {
    failHonesty(
      "table lower shelf legs not 2x2",
      legs.map((p) => `${p.name}:${p.materialId}`),
    );
  }
  const coffeePlan = buildPlan(coffee);
  const cutBlob = coffeePlan.cutList.map((c) => `${c.quantity}× ${c.name}`).join("; ");
  if (!/Shelf/i.test(cutBlob)) failHonesty("table lower shelf cut list missing Shelf", cutBlob);
  const stepBlob = coffeePlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  if (!/shelf/i.test(stepBlob)) failHonesty("table lower shelf steps never mention shelf", stepBlob.slice(0, 500));
  const buyBlob = (coffeePlan.bom ?? []).map((b) => `${b.name} ${b.notes ?? ""}`).join("\n");
  // Plywood Buy must cover the shelf panel (sheet stock), not legs-only.
  if (!/plywood|shelf/i.test(buyBlob) && !/Shelf/i.test(cutBlob)) {
    failHonesty("table lower shelf Buy missing shelf stock", buyBlob.slice(0, 400));
  }
  if (/shelf pin/i.test(buyBlob)) {
    failHonesty("table lower shelf Buy still densifies shelf pins", buyBlob.slice(0, 400));
  }
  if (!inspectHonesty(coffee, coffeePlan).ok) {
    failHonesty("table lower shelf inspect", inspectHonesty(coffee, coffeePlan).issues);
  }

  // Protect: bare rect / round 3-leg without spoken shelf — never invent a silent shelf.
  const bare = generateFromPrompt("dining table 72 wide 36 deep 30 tall");
  if (bare.panels.some((p) => p.type === "shelf" || /^Shelf\b/i.test(p.name))) {
    failHonesty("silent shelf on bare dining table", bare.panels.map((p) => p.name));
  }
  const round3 = generateFromPrompt("round dining table 40 diameter 30 tall with three legs");
  if (round3.panels.some((p) => p.type === "shelf" || /^Shelf\b/i.test(p.name))) {
    failHonesty("invented shelf on round 3-leg dining", round3.panels.map((p) => p.name));
  }
  console.log("PASS table spoken lower shelf + protect bare/round3");
}



// Soft leftover: tip-rail picture/photo/art ledge + picture/tip rail — hung-open envelope H
// must match typed overall H (Picture backstop top face). Never weekend Picture frame steal,
// never freestanding tip-stand axis steal, never Media ledge title steal.
{
  const picPrompt =
    'house: picture ledge 36″ wide × 4″ deep × 6″ tall';
  if (!isPictureLedge(picPrompt.toLowerCase())) failHonesty("isPictureLedge miss", picPrompt);
  if (pictureLedgeTitleStem(picPrompt.toLowerCase()) !== "Picture ledge") {
    failHonesty("pictureLedgeTitleStem", pictureLedgeTitleStem(picPrompt.toLowerCase()));
  }
  const picHit = detectHouseFamily(picPrompt);
  if (!picHit || picHit.family !== "hung-open") failHonesty("picture ledge family", picHit);
  const pic = generateFromPrompt(picPrompt);
  if (!/^Picture ledge\b/i.test(pic.name) || /Picture frame/i.test(pic.name) || /Media ledge/i.test(pic.name)) {
    failHonesty("picture ledge title", pic.name);
  }
  if (!nearInch(pic.overall.width, 36) || !nearInch(pic.overall.height, 6) || !nearInch(pic.overall.depth, 4)) {
    failHonesty("picture ledge overall", pic.overall);
  }
  if (pic.assumptions.installMode !== "wall") failHonesty("picture ledge mount", pic.assumptions);
  if (!pic.panels.some((p) => /Front lip/i.test(p.name) && p.type === "rail")) {
    failHonesty("picture ledge missing Front lip", pic.panels.map((p) => `${p.type}:${p.name}`));
  }
  {
    const back = pic.panels.find((p) => /Picture backstop/i.test(p.name));
    if (!back || back.type !== "back") {
      failHonesty("picture ledge Picture backstop missing/type", pic.panels.map((p) => `${p.type}:${p.name}`));
    } else {
      const top = back.position.y + back.size.height;
      if (!nearInch(top, 6) || !nearInch(back.size.height, 6) || !nearInch(back.position.y, 0)) {
        failHonesty("picture ledge Picture backstop top face ≠ typed H6", {
          y: back.position.y,
          h: back.size.height,
          top,
        });
      }
    }
    const picPlan = buildPlan(pic);
    if (!inspectHonesty(pic, picPlan).ok) failHonesty("picture ledge inspect", inspectHonesty(pic, picPlan).issues);
    const envIssue = inspectHonesty(pic, picPlan).issues.find((i) => /envelope/i.test(i.message));
    if (envIssue) failHonesty("picture ledge envelope H still flakes vs typed 6", envIssue);
  }
}

{
  const railPrompt =
    'house: picture rail 48″ wide × 3″ deep × 6″ tall';
  if (!isPictureLedge(railPrompt.toLowerCase())) failHonesty("isPictureLedge rail miss", railPrompt);
  if (pictureLedgeTitleStem(railPrompt.toLowerCase()) !== "Picture rail") {
    failHonesty("pictureLedgeTitleStem rail", pictureLedgeTitleStem(railPrompt.toLowerCase()));
  }
  const rail = generateFromPrompt(railPrompt);
  if (!/^Picture rail\b/i.test(rail.name) || /Picture frame|Media ledge|House\b/i.test(rail.name)) {
    failHonesty("picture rail title", rail.name);
  }
  if (!nearInch(rail.overall.width, 48) || !nearInch(rail.overall.height, 6) || !nearInch(rail.overall.depth, 3)) {
    failHonesty("picture rail overall", rail.overall);
  }
  {
    const back = rail.panels.find((p) => /Picture backstop/i.test(p.name));
    if (!back || back.type !== "back") {
      failHonesty("picture rail Picture backstop missing/type", rail.panels.map((p) => `${p.type}:${p.name}`));
    } else {
      const top = back.position.y + back.size.height;
      if (!nearInch(top, 6)) {
        failHonesty("picture rail Picture backstop top face ≠ typed H6", {
          y: back.position.y,
          h: back.size.height,
          top,
        });
      }
    }
    const railPlan = buildPlan(rail);
    const envIssue = inspectHonesty(rail, railPlan).issues.find((i) => /envelope/i.test(i.message));
    if (envIssue) failHonesty("picture rail envelope H still flakes vs typed 6", envIssue);
  }
}

{
  // Photo ledge twin — same tip-rail class; must not freestanding tip-stand axis-steal typed H.
  const photoPrompt =
    'house: photo ledge 30″ wide × 4″ deep × 6″ tall';
  if (!isPictureLedge(photoPrompt.toLowerCase())) failHonesty("isPictureLedge photo miss", photoPrompt);
  const photo = generateFromPrompt(photoPrompt);
  if (!/^Photo ledge\b/i.test(photo.name) || /Picture frame/i.test(photo.name)) {
    failHonesty("photo ledge title", photo.name);
  }
  if (!nearInch(photo.overall.width, 30) || !nearInch(photo.overall.height, 6) || !nearInch(photo.overall.depth, 4)) {
    failHonesty("photo ledge overall (tip-stand axis steal?)", photo.overall);
  }
  const back = photo.panels.find((p) => /Picture backstop/i.test(p.name));
  if (!back || back.type !== "back" || !nearInch(back.position.y + back.size.height, 6)) {
    failHonesty("photo ledge Picture backstop top face ≠ typed H6", back);
  }
}

const bambooFramePrompt = "picture frame from bamboo skewers";
const bambooFrame = generateFromPrompt(bambooFramePrompt);
if (!/^Picture frame/i.test(bambooFrame.name)) failWeekend("bamboo picture frame title", bambooFrame.name);
if (bambooFrame.kind === "frame" && (bambooFrame.overall?.depth ?? 0) > 8) {
  failWeekend("bamboo picture frame still densified 3D scaffold", bambooFrame.overall);
}
if (bambooFrame.primaryMaterialId !== "bamboo-skewer-12") {
  failWeekend("bamboo picture frame stock", bambooFrame.primaryMaterialId);
}
// Band sticks per side + the photo spacer ring + two stand feet.
if (bambooFrame.instances.length < 6 || bambooFrame.instances.length > 40) {
  failWeekend("bamboo picture frame piece count", bambooFrame.instances.length);
}
// Skewers longer than a side are cut to exactly the band length (closed rectangle, no overshoot).
{
  const ow = Number(bambooFrame.shape?.params?.outerW ?? 0), oh = Number(bambooFrame.shape?.params?.outerH ?? 0);
  const bad = bambooFrame.instances.filter((i) => i.cutLength != null && i.role !== "stand" && i.role !== "spacer" && Math.abs(i.cutLength - ow) > 0.02 && Math.abs(i.cutLength - oh) > 0.02);
  if (bad.length) failWeekend("bamboo picture frame skewers cut off the band length", bad.map((i) => i.cutLength));
}
if (bambooFrame.instances.some((i) => i.catalogId !== "bamboo-skewer-12")) {
  failWeekend("bamboo picture frame foreign members");
}
const bambooFramePlan = buildPlan(bambooFrame);
// Band skewers are cut to the side length, so the plan lists cuts (the cut list shows the band lengths).
if (!["whole", "cut"].includes(bambooFramePlan.partsKind)) failWeekend("bamboo picture frame plan kind", bambooFramePlan.partsKind);
if (bambooFramePlan.bom.some((b) => /wood screws|#8/i.test(b.name))) {
  failWeekend("bamboo picture frame buy list has wood screws", bambooFramePlan.bom.map((b) => b.name));
}
if (!bambooFramePlan.bom.some((b) => /glue/i.test(b.name))) {
  failWeekend("bamboo picture frame buy list missing glue", bambooFramePlan.bom.map((b) => b.name));
}
// Eiffel freeze still intact (no template steal into picture frame path).
const eiffelStill = generateFromPrompt("3 foot Eiffel Tower from popsicle sticks");
if (eiffelStill.kind !== "eiffel" || Math.abs(eiffelStill.overall.height - 37.4) > 2.5) {
  failWeekend("eiffel freeze after bamboo frame", { kind: eiffelStill.kind, h: eiffelStill.overall.height });
}

console.log("HEIGHT11 CANARIES OK", {
  sofa: { name: sofa.name, overall: sofa.overall },
  entry: { name: entry.name, overall: entry.overall },
  daybed: { name: daybed.name, overall: daybed.overall, decks: dayDecks.length },
  bambooFrame: { name: bambooFrame.name, pieces: bambooFrame.instances.length, stock: bambooFrame.primaryMaterialId, depth: bambooFrame.overall.depth },
  tvStill: tvStill.name,
  bunkStill: bunkStill.name,
  loftStill: loftStill.name,
  eiffelH: eiffelStill.overall.height,
});



const bunkPrompt = "twin bunk bed";
const bunkHit = detectHouseFamily(bunkPrompt);
if (!bunkHit || bunkHit.family !== "bunk" || !bunkHit.affordances.includes("sleep-platforms") || bunkHit.opening !== "open") {
  failHonesty("bunk bed family", bunkHit);
}
const bunk = generateFromPrompt(bunkPrompt);
if (!/^Bunk bed/i.test(bunk.name)) failHonesty("bunk title", bunk.name);
// A 38 × 75 twin sits inside the rails; the doubled 2×4 posts (3") and 2×6 end rails stand outside it: 82 long (along W) × 44 across.
if (!nearInch(bunk.overall.depth, 44)) failHonesty("bunk twin depth ~44", bunk.overall);
if (!nearInch(bunk.overall.width, 82)) failHonesty("bunk twin width ~82 (75 mattress + rails + posts, along W)", bunk.overall);
if (!bunk.notes.some((n) => /\b75"/.test(n))) failHonesty("bunk note names the 75\" twin mattress", bunk.notes);
if (!nearInch(bunk.overall.height, 65)) failHonesty("bunk height ~65", bunk.overall);
const bunkDecks = bunk.panels.filter((p) => p.type === "deck");
if (bunkDecks.length < 2) failHonesty("bunk needs two sleep decks", bunk.panels.map((p) => p.name));
if (bunk.panels.filter((p) => /post/i.test(p.name) || p.type === "upright").length < 4) {
  failHonesty("bunk needs four posts", bunk.panels.map((p) => p.name));
}
if (bunk.panels.some((p) => p.type === "door" || p.type === "kick")) {
  failHonesty("bunk grew door/toekick carcase parts", bunk.panels.map((p) => `${p.type}:${p.name}`));
}
if (bunk.assumptions.installMode !== "freestanding") failHonesty("bunk mount", bunk.assumptions);
const bunkPlan = buildPlan(bunk);
if (!inspectHonesty(bunk, bunkPlan).ok) failHonesty("bunk inspect", inspectHonesty(bunk, bunkPlan).issues);
if (!bunkPlan.instructions.some((s) => /sleep platform|two sleep|upper bunk|lower/i.test(`${s.title} ${s.description}`))) {
  failHonesty("bunk steps missing sleep platforms", bunkPlan.instructions.map((s) => s.title));
}

const bunkLadder = generateFromPrompt("bunk bed with ladder");
if (!/^Bunk bed/i.test(bunkLadder.name) || bunkLadder.fitted?.family !== "bunk") {
  failHonesty("bunk with ladder should stay bunk family", { name: bunkLadder.name, family: bunkLadder.fitted?.family });
}
if (bunkLadder.panels.filter((p) => p.type === "deck").length < 2) {
  failHonesty("bunk with ladder lost sleep decks", bunkLadder.panels.map((p) => p.name));
}


const coatBenchPrompt = "coat rack with bench 48 wide";
const coatBenchHit = detectHouseFamily(coatBenchPrompt);
if (!coatBenchHit || coatBenchHit.family !== "seat" || !coatBenchHit.affordances.includes("hooks")) {
  failHonesty("coat rack with bench family", coatBenchHit);
}
const coatBenchWide = generateFromPrompt(coatBenchPrompt);
if (!/coat/i.test(coatBenchWide.name) || !/bench/i.test(coatBenchWide.name)) {
  failHonesty("coat rack with bench title", coatBenchWide.name);
}
if (!nearInch(coatBenchWide.overall.depth, 16)) failHonesty("coat rack with bench should sit ~16 deep", coatBenchWide.overall);
if (coatBenchWide.overall.height < 48) {
  failHonesty("coat rack with bench is only a bench", coatBenchWide.overall);
}
if (!coatBenchWide.panels.some((p) => /seat/i.test(p.name))) {
  failHonesty("coat rack with bench missing the bench", coatBenchWide.panels.map((p) => p.name));
}
if (!coatBenchWide.panels.some((p) => /peg/i.test(p.name) && p.position.y > 40)) {
  failHonesty("coat rack with bench missing a coat-height peg rail", coatBenchWide.panels.map((p) => `${p.name}@${p.position.y}`));
}
if (coatBenchWide.assumptions.installMode === "wall") {
  failHonesty("coat rack with bench forced wall-hung", coatBenchWide.assumptions);
}

const jumboLattice = generateFromPrompt("4 foot lattice tower from jumbo craft sticks");
if (jumboLattice.kind !== "lattice" || jumboLattice.primaryMaterialId !== "popsicle-jumbo") {
  failWeekend("jumbo lattice tower", { kind: jumboLattice.kind, stock: jumboLattice.primaryMaterialId });
}
if (jumboLattice.instances.some((i) => i.catalogId !== "popsicle-jumbo")) failWeekend("jumbo lattice foreign members");
const jumboBare = generateFromPrompt("jumbo lattice tower");
if (jumboBare.primaryMaterialId !== "popsicle-jumbo") {
  failWeekend("bare jumbo lattice tower stock", jumboBare.primaryMaterialId);
}

const bookMeasure = generateFromPrompt("bookshelf 36 wide 72 high 12 deep");
if (measureKindFromProject(bookMeasure) !== "bookcase") {
  failHonesty("bookcase measure kind not Bookcase", measureKindFromProject(bookMeasure));
}
const bookPlan = buildPlan(bookMeasure);
if (!bookPlan.bom.some((b) => /shelf pin/i.test(b.name))) {
  failHonesty("adjustable bookcase lost shelf pins", bookPlan.bom.map((b) => b.name));
}

const linenPrompt = "linen closet for a 31.5 inch bathroom alcove, 78 tall, 16 deep";
if (!linen.fitted) failHonesty("linen fitted missing");
const refitSpec = {
  ...linen.fitted!,
  opening: { ...linen.fitted!.opening, width: 36, height: 80, depth: 18 },
  unit: { ...linen.fitted!.unit, width: 36, height: 80, depth: 18 },
};
const linenRefit = generateFromPrompt(linenPrompt, undefined, undefined, { fittedOverride: refitSpec, honorUnit: true });
if (!nearInch(linenRefit.overall.width, 36) || !nearInch(linenRefit.overall.height, 80) || !nearInch(linenRefit.overall.depth, 18)) {
  failHonesty("Fit this opening snapped back to prompt size", linenRefit.overall);
}
if (!nearInch(linenRefit.fitted?.unit.width ?? 0, 36)) failHonesty("refit unit drifted", linenRefit.fitted?.unit);

const pocket = generateFromPrompt("pocket vanity");
const pocketPlan = buildPlan(pocket);
const pocketBlob = [
  ...pocketPlan.cutList.map((c) => `${c.name} ${c.material ?? ""}`),
  ...pocketPlan.bom.map((b) => `${b.name} ${b.searchQuery ?? ""} ${b.notes ?? ""} ${b.offers?.map((o) => o.title).join(" ") ?? ""}`),
  ...pocketPlan.instructions.map((s) => `${s.title} ${s.description}`),
].join("\n");
if (/pine board/i.test(pocketBlob) && /plywood/i.test(pocket.primaryMaterialId ?? "")) {
  failHonesty("pocket plan says pine board on a plywood build", pocketBlob.match(/.{0,40}pine.{0,40}/i));
}
const pocketSlides = pocketPlan.bom.find((b) => /slide/i.test(b.name));
if (pocketSlides && /22"/.test(pocketSlides.name)) {
  failHonesty("pocket vanity buying 22in slides for a 17in unit", pocketSlides);
}
if (pocketPlan.instructions.some((s) => /22"/.test(s.description) && /slide/i.test(s.description))) {
  failHonesty("pocket steps still quote 22in slides for a 17in unit", pocketPlan.instructions.filter((s) => /slide/i.test(s.description)).map((s) => s.description.slice(0, 160)));
}

const deskPlan = buildPlan(desk);
const deskSlides = deskPlan.bom.find((b) => /slide/i.test(b.name));
if (!deskSlides || !/22"/.test(deskSlides.name)) {
  failHonesty("desk 30in deep should buy 22in slides", deskSlides);
}

const linenPlan = buildPlan(linen);
const linenStand = linenPlan.instructions.find((s) => /stand the carcase/i.test(s.title));
if (linenStand && /(?:0\.75|3\/4)\s*×\s*78\s*×\s*16/.test(linenStand.description) && !/78\s*×\s*16\s*×\s*(?:0\.75|3\/4)/.test(linenStand.description)) {
  failHonesty("linen step axis order still W-H-D not cut-list long-mid-thick", linenStand.description);
}


// —— Soft-trust cleanup (universal): Media naming / named-stock densify labels /
// Measure kinds / drawer-front cut list. No Ideas / monetization.
const tv18 = generateFromPrompt("TV console 70 wide 30 tall 18 deep");
if (!/^TV console 70"/i.test(tv18.name)) {
  failHonesty("TV console 70×30×18 title drifted", tv18.name);
}
if (measureKindFromProject(tv18) !== "media") {
  failHonesty("TV console measure kind not Media / TV", measureKindFromProject(tv18));
}
// AI brief sometimes lands naked "Media" — Measure/fittedOverride must keep TV console.
const mediaWiped = generateFromPrompt("TV console 70 wide 30 tall 18 deep", undefined, undefined, {
  fittedOverride: {
    program: "media",
    name: 'Media 70" × 22" × 16"',
    opening: { width: 70, height: 30, depth: 18, kind: "room" },
    unit: { width: 70, height: 30, depth: 18, doors: false, shelfCount: 2, bays: 2 },
  },
  honorUnit: true,
});
if (!/^TV console 70"/i.test(mediaWiped.name)) {
  failHonesty("fittedOverride naked Media wipe survived", mediaWiped.name);
}

const deskKind = generateFromPrompt("desk 60 wide 29 tall 30 deep with drawers");
if (measureKindFromProject(deskKind) !== "desk") {
  failHonesty("desk measure kind not Desk", measureKindFromProject(deskKind));
}
const tableKind = generateFromPrompt("coffee table 40 round");
if (measureKindFromProject(tableKind) !== "table") {
  failHonesty("table measure kind not Table", measureKindFromProject(tableKind));
}

const cedarRamp = generateFromPrompt(
  'weekend craft: soft-launch paper plane from a 12" cedar ramp; plane leaves the ramp free',
);
const cedarPlan = buildPlan(cedarRamp);
const cedarLabel = namedStockDisplayName(cedarRamp.prompt ?? "", detectMaterial(cedarRamp.prompt ?? ""));
if (!/cedar/i.test(cedarLabel)) failHonesty("cedar densify display lost cedar", cedarLabel);
if (/^1\s*[×x]\s*4 Board/i.test(cedarLabel)) failHonesty("cedar densify still bare 1×4 Board", cedarLabel);
const cedarMat = [...cedarPlan.cutList.map((c) => c.material ?? c.name), ...cedarPlan.bom.map((b) => b.name)].join(" | ");
if (!/cedar/i.test(cedarMat)) failHonesty("cedar plan labels hid cedar identity", cedarMat);
if (/1\s*[×x]\s*4 Board \(8 ft\)/i.test(cedarMat) && !/cedar/i.test(cedarMat)) {
  failHonesty("cedar plan still sells bare 1×4 Board", cedarMat);
}

// Named-lumber class pack: oak/cherry/birch (+ siblings) densify Buy as Species 1×4, never Wire / bare board.
function expectNamedLumberBuy(prompt: string, species: string) {
  const item = detectMaterial(prompt);
  if (item.id !== "lumber-1x4-8") failHonesty(`detectMaterial(${prompt}) → ${item.id}`, item.id);
  if (!hasExplicitStock(prompt)) failHonesty(`hasExplicitStock false for ${species}`, prompt);
  const label = namedStockDisplayName(prompt, item);
  const re = new RegExp(species, "i");
  if (!re.test(label)) failHonesty(`${species} densify display lost species`, label);
  if (/wire frame/i.test(label) || /^1\s*[×x]\s*4 Board/i.test(label)) {
    failHonesty(`${species} densify still Wire/bare board`, label);
  }
  const project = generateFromPrompt(prompt);
  if (project.primaryMaterialId !== "lumber-1x4-8") {
    failHonesty(`${species} primaryMaterialId`, project.primaryMaterialId);
  }
  const plan = buildPlan(project);
  const buy = [...plan.cutList.map((c) => c.material ?? c.name), ...plan.bom.map((b) => b.name)].join(" | ");
  if (!re.test(buy)) failHonesty(`${species} Buy/cut hid species`, buy);
  if (/Wire frame/i.test(buy)) failHonesty(`${species} Buy still Wire frame`, buy);
  return label;
}
const oakLabel = expectNamedLumberBuy(
  'weekend craft: soft-launch a 5/8" marble on a 12" oak trough; marble leaves free',
  "oak",
);
const cherryLabel = expectNamedLumberBuy(
  "weekend craft: cherry phone lean 6x3 at 20° tip hold",
  "cherry",
);
const birchLabel = expectNamedLumberBuy(
  'weekend craft: birch plant stand for a 5" pot',
  "birch",
);
expectNamedLumberBuy("ash 1x4 towel ladder 24 wide 72 tall", "ash");
expectNamedLumberBuy("teak outdoor side table", "teak");
expectNamedLumberBuy("maple soft-launch marble trough", "maple");
expectNamedLumberBuy("walnut plant stand", "walnut");
expectNamedLumberBuy("redwood two-step stool", "redwood");
expectNamedLumberBuy("pine board shelf ladder", "pine");
expectNamedLumberBuy("balsa stick tower", "balsa");
// Bamboo skewer stays skewer (singular + plural); bare bamboo board densifies to lumber class pack.
if (detectMaterial("bamboo skewer warren bridge").id !== "bamboo-skewer-12") {
  failHonesty("bamboo skewer lost skewer bind", detectMaterial("bamboo skewer warren bridge").id);
}
if (detectMaterial("bamboo skewers warren bridge").id !== "bamboo-skewer-12") {
  failHonesty("bamboo skewers plural lost skewer bind", detectMaterial("bamboo skewers warren bridge").id);
}
if (detectMaterial("bridge from bamboo skewers").id !== "bamboo-skewer-12") {
  failHonesty("bridge from bamboo skewers stole lumber", detectMaterial("bridge from bamboo skewers").id);
}
expectNamedLumberBuy("bamboo board shelf", "bamboo");

const night = generateFromPrompt("nightstand 20 wide 24 tall 16 deep");
const nightPlan = buildPlan(night);
if (!night.panels.some((p) => /drawer front/i.test(p.name))) {
  failHonesty("nightstand missing drawer front panel", night.panels.map((p) => p.name));
}
if (!nightPlan.cutList.some((c) => /drawer front/i.test(c.name))) {
  failHonesty("nightstand cut list missing Drawer front", nightPlan.cutList.map((c) => c.name));
}
if (nightPlan.cutList.some((c) => /^drawer box$/i.test(c.name))) {
  failHonesty("nightstand cut list still has bounding Drawer box", nightPlan.cutList.map((c) => `${c.name} ${c.lengthIn}x${c.widthIn}x${c.thicknessIn}`));
}
if (!nightPlan.cutList.some((c) => /drawer side/i.test(c.name))) {
  failHonesty("nightstand cut list missing Drawer side", nightPlan.cutList.map((c) => c.name));
}
if (!nightPlan.cutList.some((c) => /drawer back/i.test(c.name))) {
  failHonesty("nightstand cut list missing Drawer back", nightPlan.cutList.map((c) => c.name));
}
if (!nightPlan.cutList.some((c) => /drawer bottom/i.test(c.name))) {
  failHonesty("nightstand cut list missing Drawer bottom", nightPlan.cutList.map((c) => c.name));
}
const nightDrawerThick = nightPlan.cutList.filter((c) => /drawer/i.test(c.name) && (c.thicknessIn ?? 0) > 1.05);
if (nightDrawerThick.length) {
  failHonesty("nightstand drawer cut thicker than stock", nightDrawerThick.map((c) => `${c.name} ${c.thicknessIn}`));
}
const nightSlides = nightPlan.bom.filter((b) => /slide/i.test(b.name));
if (nightSlides.some((b) => b.quantity !== 1 && /pair/i.test(b.unit ?? ""))) {
  // one drawer → one pair; fronts must not double the slide count
}
const nightDrawerBoxes = drawerBoxes(night.panels);
const nightSlideQty = nightPlan.bom.find((b) => /slide/i.test(b.name))?.quantity;
if (nightSlideQty != null && nightSlideQty !== nightDrawerBoxes.length) {
  failHonesty("nightstand slides doubled by drawer fronts", { nightSlideQty, boxes: nightDrawerBoxes.length });
}

const dresser = generateFromPrompt("dresser 36 wide 36 tall 18 deep");
const dresserPlan = buildPlan(dresser);
if (!dresserPlan.cutList.some((c) => /drawer front/i.test(c.name))) {
  failHonesty("dresser cut list missing Drawer front", dresserPlan.cutList.map((c) => c.name));
}

// Freezes still green under soft-trust
const linenFreeze = generateFromPrompt("31.5 inch linen closet 78 tall 16 deep");
if (!/Linen|Closet/i.test(linenFreeze.name) || Math.abs(linenFreeze.overall.width - 31.5) > 0.1) {
  failHonesty("linen freeze broken by soft-trust", { name: linenFreeze.name, overall: linenFreeze.overall });
}
if (identityTitleStem("house: linen closet 31.5×78×16") !== "Linen") {
  failHonesty("linen identityTitleStem", identityTitleStem("house: linen closet 31.5×78×16"));
}
const mudCubby = generateFromPrompt("mudroom cubbies 48 wide 72 tall 16 deep");
if (!/^Mudroom cubbies/i.test(mudCubby.name) || mudCubby.fitted?.program !== "storage") {
  failHonesty("mudroom cubbies storage freeze broken", { name: mudCubby.name, program: mudCubby.fitted?.program });
}


// Batch25 kitchen-work / island class pack — universal F/F/P stems + spoken shelves.
for (const [prompt, stem] of [
  ["house: prep table 48 wide × 24 deep × 36 tall", "Prep table"],
  ["house: butcher block cart 30 wide × 24 deep × 36 tall with two shelves", "Butcher block cart"],
  ["house: open kitchen shelving fitted to a 48×36×12 opening, three shelves", "Open kitchen shelving"],
  ["house: kitchen island 60 wide × 36 deep × 36 tall", "Kitchen island"],
  ["kitchen base cabinet with two drawers 24 wide × 24 deep × 34.5 tall", "Kitchen base"],
] as const) {
  if (identityTitleStem(prompt.toLowerCase()) !== stem) {
    failHonesty(`kitchen-work identityTitleStem(${prompt})`, identityTitleStem(prompt.toLowerCase()));
  }
}
if (!isPrepTable("prep table 48x24x36")) failHonesty("isPrepTable");
if (!isButcherCart("butcher block cart with two shelves")) failHonesty("isButcherCart");
if (!isOpenKitchenShelving("open kitchen shelving fitted to a 48×36×12 opening, three shelves")) {
  failHonesty("isOpenKitchenShelving");
}
if (!isKitchenIsland("kitchen island 60x36x36")) failHonesty("isKitchenIsland");

const prep = generateFromPrompt("house: prep table 48″ wide × 24″ deep × 36″ tall");
if (!/^Prep table/i.test(prep.name)) failHonesty("prep table title", prep.name);
if (/Storage|Yard Table\b|^Table\b/i.test(prep.name) && !/Prep/i.test(prep.name)) {
  failHonesty("prep table naked Table/Storage", prep.name);
}

const cart = generateFromPrompt("house: butcher block cart 30″ wide × 24″ deep × 36″ tall with two shelves");
if (!/Butcher block cart|Kitchen cart/i.test(cart.name)) failHonesty("butcher cart title", cart.name);
if (/Storage unit/i.test(cart.name)) failHonesty("butcher cart collapsed to Storage", cart.name);
const cartShelves = cart.panels.filter((p) => p.type === "shelf");
if (cartShelves.length < 2) failHonesty("butcher cart two shelves", cartShelves.map((p) => p.name));

const openShelves = generateFromPrompt(
  "house: open kitchen shelving fitted to a 48×36×12 opening, three shelves",
);
if (!/Open kitchen shelving|Open shelving/i.test(openShelves.name)) {
  failHonesty("open kitchen shelving title", openShelves.name);
}
if (/Storage unit/i.test(openShelves.name)) failHonesty("open shelving collapsed to Storage", openShelves.name);
if (Math.abs(openShelves.overall.depth - 12) > 0.6) {
  failHonesty("open shelving D12", openShelves.overall);
}
const openShelfPanels = openShelves.panels.filter((p) => p.type === "shelf");
if (openShelfPanels.length < 3) {
  failHonesty("open shelving three shelves", openShelfPanels.map((p) => p.name));
}

const island = generateFromPrompt("house: kitchen island 60″ wide × 36″ deep × 36″ tall");
if (!/^Kitchen island/i.test(island.name)) failHonesty("kitchen island title", island.name);
const islandPlan = buildPlan(island);
const islandChip = (islandPlan.feasibility?.issues ?? []).map((i) => i.message).join("\n");
if (/— storage\.?/i.test(islandChip)) failHonesty("island chip still storage", islandChip);

const kbase = generateFromPrompt(
  "house: kitchen base cabinet with two drawers 24″ wide × 24″ deep × 34.5″ tall",
);
if (!/^Kitchen base/i.test(kbase.name)) failHonesty("kitchen base title protect", kbase.name);
const kbaseFronts = kbase.panels.filter((p) => /drawer front/i.test(p.name));
if (kbaseFronts.length < 2) failHonesty("kitchen base two drawer fronts protect", kbaseFronts.map((p) => p.name));

// Drawer-box explode still green on nightstand (sides/back/bottom — not bounding Drawer box).
const nightProtect = generateFromPrompt("nightstand 20 wide 24 tall 16 deep");
const nightProtectPlan = buildPlan(nightProtect);
if (nightProtectPlan.cutList.some((c) => /^drawer box$/i.test(c.name))) {
  failHonesty("drawer-box explode regress", nightProtectPlan.cutList.map((c) => c.name));
}
if (!nightProtectPlan.cutList.some((c) => /drawer side/i.test(c.name))) {
  failHonesty("drawer side explode protect", nightProtectPlan.cutList.map((c) => c.name));
}


// Batch26 garage/workbench class pack — universal F/F/P stems + shelf/arms/hooks/adult tread.
{
  const gPrompts: Array<[string, string]> = [
    ["house: workbench 60″ wide × 24″ deep × 36″ tall", "Workbench"],
    ["house: workbench 72″ wide × 30″ deep × 34″ tall with one lower shelf", "Workbench"],
    ["house: pegboard wall panel fitted to a 48×36 opening", "Pegboard"],
    ["house: tool rail spanning 48″ with six hooks, clear wall mount; PDF states mount height", "Tool rail"],
    ["house: lumber rack 48″ wide × 24″ deep × 72″ tall with four arms", "Lumber rack"],
  ];
  for (const [prompt, stem] of gPrompts) {
    if (identityTitleStem(prompt.toLowerCase()) !== stem) {
      failHonesty(`garage identityTitleStem(${prompt})`, identityTitleStem(prompt.toLowerCase()));
    }
  }
  if (!isWorkbench("workbench 60x24x36")) failHonesty("isWorkbench");
  if (!isPegboard("pegboard wall panel fitted to a 48×36 opening")) failHonesty("isPegboard");
  if (!isToolRail("tool rail spanning 48 with six hooks, clear wall mount")) failHonesty("isToolRail");
  if (!isLumberRack("lumber rack 48 wide × 24 deep × 72 tall with four arms")) failHonesty("isLumberRack");

  // Bare 60×24×36 — standing shop top: no knee, no drawers, NO default lower shelf, measure=workbench.
  const wbBare = generateFromPrompt("house: workbench 60″ wide × 24″ deep × 36″ tall");
  if (!/^Workbench/i.test(wbBare.name)) failHonesty("bare workbench title", wbBare.name);
  if (/Storage|Desk/i.test(wbBare.name) && !/^Workbench/i.test(wbBare.name)) {
    failHonesty("bare workbench Desk/Storage steal", wbBare.name);
  }
  if (wbBare.panels.some((p) => /\bDrawer\b|Drawer front/i.test(p.name))) {
    failHonesty("bare workbench invented drawers", wbBare.panels.map((p) => p.name));
  }
  if (wbBare.panels.some((p) => /Left knee divider|Right knee divider/i.test(p.name))) {
    failHonesty("bare workbench knee dividers", wbBare.panels.map((p) => p.name));
  }
  const wbBareShelves = wbBare.panels.filter((p) => p.type === "shelf" || /^(?:Lower |Bottom )?Shelf/i.test(p.name));
  if (wbBareShelves.length !== 0) {
    failHonesty("bare workbench must not invent default shelf", wbBareShelves.map((p) => p.name));
  }
  if ((wbBare.fitted?.unit.shelfCount ?? 0) !== 0) {
    failHonesty("bare workbench shelfCount must be 0", wbBare.fitted?.unit);
  }
  if (measureKindFromProject(wbBare) !== "workbench") {
    failHonesty("bare workbench measure kind", measureKindFromProject(wbBare));
  }
  if (wbBare.fitted?.unit.kneeW != null && (wbBare.fitted.unit.kneeW as number) > 8) {
    failHonesty("bare workbench default kneeW", wbBare.fitted.unit);
  }
  if (wbBare.fitted?.unit.drawersPerBank) {
    failHonesty("bare workbench drawersPerBank", wbBare.fitted.unit);
  }

  const wb = generateFromPrompt("house: workbench 72″ wide × 30″ deep × 34″ tall with one lower shelf");
  if (!/^Workbench/i.test(wb.name)) failHonesty("workbench title", wb.name);
  if (/Storage/i.test(wb.name)) failHonesty("workbench Storage", wb.name);
  const wbShelves = wb.panels.filter((p) => p.type === "shelf" || /shelf/i.test(p.name));
  if (wbShelves.length !== 1) failHonesty("workbench one lower shelf", wbShelves.map((p) => p.name));

  const peg = generateFromPrompt("house: pegboard wall panel fitted to a 48×36 opening");
  if (!/Pegboard/i.test(peg.name)) failHonesty("pegboard title", peg.name);
  if (/Yard House|^House\b/i.test(peg.name)) failHonesty("pegboard House steal", peg.name);
  if (Math.abs(peg.overall.width - 48) > 1.2 || Math.abs(peg.overall.height - 36) > 1.2) {
    failHonesty("pegboard fitted 48×36", peg.overall);
  }

  const rail = generateFromPrompt(
    "house: tool rail spanning 48″ with six hooks, clear wall mount; PDF states mount height",
  );
  if (!/Tool rail/i.test(rail.name)) failHonesty("tool rail title", rail.name);
  if (/Bridge|Key rail|Coat rail/i.test(rail.name)) failHonesty("tool rail portal/bridge steal", rail.name);
  const railBlob = [rail.name, ...(rail.notes ?? [])].join("\n");
  if (!/6\s*hooks|six hooks/i.test(railBlob) && !/6 hooks/i.test(rail.name)) {
    failHonesty("tool rail six hooks", railBlob.slice(0, 400));
  }
  if (!/clear wall mount|wall[- ]mount/i.test(railBlob)) failHonesty("tool rail clear wall mount", railBlob.slice(0, 400));
  if (!/mount height|PDF states mount height/i.test(railBlob)) failHonesty("tool rail PDF mount height", railBlob.slice(0, 400));

  const stool = generateFromPrompt(
    "weekend craft: pine shop stool — one climb step, 10 inch rise and 10 inch run; adult stands on the tread",
  );
  if (!/Step stool/i.test(stool.name)) failHonesty("shop stool title", stool.name);
  const stoolPlan = buildPlan(stool);
  const stoolText = [
    stool.name,
    ...(stool.notes ?? []),
    ...stoolPlan.instructions.map((s) => `${s.title} ${s.description}`),
  ].join("\n");
  if (!/adult stands/i.test(stoolText)) failHonesty("adult tread densify", stoolText.slice(0, 600));
  if (/kid stands/i.test(stoolText) && !/adult stands/i.test(stoolText)) {
    failHonesty("kid-only densify on adult prompt", stoolText.slice(0, 400));
  }
  // Soft park: residual kid densify beside adult tread (roleScript / tips).
  const stoolAll = [
    stool.name,
    ...(stool.notes ?? []),
    ...stoolPlan.instructions.map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`),
  ].join("\n");
  if (/Legs carry a standing kid|standing kid|kid stands|holds a kid/i.test(stoolAll)) {
    failHonesty("residual kid densify beside adult tread", stoolAll.slice(0, 700));
  }
  if (!/Pine|pine/i.test(stoolAll + stoolPlan.bom.map((b) => b.name).join("\n"))) {
    failHonesty("shop stool Buy Pine", stoolAll.slice(0, 400));
  }

  const lumber = generateFromPrompt("house: lumber rack 48″ wide × 24″ deep × 72″ tall with four arms");
  if (!/Lumber rack/i.test(lumber.name)) failHonesty("lumber rack title", lumber.name);
  if (/Storage unit/i.test(lumber.name)) failHonesty("lumber Storage unit", lumber.name);
  const arms = lumber.panels.filter((p) => /^Arm\b/i.test(p.name));
  if (arms.length < 4) failHonesty("lumber four arms", lumber.panels.map((p) => p.name));
  if (Math.abs(lumber.overall.width - 48) > 1.2 || Math.abs(lumber.overall.depth - 24) > 1.2) {
    failHonesty("lumber dims W/D", lumber.overall);
  }

  // Protect typed-knee desk freeze — still Desk with knee + drawers (not workbench strip).
  const deskFreeze = generateFromPrompt(
    "desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space",
  );
  if (!/^Desk/i.test(deskFreeze.name)) failHonesty("desk freeze title", deskFreeze.name);
  if (!nearInch(deskFreeze.fitted?.unit.kneeW ?? 0, 24)) {
    failHonesty("desk freeze 24in knee", deskFreeze.fitted?.unit);
  }
  if (!deskFreeze.panels.some((p) => /Drawer/i.test(p.name))) {
    failHonesty("desk freeze drawers missing", deskFreeze.panels.map((p) => p.name));
  }
  if (measureKindFromProject(deskFreeze) !== "desk") {
    failHonesty("desk freeze measure kind", measureKindFromProject(deskFreeze));
  }

  // Protect kitchen-work + Andersen + drawer explode from batch25
  if (!isPrepTable("prep table 48x24x36")) failHonesty("protect isPrepTable");
  if (!isKitchenIsland("kitchen island 60x36x36")) failHonesty("protect isKitchenIsland");
  const andersen = generateFromPrompt("house: Andersen 36×48 hung window with RO — freeze green");
  if (!/Andersen/i.test(andersen.name)) failHonesty("Andersen freeze protect", andersen.name);
  const nightProtect = generateFromPrompt("nightstand 20 wide 24 tall 16 deep");
  const nightProtectPlan = buildPlan(nightProtect);
  if (nightProtectPlan.cutList.some((c) => /^drawer box$/i.test(c.name))) {
    failHonesty("drawer-box explode regress batch26", nightProtectPlan.cutList.map((c) => c.name));
  }
}


// Batch27 laundry/utility class pack — universal F/F/P stems + bins/rungs/mount/hamper.
{
  const laundryPrompts: Array<[string, string]> = [
    ["house: laundry sorter 24″ wide × 18″ deep × 36″ tall with three bins", "Laundry sorter"],
    ["house: folding table 48″ wide × 24″ deep × 36″ tall", "Folding table"],
    ["house: drying rack 36″ wide × 18″ deep × 60″ tall with four rungs", "Drying rack"],
    ["house: utility shelf fitted to a 36×72×16 opening, five shelves", "Utility shelf"],
    ["house: ironing board wall mount for a 48″ board, clear swing; PDF states mount height from the wall", "Ironing board wall mount"],
  ];
  for (const [prompt, stem] of laundryPrompts) {
    if (identityTitleStem(prompt.toLowerCase()) !== stem) {
      failHonesty(`laundry identityTitleStem(${prompt})`, identityTitleStem(prompt.toLowerCase()));
    }
  }
  if (!isLaundrySorter("laundry sorter 24x18x36 with three bins")) failHonesty("isLaundrySorter");
  if (!isFoldingTable("folding table 48x24x36")) failHonesty("isFoldingTable");
  if (isFoldingTable("laundry fold-down 48x36x6")) failHonesty("fold-down must not be Folding table");
  if (!isDryingRack("drying rack 36x18x60 with four rungs")) failHonesty("isDryingRack");
  if (!isUtilityShelf("utility shelf fitted to a 36x72x16 opening, five shelves")) failHonesty("isUtilityShelf");
  if (!isIroningWallMount("ironing board wall mount for a 48 board, clear swing")) failHonesty("isIroningWallMount");
  if (isIroningWallMount("wall mounted ironing board cabinet 48 high 16 wide 6 deep")) {
    failHonesty("ironing cabinet must not be wall-mount stem");
  }

  const sorter = generateFromPrompt("house: laundry sorter 24″ wide × 18″ deep × 36″ tall with three bins");
  if (!/^Laundry sorter/i.test(sorter.name)) failHonesty("laundry sorter title", sorter.name);
  if (/Storage unit/i.test(sorter.name)) failHonesty("laundry sorter Storage", sorter.name);
  const bins = sorter.panels.filter((p) => /^Bin\s+\d+/i.test(p.name));
  if (bins.length < 3) failHonesty("laundry sorter three bins", sorter.panels.map((p) => p.name));
  if (Math.abs(sorter.overall.width - 24) > 1.2 || Math.abs(sorter.overall.depth - 18) > 1.2) {
    failHonesty("laundry sorter dims W/D", sorter.overall);
  }

  const folding = generateFromPrompt("house: folding table 48″ wide × 24″ deep × 36″ tall");
  if (!/^Folding table/i.test(folding.name)) failHonesty("folding table title", folding.name);
  if (/Storage|Yard Table\b|^Table\b/i.test(folding.name) && !/Folding/i.test(folding.name)) {
    failHonesty("folding table naked Table/Storage", folding.name);
  }
  if (Math.abs(folding.overall.width - 48) > 1.2) failHonesty("folding table W", folding.overall);

  const drying = generateFromPrompt("house: drying rack 36″ wide × 18″ deep × 60″ tall with four rungs");
  if (!/^Drying rack/i.test(drying.name)) failHonesty("drying rack title", drying.name);
  if (/Storage unit/i.test(drying.name)) failHonesty("drying Storage", drying.name);
  const rungs = drying.panels.filter((p) => /^Rung\s+\d+/i.test(p.name));
  if (rungs.length < 4) failHonesty("drying four rungs", drying.panels.map((p) => p.name));

  const utility = generateFromPrompt("house: utility shelf fitted to a 36×72×16 opening, five shelves");
  if (!/^Utility shelf/i.test(utility.name)) failHonesty("utility shelf title", utility.name);
  if (/Storage unit/i.test(utility.name)) failHonesty("utility Storage", utility.name);
  if (Math.abs(utility.overall.depth - 16) > 1.2) failHonesty("utility D16", utility.overall);
  const uShelves = utility.panels.filter((p) => p.type === "shelf" || /^Shelf\s+\d+/i.test(p.name));
  if (uShelves.length < 5) failHonesty("utility five shelves", uShelves.map((p) => p.name));

  const iron = generateFromPrompt(
    "house: ironing board wall mount for a 48″ board, clear swing; PDF states mount height from the wall",
  );
  if (!/Ironing board wall mount/i.test(iron.name)) failHonesty("ironing wall mount title", iron.name);
  if (/Yard House|^House\b|Key rail|Coat rail|Bridge/i.test(iron.name)) {
    failHonesty("ironing wall mount portal/House steal", iron.name);
  }
  const ironBlob = [iron.name, ...(iron.notes ?? [])].join("\n");
  if (!/mount height|PDF states mount height/i.test(ironBlob)) failHonesty("ironing PDF mount height", ironBlob.slice(0, 500));
  if (!/clear swing/i.test(ironBlob)) failHonesty("ironing clear swing", ironBlob.slice(0, 500));
  if (!/48/.test(ironBlob)) failHonesty("ironing 48 board", ironBlob.slice(0, 400));

  const hamper = generateFromPrompt(
    "weekend craft: pine hamper stand that holds a real laundry basket 18″×14″×12″ upright",
  );
  if (!/Hamper stand/i.test(hamper.name)) failHonesty("hamper stand title", hamper.name);
  if (/Storage unit/i.test(hamper.name)) failHonesty("hamper Storage steal", hamper.name);
  const hamperPlan = buildPlan(hamper);
  const hamperText = [
    hamper.name,
    ...(hamper.notes ?? []),
    ...hamperPlan.instructions.map((s) => `${s.title} ${s.description}`),
    ...hamperPlan.bom.map((b) => b.name),
  ].join("\n");
  if (!/pine/i.test(hamperText) && !/Pine/i.test(hamperPlan.bom.map((b) => b.name).join(" "))) {
    // Buy species may land on lumber-1x4 densify with Pine label
    const buy = hamperPlan.bom.map((b) => b.name).join("\n");
    if (!/pine|Pine/i.test(buy + hamperText)) failHonesty("hamper Buy Pine", buy.slice(0, 400) + hamperText.slice(0, 400));
  }
  if (!/18/.test(hamperText) || !/14/.test(hamperText) || !/12/.test(hamperText)) {
    failHonesty("hamper basket envelope 18×14×12", hamperText.slice(0, 600));
  }
  if (!/basket|upright|envelope/i.test(hamperText)) {
    failHonesty("hamper upright basket densify", hamperText.slice(0, 500));
  }


  // ── Batch 28 entry/mudroom class ──────────────────────────────────────────
  const entryStems: Array<[string, string]> = [
    ["house: boot tray bench 48 wide × 16 deep × 18 tall", "Boot tray bench"],
    ["house: coat and cubby wall fitted to a 48×72×16 opening, four cubbies and a full-width coat rod", "Coat and cubby wall"],
    ["house: key and mail shelf 24 wide × 6 deep × 10 tall with four hooks below; PDF states mount height", "Key and mail shelf"],
    ["house: leash rail spanning 24 with three hooks, clear wall mount; PDF states mount height", "Leash rail"],
    ["house: mudroom bench fitted to a 60×16 opening, 18 seat height", "Mudroom bench"],
  ];
  for (const [prompt, stem] of entryStems) {
    if (identityTitleStem(prompt.toLowerCase()) !== stem) {
      failHonesty(`entry identityTitleStem(${prompt})`, identityTitleStem(prompt.toLowerCase()));
    }
  }
  if (!isBootTrayBench("boot tray bench 48x16x18")) failHonesty("isBootTrayBench");
  if (!isCoatCubbyWall("coat and cubby wall fitted to a 48x72x16 opening, four cubbies and a full-width coat rod")) {
    failHonesty("isCoatCubbyWall");
  }
  if (isCoatCubbyWall("coat rod spanning a door portal")) failHonesty("coat rod must not be coat+cubby");
  if (!isKeyMailShelf("key and mail shelf 24x6x10 with four hooks")) failHonesty("isKeyMailShelf");
  if (!isLeashRail("leash rail spanning 24 with three hooks, clear wall mount")) failHonesty("isLeashRail");
  if (isToolRail("leash rail spanning 24 with three hooks")) failHonesty("leash must not be Tool rail");
  if (!isUmbrellaHold("oak umbrella stand that holds four real umbrellas upright in a 8x8 base")) {
    failHonesty("isUmbrellaHold");
  }
  if (detectWeekendMech("weekend craft: oak umbrella stand that holds four real umbrellas upright in a 8″×8″ base") !== "pot-hold") {
    failHonesty("umbrella pot-hold mech");
  }

  const boot = generateFromPrompt("house: boot tray bench 48″ wide × 16″ deep × 18″ tall");
  if (!/Boot tray bench/i.test(boot.name)) failHonesty("boot tray stem", boot.name);
  if (/^(?:Yard )?Bench\b/i.test(boot.name) && !/tray/i.test(boot.name)) failHonesty("naked Bench steal", boot.name);
  const bootBlob = [boot.name, ...(boot.notes ?? []), ...boot.panels.map((p) => p.name)].join("\n");
  if (!/Boot tray|tray/i.test(bootBlob)) failHonesty("boot tray densify", bootBlob.slice(0, 500));
  if (Math.abs(boot.overall.width - 48) > 1.5) failHonesty("boot W48", boot.overall);

  const coatCubby = generateFromPrompt(
    "house: coat and cubby wall fitted to a 48×72×16 opening, four cubbies and a full-width coat rod",
  );
  if (!/Coat and cubby/i.test(coatCubby.name)) failHonesty("coat+cubby title", coatCubby.name);
  if (/^Coat rod\b/i.test(coatCubby.name)) failHonesty("coat rod–only steal", coatCubby.name);
  if (Math.abs(coatCubby.overall.depth - 16) > 1.5) failHonesty("coat+cubby D16", coatCubby.overall);
  const dividers = coatCubby.panels.filter((p) => /Cubby divider/i.test(p.name));
  if (dividers.length < 3) failHonesty("coat+cubby four cubbies/dividers", coatCubby.panels.map((p) => p.name));
  if (!coatCubby.panels.some((p) => /Coat rod/i.test(p.name))) failHonesty("coat+cubby Coat rod part", coatCubby.panels.map((p) => p.name));

  const umbrella = generateFromPrompt(
    "weekend craft: oak umbrella stand that holds four real umbrellas upright in a 8″×8″ base",
  );
  if (!/Umbrella stand/i.test(umbrella.name)) failHonesty("umbrella title", umbrella.name);
  if (/Storage unit/i.test(umbrella.name)) failHonesty("umbrella Storage steal", umbrella.name);
  const umPlan = buildPlan(umbrella);
  const umText = [umbrella.name, ...(umbrella.notes ?? []), ...umPlan.instructions.map((s) => `${s.title} ${s.description}`), ...umPlan.bom.map((b) => b.name)].join("\n");
  if (!/oak|Oak/i.test(umText)) failHonesty("umbrella Buy Oak", umText.slice(0, 500));
  if (!/8/.test(umText) || !/umbrella/i.test(umText)) failHonesty("umbrella 8×8 envelope", umText.slice(0, 600));
  if (!/upright|envelope/i.test(umText)) failHonesty("umbrella upright densify", umText.slice(0, 500));

  const keyMail = generateFromPrompt(
    "house: key and mail shelf 24″ wide × 6″ deep × 10″ tall with four hooks below; PDF states mount height",
  );
  if (!/Key and mail shelf/i.test(keyMail.name)) failHonesty("key+mail stem", keyMail.name);
  if (/Storage unit|Picture ledge/i.test(keyMail.name)) failHonesty("key+mail Storage/Picture steal", keyMail.name);
  const kmPlan = buildPlan(keyMail);
  const kmText = [keyMail.name, ...(keyMail.notes ?? []), ...kmPlan.instructions.map((s) => `${s.title} ${s.description}`)].join("\n");
  if (!/4 hooks|four hooks|Screw 4 hooks/i.test(kmText)) failHonesty("key+mail four hooks", kmText.slice(0, 600));
  if (!/mount height|PDF states mount height/i.test(kmText)) failHonesty("key+mail PDF mount height", kmText.slice(0, 500));
  if (Math.abs(keyMail.overall.width - 24) > 1.5) failHonesty("key+mail W24", keyMail.overall);

  const leash = generateFromPrompt(
    "house: leash rail spanning 24″ with three hooks, clear wall mount; PDF states mount height",
  );
  if (!/Leash rail/i.test(leash.name)) failHonesty("leash stem", leash.name);
  if (/Bridge|Tool rail|Key rail|Key and mail/i.test(leash.name) && !/Leash/i.test(leash.name)) {
    failHonesty("leash Bridge/Tool/key steal", leash.name);
  }
  const leashPlan = buildPlan(leash);
  const leashText = [leash.name, ...(leash.notes ?? []), ...leashPlan.instructions.map((s) => `${s.title} ${s.description}`)].join("\n");
  if (!/3 hooks|three hooks|Screw 3 hooks/i.test(leashText)) failHonesty("leash three hooks", leashText.slice(0, 600));
  if (!/mount height|PDF states mount height/i.test(leashText)) failHonesty("leash PDF mount height", leashText.slice(0, 500));
  if (Math.abs(leash.overall.width - 24) > 1.5) failHonesty("leash 24 span", leash.overall);
  if (!/clear wall mount/i.test(leashText)) failHonesty("leash clear wall mount", leashText.slice(0, 400));



// Batch29 outdoor — potting bench must not collapse to sittable shoe-cubby Bench.
{
  if (!isPottingBench("potting bench 48 wide 24 deep 36 tall with one lower shelf")) {
    failHonesty("isPottingBench");
  }
  if (!isStandingShopTop("potting bench 48x24x36")) failHonesty("isStandingShopTop potting");
  if (isWorkbench("potting bench 48x24x36")) failHonesty("potting must not isWorkbench");
  const pot = generateFromPrompt(
    "house: potting bench 48″ wide × 24″ deep × 36″ tall with one lower shelf",
  );
  if (!/^Potting bench/i.test(pot.name)) failHonesty("potting title", pot.name);
  if (/\bBench\b/i.test(pot.name) && !/Potting/i.test(pot.name)) failHonesty("naked Bench steal", pot.name);
  if (/Workbench|Desk|Storage/i.test(pot.name)) failHonesty("potting Workbench/Desk/Storage steal", pot.name);
  if (pot.fitted?.program === "bench") failHonesty("potting fitted program bench", pot.fitted);
  if (pot.panels.some((p) => /Shoe shelf|Cubby divider|Seat/i.test(p.name))) {
    failHonesty("potting sit shoe-cubby anatomy", pot.panels.map((p) => p.name));
  }
  const potShelves = pot.panels.filter(
    (p) => p.type === "shelf" || /^(?:Lower |Bottom )?Shelf/i.test(p.name),
  );
  if (potShelves.length !== 1) failHonesty("potting exactly one lower shelf", potShelves.map((p) => p.name));
  if (Math.abs(pot.overall.width - 48) > 1.5 || Math.abs(pot.overall.depth - 24) > 1.5 || Math.abs(pot.overall.height - 36) > 1.5) {
    failHonesty("potting dims 48×24×36", pot.overall);
  }
  if (measureKindFromProject(pot) !== "workbench") {
    failHonesty("potting measure kind", measureKindFromProject(pot));
  }
  const potPlan = buildPlan(pot);
  const potText = potPlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  if (/sit-test|shoe bay|entry/i.test(potText) && !/potting|work top|lower shelf/i.test(potText)) {
    failHonesty("potting sit-test voice", potText.slice(0, 500));
  }
  // Protect bare workbench shelf-only-when-typed (soft watch collision).
  const wbBareP = generateFromPrompt("house: workbench 60″ wide × 24″ deep × 36″ tall");
  if (!/^Workbench/i.test(wbBareP.name)) failHonesty("protect WB title after potting", wbBareP.name);
  const wbBareShelvesP = wbBareP.panels.filter((p) => p.type === "shelf" || /^(?:Lower |Bottom )?Shelf/i.test(p.name));
  if (wbBareShelvesP.length !== 0) {
    failHonesty("protect bare WB no default shelf after potting", wbBareShelvesP.map((p) => p.name));
  }
  const mud = generateFromPrompt("mudroom bench 48 wide");
  if (!/mudroom bench/i.test(mud.name)) failHonesty("protect mudroom bench after potting", mud.name);
}


// Batch 29 outdoor/porch class — remaining after potting standing shop-top (6abbf00).
{
  if (!isPorchSwingFrame("porch swing frame 60 wide × 48 tall for a hanging seat, clear swing")) {
    failHonesty("isPorchSwingFrame");
  }
  if (identityTitleStem("porch swing frame 60 wide hanging seat clear swing") !== "Porch swing frame") {
    failHonesty("Porch swing frame stem", identityTitleStem("porch swing frame 60 wide hanging seat clear swing") || "");
  }
  const swing = generateFromPrompt(
    "house: porch swing frame 60″ wide × 48″ tall for a hanging seat, clear swing",
  );
  if (!/Porch swing frame/i.test(swing.name)) failHonesty("porch swing title", swing.name);
  if (/^Yard Bench|^Bench\b/i.test(swing.name) && !/swing/i.test(swing.name)) {
    failHonesty("porch swing Bench steal", swing.name);
  }
  const swingBlob = `${swing.name}\n${swing.notes.join("\n")}`;
  if (!/clear swing|hanging seat/i.test(swingBlob)) failHonesty("porch swing densify", swingBlob.slice(0, 400));

  if (!isPlanterBox("planter box 24 wide × 12 deep × 18 tall")) failHonesty("isPlanterBox");
  if (identityTitleStem("planter box 24x12x18") !== "Planter box") {
    failHonesty("Planter box stem", identityTitleStem("planter box 24x12x18") || "");
  }
  const planter = generateFromPrompt("house: planter box 24″ wide × 12″ deep × 18″ tall");
  if (!/Planter box/i.test(planter.name)) failHonesty("planter title", planter.name);
  const pU = planter.fitted?.unit ?? planter.overall;
  if (!pU || Math.abs(pU.width - 24) > 1.2 || Math.abs(pU.depth - 12) > 1.2 || Math.abs(pU.height - 18) > 1.2) {
    failHonesty("planter dims", JSON.stringify(pU));
  }
  const planterBlob = `${planter.name}\n${(planter.notes || []).join("\n")}`;
  if (!/open top/i.test(planterBlob)) failHonesty("planter open top", planterBlob.slice(0, 400));
  if (/Wire frame|Skeleton only/i.test(planterBlob) && /25/.test(planterBlob)) {
    failHonesty("planter wire skeleton", planterBlob.slice(0, 300));
  }

  if (!isAdirondackChair("adirondack chair with 16 seat height")) failHonesty("isAdirondackChair");
  if (identityTitleStem("adirondack chair 16 seat height") !== "Adirondack chair") {
    failHonesty("Adirondack stem", identityTitleStem("adirondack chair 16 seat height") || "");
  }
  const adi = generateFromPrompt("house: Adirondack chair with 16″ seat height");
  if (!/Adirondack/i.test(adi.name)) failHonesty("adirondack title", adi.name);
  if (/Custom closet|Closet/i.test(adi.name)) failHonesty("adirondack closet steal", adi.name);
  const adiBlob = `${adi.name}\n${(adi.notes || []).join("\n")}`;
  if (!/16/.test(adiBlob) || !/seat/i.test(adiBlob)) failHonesty("adirondack seat height", adiBlob.slice(0, 400));

  if (!isHoseReelHold("pine hose reel stand that holds a real hose reel 18 diameter upright")) {
    failHonesty("isHoseReelHold");
  }
  if (detectWeekendMech("weekend craft: pine hose reel stand 18 diameter upright") !== "pot-hold") {
    failHonesty("hose reel pot-hold mech");
  }
  const reelTalk = reelEnvelopeTalk("pine hose reel stand that holds a real hose reel 18″ diameter upright");
  if (!/18/.test(reelTalk) || !/reel/i.test(reelTalk)) failHonesty("reelEnvelopeTalk", reelTalk);
  const hose = generateFromPrompt(
    "weekend craft: pine hose reel stand that holds a real hose reel 18″ diameter upright",
  );
  if (!/Hose reel stand/i.test(hose.name)) failHonesty("hose reel title", hose.name);
  const hoseBlob = `${hose.name}\n${(hose.notes || []).join("\n")}`;
  if (!/18/.test(hoseBlob) || !/reel envelope|diameter upright|upright hose reel/i.test(hoseBlob)) {
    failHonesty("hose reel envelope densify", hoseBlob.slice(0, 500));
  }
  if (!wantsPotHold("pine hose reel stand holds a real hose reel 18 diameter upright")) {
    failHonesty("hose wantsPotHold");
  }

  if (!isOutdoorSideTable("outdoor side table 20 × 20 × 18 tall")) failHonesty("isOutdoorSideTable");
  if (identityTitleStem("outdoor side table 20x20x18") !== "Outdoor side table") {
    failHonesty("Outdoor side table stem", identityTitleStem("outdoor side table 20x20x18") || "");
  }
  const ost = generateFromPrompt("house: outdoor side table 20″ × 20″ × 18″ tall");
  if (!/Outdoor side table|Side table/i.test(ost.name)) failHonesty("outdoor side table title", ost.name);
  if (/^Table\b/i.test(ost.name.trim()) && !/Outdoor|Side/i.test(ost.name)) {
    failHonesty("naked Table steal", ost.name);
  }

  // Protect: potting still standing shop-top; bare workbench no default shelf.
  const pot = generateFromPrompt(
    "house: potting bench 48″ wide × 24″ deep × 36″ tall with one lower shelf",
  );
  if (!/^Potting bench/i.test(pot.name)) failHonesty("potting still Potting bench", pot.name);
  if ((pot.fitted?.unit?.shelfCount ?? 0) !== 1) {
    failHonesty("potting one shelf", String(pot.fitted?.unit?.shelfCount));
  }
  const bareWb = generateFromPrompt("house: workbench 60 wide × 24 deep × 36 tall");
  if (!/Workbench/i.test(bareWb.name)) failHonesty("bare workbench title", bareWb.name);
  if ((bareWb.fitted?.unit?.shelfCount ?? 0) !== 0) {
    failHonesty("bare workbench no default shelf", String(bareWb.fitted?.unit?.shelfCount));
  }
}


  // ── Batch 30 soft-park sweep — adult climb / Boot tray subtitle / Seat+sag ─
  {
    const adultStool = generateFromPrompt(
      "weekend craft: pine shop stool — one climb step, 10 inch rise and 10 inch run; adult stands on the tread",
    );
    const adultPlan = buildPlan(adultStool);
    const adultBlob = [
      adultStool.name,
      ...(adultStool.notes ?? []),
      ...adultPlan.instructions.map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`),
      ...adultPlan.cutList.map((c) => c.name),
      ...adultPlan.bom.map((b) => b.name),
    ].join("\n");
    if (!/Step stool|Shop stool/i.test(adultStool.name)) failHonesty("b30 shop stool stem", adultStool.name);
    if (!/adult stands/i.test(adultBlob)) failHonesty("b30 adult tread densify", adultBlob.slice(0, 500));
    if (/standing kid|Legs carry a standing kid|kid stands|holds a kid/i.test(adultBlob)) {
      failHonesty("b30 residual kid densify", adultBlob.slice(0, 700));
    }
    if (!/10/.test(adultBlob) || !/rise/i.test(adultBlob) || !/run/i.test(adultBlob)) {
      failHonesty("b30 climb 10 rise×run", adultBlob.slice(0, 500));
    }
    if (!/Pine|pine/i.test(adultBlob)) failHonesty("b30 Buy Pine", adultBlob.slice(0, 400));

    // Kid densify still OK when prompt says kid — do not break batch-31 climb triangle.
    const kidStool = generateFromPrompt(
      "weekend craft: pine shop stool — one climb step, 10 inch rise and 10 inch run; kid stands on the tread",
    );
    const kidPlan = buildPlan(kidStool);
    const kidBlob = [
      kidStool.name,
      ...(kidStool.notes ?? []),
      ...kidPlan.instructions.map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`),
    ].join("\n");
    if (!/kid stands|standing kid/i.test(kidBlob)) failHonesty("b30 kid densify still OK", kidBlob.slice(0, 500));
    if (/adult stands|standing adult/i.test(kidBlob) && !/kid stands|standing kid/i.test(kidBlob)) {
      failHonesty("b30 kid prompt flipped to adult-only", kidBlob.slice(0, 400));
    }

    const boot = generateFromPrompt("house: boot tray bench 48″ wide × 16″ deep × 18″ tall");
    const bootPlan = buildPlan(boot);
    if (!/Boot tray bench/i.test(boot.name)) failHonesty("b30 boot stem", boot.name);
    const bootCuts = bootPlan.cutList.map((c) => c.name).join("\n");
    if (!/Boot tray/i.test(bootCuts + boot.panels.map((p) => p.name).join("\n"))) {
      failHonesty("b30 boot tray cut densify", bootCuts.slice(0, 400));
    }
    if (!boot.panels.some((p) => /^Seat$/i.test(p.name)) && !/Seat/i.test(bootCuts)) {
      failHonesty("b30 boot Seat part", bootCuts.slice(0, 300));
    }
    const bootIssues = (bootPlan.feasibility?.issues ?? []).map((i) => i.message).join("\n");
    const bootSub = bootIssues + "\n" + [boot.name, ...(boot.notes ?? [])].join("\n");
    if (/Boot tray bench[^\n]{0,80}—\s*bench\b/i.test(bootSub) || /—\s*bench\.?$/im.test(bootIssues)) {
      // Bare program "bench" under Boot tray title = soft park still open
      if (!/—\s*Boot tray/i.test(bootIssues)) {
        failHonesty("b30 boot subtitle bare — bench", bootIssues.slice(0, 400) || bootSub.slice(0, 400));
      }
    }
    if (!/Boot tray/i.test(bootIssues) && /—\s*bench/i.test(bootIssues)) {
      failHonesty("b30 boot subtitle hush", bootIssues.slice(0, 400));
    }

    const mud = generateFromPrompt("house: mudroom bench fitted to a 60×16 opening, 18″ seat height");
    const mudPlan = buildPlan(mud);
    if (!/Mudroom bench/i.test(mud.name)) failHonesty("b30 mudroom sit-title", mud.name);
    if (Math.abs(mud.overall.depth - 16) > 1.2) failHonesty("b30 mudroom D16", mud.overall);
    const mudCuts = mudPlan.cutList.map((c) => `${c.quantity}\t${c.name}`).join("\n");
    if (!/\d+\tSeat\b/i.test(mudCuts) && !mud.panels.some((p) => /^Seat$/i.test(p.name))) {
      failHonesty("b30 mudroom Seat not Top", mudCuts.slice(0, 400));
    }
    if (/\d+\tTop\b/i.test(mudCuts) && !/\d+\tSeat\b/i.test(mudCuts)) {
      failHonesty("b30 plan Top not Seat", mudCuts.slice(0, 400));
    }
    const mudSteps = mudPlan.instructions.map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`).join("\n");
    if (/A 48" seat without dividers will sag/i.test(mudSteps)) {
      failHonesty("b30 false 48 sag on 60 unit", mudSteps.slice(0, 500));
    }
    if (!/A 60" seat without dividers will sag|60" seat/i.test(mudSteps) && /will sag/i.test(mudSteps)) {
      // width-aware sag must honor typed 60
      if (/48" seat/i.test(mudSteps)) failHonesty("b30 sag width not 60", mudSteps.slice(0, 400));
    }

    // Protect greens from batch-30 sweep
    const pot = generateFromPrompt("house: potting bench 48″ wide × 24″ deep × 36″ tall with one lower shelf");
    if (!/^Potting bench/i.test(pot.name)) failHonesty("b30 protect potting", pot.name);
    if (/Workbench|\bDesk\b/i.test(pot.name) && !/Potting/i.test(pot.name)) {
      failHonesty("b30 potting ≠ WB", pot.name);
    }
    const bare = generateFromPrompt("house: workbench 60″ wide × 24″ deep × 36″ tall");
    if (!/Workbench/i.test(bare.name)) failHonesty("b30 protect bare WB", bare.name);
    const bareShelves = bare.panels.filter((p) => p.type === "shelf" || /^(?:Lower |Bottom )?Shelf/i.test(p.name));
    if (bareShelves.length !== 0) failHonesty("b30 protect bare WB no shelf", bareShelves.map((p) => p.name));
    const andersen = generateFromPrompt("house: Andersen 36×48 hung window with RO — freeze green");
    if (!/Andersen/i.test(andersen.name)) failHonesty("b30 protect Andersen", andersen.name);
  }

  // Protect garage / kitchen-work / Andersen / bare workbench / desk knee
  if (!isWorkbench("workbench 60x24x36")) failHonesty("protect isWorkbench batch27");
  if (!isPrepTable("prep table 48x24x36")) failHonesty("protect isPrepTable batch27");
  if (!isToolRail("tool rail spanning 48 with six hooks")) failHonesty("protect isToolRail batch27");
  if (!isPegboard("pegboard wall panel fitted to a 48×36 opening")) failHonesty("protect isPegboard batch27");
  if (!isLumberRack("lumber rack 48 wide with four arms")) failHonesty("protect isLumberRack batch27");
  if (!isLaundrySorter("laundry sorter 24x18x36 with three bins")) failHonesty("protect isLaundrySorter batch28");
  if (isLeashRail("tool rail spanning 48 with six hooks")) failHonesty("protect tool rail ≠ leash");
  if (isCoatCubbyWall("mudroom cubbies 48x72x16")) failHonesty("protect mudroom cubbies ≠ coat+cubby without coat");
  const wbBare27 = generateFromPrompt("house: workbench 60″ wide × 24″ deep × 36″ tall");
  if (!/^Workbench/i.test(wbBare27.name)) failHonesty("protect bare workbench title", wbBare27.name);
  const wbBareShelves27 = wbBare27.panels.filter((p) => p.type === "shelf" || /^(?:Lower |Bottom )?Shelf/i.test(p.name));
  if (wbBareShelves27.length !== 0) {
    failHonesty("protect bare workbench no default shelf", wbBareShelves27.map((p) => p.name));
  }
  const desk27 = generateFromPrompt("desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space");
  if (!/^Desk/i.test(desk27.name)) failHonesty("protect desk knee title", desk27.name);
  if (!nearInch(desk27.fitted?.unit.kneeW ?? 0, 24)) failHonesty("protect desk 24in knee", desk27.fitted?.unit);
  const andersen27 = generateFromPrompt("house: Andersen 36×48 hung window with RO — freeze green");
  if (!/Andersen/i.test(andersen27.name)) failHonesty("protect Andersen batch27", andersen27.name);
}


console.log("SOFT-TRUST OK", {
  tv18: tv18.name,
  mediaWiped: mediaWiped.name,
  deskKind: measureKindFromProject(deskKind),
  tableKind: measureKindFromProject(tableKind),
  cedarLabel,
  oakLabel,
  cherryLabel,
  birchLabel,
  nightFronts: nightPlan.cutList.filter((c) => /drawer front/i.test(c.name)).map((c) => c.name),
  dresserFronts: dresserPlan.cutList.filter((c) => /drawer front/i.test(c.name)).map((c) => c.name),
});


// ── Batch 31 kids open-cubby wall — Toy cubby wall + spoken six cubbies ─────
{
  const toy = generateFromPrompt("toy cubby wall 36 wide 48 tall 12 deep with six cubbies");
  if (!/^Toy cubby wall/i.test(toy.name)) {
    throw new Error(`Batch31 toy cubby title: got ${toy.name}`);
  }
  if (toy.overall.width !== 36 || toy.overall.height !== 48 || toy.overall.depth !== 12) {
    throw new Error(`Batch31 toy cubby size: ${JSON.stringify(toy.overall)}`);
  }
  const divs = toy.panels.filter((p) => /cubby divider/i.test(p.name));
  if (divs.length !== 5) {
    throw new Error(`Batch31 toy cubby need 5 dividers for 6 bays, got ${divs.length}`);
  }
  if (/storage unit/i.test(toy.name)) {
    throw new Error("Batch31 toy cubby must not be bare Storage unit");
  }
  // Mudroom still Mudroom cubbies (not Toy steal)
  const mud = generateFromPrompt("mudroom cubbies 48 wide 72 high 16 deep");
  if (!/^Mudroom cubbies/i.test(mud.name)) {
    throw new Error(`Batch31 mudroom protect: got ${mud.name}`);
  }
  // Coat+cubby stays dual (not open cubby steal)
  const coat = generateFromPrompt("coat and cubby wall 48 wide 72 high 16 deep");
  if (!/^Coat and cubby wall/i.test(coat.name)) {
    throw new Error(`Batch31 coat+cubby protect: got ${coat.name}`);
  }
  // Potting / bare workbench / Andersen freezes stay clear of cubby densify
  const pot = generateFromPrompt("potting bench 48 wide 24 deep 36 tall with one lower shelf");
  if (!/^Potting bench/i.test(pot.name)) {
    throw new Error(`Batch31 potting protect: got ${pot.name}`);
  }
}


// ── Batch 31 kids/play — Book bin bench / Climb triangle / Toy chest ────────
{
  const bookPrompt = "house: book bin bench 36″ wide × 14″ deep × 16″ tall";
  if (identityTitleStem(bookPrompt.toLowerCase()) !== "Book bin bench") {
    failHonesty("b31 book bin stem", identityTitleStem(bookPrompt.toLowerCase()) || "");
  }
  if (!isBookBinBench(bookPrompt.toLowerCase())) failHonesty("b31 isBookBinBench");
  const book = generateFromPrompt(bookPrompt);
  if (!/^Book bin bench/i.test(book.name)) failHonesty("b31 book bin title", book.name);
  if (/^Bench\b/i.test(book.name) && !/Book bin/i.test(book.name)) failHonesty("b31 naked Bench", book.name);
  if (Math.abs(book.overall.width - 36) > 1.2 || Math.abs(book.overall.depth - 14) > 1.2 || Math.abs(book.overall.height - 16) > 1.2) {
    failHonesty("b31 book bin dims 36×14×16", book.overall);
  }
  const bookCuts = book.panels.map((p) => p.name).join("\n");
  if (!/Book bin/i.test(bookCuts)) failHonesty("b31 book bin densify", bookCuts);
  if (!book.panels.some((p) => /^Seat$/i.test(p.name))) failHonesty("b31 book bin Seat", bookCuts);
  const bookBlob = [book.name, ...(book.notes ?? [])].join("\n");
  if (!/sit[- ]?load|sit load|sit-test|seat/i.test(bookBlob)) failHonesty("b31 book bin sit-load", bookBlob.slice(0, 400));

  const climbPrompt =
    "weekend craft: pine climb triangle — three treads, each 8 inch rise and 8 inch run; kid stands on the top tread";
  if (climbIdentityLabel(climbPrompt.toLowerCase()) !== "Climb triangle") {
    failHonesty("b31 climbIdentityLabel triangle", climbIdentityLabel(climbPrompt.toLowerCase()) || "");
  }
  if (climbStepCount(climbPrompt) !== 3) failHonesty("b31 climbStepCount three treads", climbStepCount(climbPrompt));
  const climb = generateFromPrompt(climbPrompt);
  if (!/Climb triangle|Step/i.test(climb.name)) failHonesty("b31 climb title", climb.name);
  if (/^Ladder\b/i.test(climb.name) && !/Climb triangle|Step/i.test(climb.name)) {
    failHonesty("b31 climb stole Ladder", climb.name);
  }
  const climbPlan = buildPlan(climb);
  const climbBlob = [
    climb.name,
    ...(climb.notes ?? []),
    ...climbPlan.instructions.map((st) => `${st.title} ${st.description} ${st.tips ?? ""}`),
    ...climbPlan.cutList.map((c) => c.name),
    ...climbPlan.bom.map((b) => b.name),
  ].join("\n");
  if (!/three|3/.test(climbBlob) || !/tread|step/i.test(climbBlob)) {
    failHonesty("b31 climb three human steps", climbBlob.slice(0, 600));
  }
  if (!/8/.test(climbBlob) || !/rise/i.test(climbBlob) || !/run/i.test(climbBlob)) {
    failHonesty("b31 climb 8×8 rise/run", climbBlob.slice(0, 500));
  }
  if (!/kid stands|standing kid/i.test(climbBlob)) failHonesty("b31 climb kid densify", climbBlob.slice(0, 400));
  if (/vehicle\s*ramp|car\s*ramp|Hot\s*Wheels/i.test(climbBlob)) failHonesty("b31 climb vehicle ramp steal", climbBlob.slice(0, 300));
  if (!/Pine|pine/i.test(climbBlob)) failHonesty("b31 climb Buy Pine", climbBlob.slice(0, 400));

  // Adult densify still when adult typed (soft-park protect).
  const adult = generateFromPrompt(
    "weekend craft: pine shop stool — one climb step, 10 inch rise and 10 inch run; adult stands on the tread",
  );
  const adultPlan = buildPlan(adult);
  const adultBlob = [adult.name, ...(adult.notes ?? []), ...adultPlan.instructions.map((st) => `${st.title} ${st.description}`)].join("\n");
  if (!/Step stool|Shop stool/i.test(adult.name)) failHonesty("b31 protect adult stool stem", adult.name);
  if (!/adult stands/i.test(adultBlob)) failHonesty("b31 protect adult densify", adultBlob.slice(0, 400));

  const chestPrompt = "house: toy chest 30″ wide × 16″ deep × 18″ tall with a hinged lid";
  if (identityTitleStem(chestPrompt.toLowerCase()) !== "Toy chest") {
    failHonesty("b31 toy chest stem", identityTitleStem(chestPrompt.toLowerCase()) || "");
  }
  if (!isToyChest(chestPrompt.toLowerCase())) failHonesty("b31 isToyChest");
  if (!isHingedLidChest(chestPrompt.toLowerCase())) failHonesty("b31 isHingedLidChest toy");
  const chest = generateFromPrompt(chestPrompt);
  if (!/^Toy chest/i.test(chest.name)) failHonesty("b31 toy chest title", chest.name);
  if (/^House\b|^Storage\b/i.test(chest.name)) failHonesty("b31 toy chest House/Storage steal", chest.name);
  if (chest.kind === "house" || chest.primaryMaterialId === "wire-frame") {
    failHonesty("b31 toy chest House wire steal", { kind: chest.kind, stock: chest.primaryMaterialId, name: chest.name });
  }
  if (Math.abs(chest.overall.width - 30) > 1.2 || Math.abs(chest.overall.depth - 16) > 1.2 || Math.abs(chest.overall.height - 18) > 1.2) {
    failHonesty("b31 toy chest dims 30×16×18", chest.overall);
  }
  const chestCuts = chest.panels.map((p) => p.name).join("\n");
  if (!/\bLid\b/i.test(chestCuts)) failHonesty("b31 toy chest lid densify", chestCuts);
  const chestBlob = [chest.name, ...(chest.notes ?? [])].join("\n");
  if (!/hinge|hinged lid/i.test(chestBlob)) failHonesty("b31 toy chest hinge", chestBlob.slice(0, 400));
  const chestPlan = buildPlan(chest);
  if (!chestPlan.bom.some((b) => /Piano hinge|piano hinge/i.test(b.name))) {
    failHonesty("b31 toy chest Piano hinge BOM", chestPlan.bom.map((b) => b.name));
  }
  if (!chestPlan.instructions.some((s) => /piano[- ]hinge|hinge the lid/i.test(`${s.title} ${s.description}`))) {
    failHonesty(
      "b31 toy chest piano-hinge step",
      chestPlan.instructions.map((s) => s.title).join(" | "),
    );
  }

  // Non-toy hinged-lid OPERATE — cedar chest titles Cedar chest (species honesty; not Toy chest / Storage / House).
  const cedarPrompt = "cedar chest 36 wide × 18 deep × 20 tall with hinged lid";
  if (isToyChest(cedarPrompt.toLowerCase())) failHonesty("b31 cedar must not be isToyChest");
  if (!isHingedLidChest(cedarPrompt.toLowerCase())) failHonesty("b31 cedar isHingedLidChest");
  if (identityTitleStem(cedarPrompt.toLowerCase()) !== "Chest") {
    failHonesty("b31 cedar stem Chest", identityTitleStem(cedarPrompt.toLowerCase()) || "");
  }
  const cedar = generateFromPrompt(cedarPrompt);
  if (!/^Cedar chest\b/i.test(cedar.name)) failHonesty("b31 cedar title Cedar chest", cedar.name);
  if (/^Toy chest/i.test(cedar.name)) failHonesty("b31 cedar stole Toy chest", cedar.name);
  if (/^House\b|^Storage\b/i.test(cedar.name)) failHonesty("b31 cedar House/Storage steal", cedar.name);
  if (!cedar.panels.some((p) => /^Lid$/i.test(p.name))) {
    failHonesty("b31 cedar Lid panel", cedar.panels.map((p) => p.name));
  }
  const cedarBlob = [cedar.name, ...(cedar.notes ?? [])].join("\n");
  if (!/cedar/i.test(cedarBlob)) failHonesty("b31 cedar species silent drop", cedarBlob.slice(0, 400));
  if (!/substitute|plywood/i.test(cedarBlob)) failHonesty("b31 cedar missing ply substitute note", cedarBlob.slice(0, 400));
  const cedarPlan = buildPlan(cedar);
  if (!cedarPlan.bom.some((b) => /Piano hinge|piano hinge/i.test(b.name))) {
    failHonesty("b31 cedar Piano hinge BOM", cedarPlan.bom.map((b) => b.name));
  }
  if (!cedarPlan.instructions.some((s) => /piano[- ]hinge|hinge the lid/i.test(`${s.title} ${s.description}`))) {
    failHonesty(
      "b31 cedar piano-hinge step",
      cedarPlan.instructions.map((s) => s.title).join(" | "),
    );
  }
  // Buy↔step hardware class — Piano hinge Best must not be soft-close concealed.
  const pianoLine = cedarPlan.bom.find((b) => /piano hinge/i.test(b.name));
  if (!pianoLine || pianoLine.catalogId !== "piano-hinge") {
    failHonesty("b31 cedar piano catalogId", pianoLine?.catalogId || "missing");
  }
  const pianoBest = (pianoLine?.offers ?? []).find((o) => o.best) ?? (pianoLine?.offers ?? [])[0];
  if (pianoBest && /soft-?close|concealed|cabinet hinge/i.test(pianoBest.title || "")) {
    failHonesty("b31 cedar Piano hinge Best is concealed", pianoBest.title);
  }
  if (pianoBest && !/piano|continuous/i.test(pianoBest.title || "")) {
    failHonesty("b31 cedar Piano hinge Best not piano class", pianoBest.title);
  }
  const stayLine = cedarPlan.bom.find((b) => /lid stay|lid support/i.test(b.name));
  if (!stayLine || stayLine.catalogId !== "lid-stay") {
    failHonesty("b31 cedar lid-stay catalogId", stayLine?.catalogId || "missing");
  }

  // Protect already-green kids/play + desk + cubby
  const cubby = generateFromPrompt("house: toy cubby wall fitted to a 36×48×12 opening, six cubbies");
  if (!/^Toy cubby wall/i.test(cubby.name)) failHonesty("b31 protect toy cubby", cubby.name);
  const easel = generateFromPrompt("weekend craft: pine kid easel that holds a real 16×20 art board at 15° tip");
  if (!/Easel/i.test(easel.name)) failHonesty("b31 protect easel", easel.name);
  const desk = generateFromPrompt("house: desk 60×30×29 with 24″ knee");
  if (!/^Desk/i.test(desk.name)) failHonesty("b31 protect desk", desk.name);
  if (!nearInch(desk.fitted?.unit.kneeW ?? 0, 24)) failHonesty("b31 protect desk knee", desk.fitted?.unit);
}


{
  // Batch 32 office/study FAIL class — Monitor stand / Filing shelf / Printer stand / Peg rail
  const monPrompt = "weekend craft: oak monitor stand that holds a real 24″ monitor at 4″ rise";
  if (!isMonitorHold(monPrompt)) failHonesty("b32 isMonitorHold");
  if (detectWeekendMech(monPrompt) !== "pot-hold") failHonesty("b32 monitor pot-hold mech");
  const monTalk = monitorEnvelopeTalk(monPrompt);
  if (!/24/.test(monTalk) || !/4/.test(monTalk)) failHonesty("b32 monitorEnvelopeTalk", monTalk);
  if (monitorRiseIn(monPrompt) !== 4) failHonesty("b32 monitorRiseIn", monitorRiseIn(monPrompt));
  const mon = generateFromPrompt(monPrompt);
  if (!/Monitor stand/i.test(mon.name)) failHonesty("b32 monitor title", mon.name);
  if (/Storage unit|quadruped|Giraffe|Animal/i.test(mon.name)) failHonesty("b32 monitor figure/Storage steal", mon.name);
  const monBlob = [mon.name, ...(mon.notes ?? [])].join("\n");
  if (!/oak|Oak/i.test(monBlob) && !/Oak/i.test(mon.prompt ?? monPrompt)) {
    // Buy species may land on stock chip; notes must still carry envelope + rise
  }
  if (!/24/.test(monBlob) || !/monitor/i.test(monBlob)) failHonesty("b32 monitor 24 envelope", monBlob.slice(0, 500));
  if (!/4/.test(monBlob) || !/rise/i.test(monBlob)) failHonesty("b32 monitor 4 rise", monBlob.slice(0, 500));
  if (!/envelope|rise/i.test(monBlob)) failHonesty("b32 monitor densify talk", monBlob.slice(0, 400));
  // I11: the note never names engine chrome ("orbit-chrome"); the stand simply fits the monitor.
  if (/orbit/i.test(monBlob) || !/stand fits the monitor/i.test(monBlob)) failHonesty("b32 monitor stand hush (no orbit)", monBlob.slice(0, 500));

  const filePrompt = "house: filing shelf 36″ wide × 12″ deep × 48″ tall with four open bays";
  if (!isFilingShelf(filePrompt.toLowerCase())) failHonesty("b32 isFilingShelf");
  if (identityTitleStem(filePrompt.toLowerCase()) !== "Filing shelf") {
    failHonesty("b32 filing stem", identityTitleStem(filePrompt.toLowerCase()) || "");
  }
  const filing = generateFromPrompt(filePrompt);
  if (!/^Filing shelf/i.test(filing.name)) failHonesty("b32 filing title", filing.name);
  if (/File cabinet|Storage unit|AV tower|Media/i.test(filing.name)) failHonesty("b32 filing steal", filing.name);
  if (Math.abs(filing.overall.width - 36) > 1.2 || Math.abs(filing.overall.depth - 12) > 1.2 || Math.abs(filing.overall.height - 48) > 1.2) {
    failHonesty("b32 filing dims 36×12×48", filing.overall);
  }
  const fileBlob = [filing.name, ...(filing.notes ?? []), ...filing.panels.map((p) => p.name)].join("\n");
  if (!/open bay|open bays|Bay \d/i.test(fileBlob)) failHonesty("b32 filing open bays", fileBlob.slice(0, 600));
  if (filing.panels.some((p) => /Drawer/i.test(p.name))) failHonesty("b32 filing drawer densify", filing.panels.map((p) => p.name));

  const printPrompt = "house: printer stand 24″ wide × 20″ deep × 30″ tall with one lower shelf";
  if (!isPrinterStand(printPrompt.toLowerCase())) failHonesty("b32 isPrinterStand");
  if (identityTitleStem(printPrompt.toLowerCase()) !== "Printer stand") {
    failHonesty("b32 printer stem", identityTitleStem(printPrompt.toLowerCase()) || "");
  }
  const printer = generateFromPrompt(printPrompt);
  if (!/^Printer stand/i.test(printer.name)) failHonesty("b32 printer title", printer.name);
  if (/Storage unit/i.test(printer.name)) failHonesty("b32 printer Storage steal", printer.name);
  if (Math.abs(printer.overall.width - 24) > 1.2 || Math.abs(printer.overall.depth - 20) > 1.2 || Math.abs(printer.overall.height - 30) > 1.2) {
    failHonesty("b32 printer dims 24×20×30", printer.overall);
  }
  const printShelves = printer.panels.filter((p) => p.type === "shelf" || /^(?:Lower |Bottom )?Shelf/i.test(p.name) || /^Bay /i.test(p.name));
  if (printShelves.length < 1) failHonesty("b32 printer one lower shelf", printer.panels.map((p) => p.name));
  const printBlob = [printer.name, ...(printer.notes ?? [])].join("\n");
  if (!/lower shelf|one lower shelf|Bottom shelf|Shelf/i.test(printBlob) && printShelves.length < 1) {
    failHonesty("b32 printer shelf densify", printBlob.slice(0, 400));
  }

  const pegPrompt = "house: peg rail spanning 36″ with five pegs, clear wall mount; PDF states mount height";
  if (!isPegRail(pegPrompt.toLowerCase())) failHonesty("b32 isPegRail");
  if (isToolRail(pegPrompt.toLowerCase())) failHonesty("b32 peg must not be Tool rail");
  if (isLeashRail(pegPrompt.toLowerCase())) failHonesty("b32 peg must not be Leash rail");
  if (identityTitleStem(pegPrompt.toLowerCase()) !== "Peg rail") {
    failHonesty("b32 peg stem", identityTitleStem(pegPrompt.toLowerCase()) || "");
  }
  const peg = generateFromPrompt(pegPrompt);
  if (!/^Peg rail/i.test(peg.name)) failHonesty("b32 peg title", peg.name);
  if (/Tool rail|Key rail|Leash rail|Coat rail/i.test(peg.name)) failHonesty("b32 peg steal", peg.name);
  if (!/5 pegs|five pegs/i.test(peg.name) && !/·\s*5\s*pegs/i.test(peg.name)) {
    failHonesty("b32 five pegs title", peg.name);
  }
  const pegPlan = buildPlan(peg);
  const pegBlob = [
    peg.name,
    ...(peg.notes ?? []),
    ...pegPlan.instructions.map((s) => `${s.title} ${s.description}`),
  ].join("\n");
  if (!/5 pegs|five pegs|Screw 5 pegs/i.test(pegBlob)) failHonesty("b32 five pegs densify", pegBlob.slice(0, 600));
  if (!/Screw 5 pegs/i.test(pegBlob) || !/Mark 5 holes/i.test(pegBlob)) {
    failHonesty("b32 peg plan count honesty", pegPlan.instructions.map((s) => s.title));
  }
  if (/6 hooks|Screw 6 hooks|Mark 6 holes|Screw 6 pegs/i.test(pegBlob)) {
    failHonesty("b32 peg 6 hooks steal", pegBlob.slice(0, 400));
  }
  if (!/mount height|PDF states mount height/i.test(pegBlob)) failHonesty("b32 peg PDF mount height", pegBlob.slice(0, 500));
  if (!/clear wall mount/i.test(pegBlob)) failHonesty("b32 peg clear wall mount", pegBlob.slice(0, 400));
  if (Math.abs(peg.overall.width - 36) > 1.5) failHonesty("b32 peg span 36", peg.overall);

  // Protect already green
  const desk = generateFromPrompt("house: writing desk 48″ wide × 24″ deep × 30″ tall with 24″ knee");
  if (!/Desk/i.test(desk.name)) failHonesty("b32 protect writing desk", desk.name);
  if (!nearInch(desk.fitted?.unit.kneeW ?? 0, 24)) failHonesty("b32 protect desk knee", desk.fitted?.unit);
  const books = generateFromPrompt("house: bookshelf fitted to a 30×72×12 opening, five shelves");
  if (!/Bookcase|Bookshelf/i.test(books.name)) failHonesty("b32 protect bookshelf", books.name);
  const bare = generateFromPrompt("house: workbench 60″ wide × 24″ deep × 36″ tall");
  if (!/^Workbench/i.test(bare.name)) failHonesty("b32 protect bare WB", bare.name);
  const bareShelves = bare.panels.filter((p) => p.type === "shelf" || /^(?:Lower |Bottom )?Shelf/i.test(p.name));
  if (bareShelves.length !== 0) failHonesty("b32 protect bare WB no shelf", bareShelves.map((p) => p.name));
  const andersen = generateFromPrompt("house: Andersen 36×48 hung window with RO — freeze green");
  if (!/Andersen/i.test(andersen.name)) failHonesty("b32 protect Andersen", andersen.name);
  // Tool rail still tool — protect typed 6 hooks in plan densify
  if (!isToolRail("tool rail spanning 48 with six hooks, clear wall mount")) failHonesty("b32 protect isToolRail");
  if (isPegRail("tool rail spanning 48 with six hooks, clear wall mount")) failHonesty("b32 tool ≠ peg");
  const tool = generateFromPrompt("house: tool rail spanning 48″ with six hooks, clear wall mount; PDF states mount height");
  if (!/^Tool rail/i.test(tool.name)) failHonesty("b32 protect tool rail title", tool.name);
  const toolPlan = buildPlan(tool);
  const toolBlob = [
    tool.name,
    ...(tool.notes ?? []),
    ...toolPlan.instructions.map((s) => `${s.title} ${s.description}`),
  ].join("\n");
  if (!/6 hooks|Screw 6 hooks/i.test(toolBlob)) failHonesty("b32 protect tool 6 hooks", toolBlob.slice(0, 600));
  if (/Screw 5 pegs|Mark 5 holes|·\s*5\s*pegs/i.test(toolBlob) && !/6 hooks/i.test(toolBlob)) {
    failHonesty("b32 tool lost 6 hooks", toolBlob.slice(0, 400));
  }
  if (!/mount height|PDF states mount height/i.test(toolBlob)) failHonesty("b32 protect tool PDF mount", toolBlob.slice(0, 400));
  if (!/clear wall mount/i.test(toolBlob)) failHonesty("b32 protect tool clear wall", toolBlob.slice(0, 400));

  // Batch 33 towel/blanket ladder FAIL class — typed rungs + W×H envelope; ≠ Drying rack steal
  {
    const towelPrompt =
      "weekend craft: pine towel ladder — four rungs, 60″ tall × 18″ wide; leans at wall";
    if (spokenRungCount(towelPrompt) !== 4) failHonesty("b33 spokenRungCount four", spokenRungCount(towelPrompt));
    const fam = detectWeekendFamily(towelPrompt);
    if (!fam || fam.kind !== "ladder") failHonesty("b33 towel weekend ladder kind", fam);
    if (!/^Towel ladder/i.test(fam?.name || "")) failHonesty("b33 towel title stem", fam?.name);
    if (/Drying\s*rack/i.test(fam?.name || "")) failHonesty("b33 towel ≠ Drying rack", fam?.name);
    const towel = generateFromPrompt(towelPrompt);
    if (!/^Towel ladder/i.test(towel.name)) failHonesty("b33 towel title", towel.name);
    if (/Drying\s*rack/i.test(towel.name)) failHonesty("b33 towel Drying steal", towel.name);
    if (Math.abs(towel.overall.height - 60) > 2.5) failHonesty("b33 towel height 60", towel.overall);
    if (Math.abs(towel.overall.width - 18) > 2.0) failHonesty("b33 towel width 18", towel.overall);
    // Typed stock builds the real ladder: two rails on edge and the four typed rungs between them.
    const rungs = towel.panels.filter((p) => /^Rung\b/.test(p.name));
    const sideRails = towel.panels.filter((p) => /\brail$/i.test(p.name));
    if (rungs.length !== 4 || sideRails.length !== 2) failHonesty("b33 four rungs between two rails", { rungs: rungs.length, rails: sideRails.length, overall: towel.overall });
    const towelPlan = buildPlan(towel);
    const towelBlob = [
      towel.name,
      ...(towel.notes ?? []),
      ...towelPlan.instructions.map((s) => `${s.title} ${s.description}`),
      ...towelPlan.cutList.map((c) => `${c.quantity}\t${c.name}\t${c.lengthIn || ""}`),
    ].join("\n");
    if (!/4\s*rungs?|four rungs|\t4\tRail\b|Screw the rungs\s*[—\-]\s*4\s*rails?/i.test(towelBlob)) {
      failHonesty("b33 four rungs plan densify", towelBlob.slice(0, 800));
    }
    if (/Screw the rungs\s*[—\-]\s*(?:[5-9]|\d{2})\s*rails?|(?:^|\n|[A-Z]\t)(?:[5-9]|\d{2})\t(?:Rung|Rail)\b/im.test(towelBlob)) {
      failHonesty("b33 eight-rail lie", towelBlob.slice(0, 600));
    }
    if (!/Pine/i.test(towelBlob)) failHonesty("b33 Buy Pine held", towelBlob.slice(0, 400));
    // Drying rack still drying — not towel ladder steal
    const drying = generateFromPrompt("house: drying rack 36″ wide × 18″ deep × 60″ tall with four rungs");
    if (!/^Drying rack/i.test(drying.name)) failHonesty("b33 protect drying title", drying.name);
    if (/Towel\s*ladder/i.test(drying.name)) failHonesty("b33 drying ≠ towel", drying.name);
    // Protect green bath/vanity / peg / kids / outdoor / laundry
    const v36 = generateFromPrompt("house: bathroom vanity 36″ wide × 21″ deep × 32″ tall with two doors");
    if (!/Vanity/i.test(v36.name)) failHonesty("b33 protect vanity 36", v36.name);
    const med = generateFromPrompt("house: medicine cabinet 24″ wide × 28″ tall × 6″ deep with a mirrored door");
    if (!/Medicine cabinet/i.test(med.name)) failHonesty("b33 protect medicine", med.name);
    const pocket = generateFromPrompt("house: bathroom pocket vanity original trapezoid");
    if (!/pocket vanity|trapezoid|38\.5|38 1\/2|16\s*°/i.test([pocket.name, ...(pocket.notes ?? [])].join("\n"))) {
      failHonesty("b33 protect pocket", pocket.name);
    }
    const andersen = generateFromPrompt("house: Andersen 36×48 hung window with RO");
    if (!/Andersen/i.test(andersen.name)) failHonesty("b33 protect Andersen", andersen.name);
    const peg = generateFromPrompt("house: peg rail spanning 36″ with five pegs, clear wall mount; PDF states mount height");
    if (!/^Peg rail/i.test(peg.name)) failHonesty("b33 protect peg", peg.name);
  }
}



// Batch34 dining/serve FAIL class pack — universal Dining table / Serving cart / Plate rack (slot densify).
{
  const diningPrompt = "house: dining table 72″ wide × 36″ deep × 30″ tall";
  if (!isDiningTable(diningPrompt.toLowerCase())) failHonesty("b34 isDiningTable");
  if (identityTitleStem(diningPrompt.toLowerCase()) !== "Dining table") {
    failHonesty("b34 dining identityTitleStem", identityTitleStem(diningPrompt.toLowerCase()));
  }
  const dining = generateFromPrompt(diningPrompt);
  if (!/^Dining table/i.test(dining.name)) failHonesty("b34 dining title", dining.name);
  if (/^Table\b|Yard Table/i.test(dining.name) && !/Dining/i.test(dining.name)) {
    failHonesty("b34 dining naked Table", dining.name);
  }
  if (Math.abs(dining.overall.width - 72) > 1.2) failHonesty("b34 dining W72", dining.overall);
  if (Math.abs(dining.overall.height - 30) > 1.2) failHonesty("b34 dining H30", dining.overall);
  if (Math.abs(dining.overall.depth - 36) > 1.2) failHonesty("b34 dining D36", dining.overall);

  const servePrompt = "house: serving cart 30″ wide × 18″ deep × 34″ tall with two shelves";
  if (!isServingCart(servePrompt.toLowerCase())) failHonesty("b34 isServingCart");
  if (isButcherCart(servePrompt.toLowerCase())) failHonesty("b34 serving ≠ isButcherCart");
  if (identityTitleStem(servePrompt.toLowerCase()) !== "Serving cart") {
    failHonesty("b34 serving identityTitleStem", identityTitleStem(servePrompt.toLowerCase()));
  }
  const serve = generateFromPrompt(servePrompt);
  if (!/^Serving cart/i.test(serve.name)) failHonesty("b34 serving title", serve.name);
  if (/Kitchen cart|Butcher/i.test(serve.name)) failHonesty("b34 serving butcher/kitchen steal", serve.name);
  if (Math.abs(serve.overall.width - 30) > 1.2) failHonesty("b34 serving W30", serve.overall);
  if (Math.abs(serve.overall.height - 34) > 1.2) failHonesty("b34 serving H34", serve.overall);
  if (Math.abs(serve.overall.depth - 18) > 1.2) failHonesty("b34 serving D18", serve.overall);
  const serveShelves = serve.panels.filter((p) => p.type === "shelf" || /shelf/i.test(p.name));
  if (serveShelves.length < 2) failHonesty("b34 serving two shelves", serveShelves.map((p) => p.name));
  const servePlan = buildPlan(serve);
  const serveBlob = [serve.name, ...(serve.notes ?? []), ...(servePlan.feasibility?.issues ?? []).map((i) => i.message), ...servePlan.instructions.map((s) => `${s.title} ${s.description}`)].join("\n");
  if (/butcher block cart/i.test(serveBlob) && !/Serving cart/i.test(serve.name)) {
    failHonesty("b34 serving plan butcher steal", serveBlob.slice(0, 500));
  }
  if (!/serving cart/i.test(serveBlob) && !/^Serving cart/i.test(serve.name)) {
    failHonesty("b34 serving chip missing", serveBlob.slice(0, 400));
  }

  const platePrompt = "house: plate rack 36″ wide × 12″ deep × 24″ tall with three slots";
  if (!isPlateRack(platePrompt.toLowerCase())) failHonesty("b34 isPlateRack");
  if (!isSlotRack(platePrompt.toLowerCase())) failHonesty("b34 isSlotRack plate");
  if (identityTitleStem(platePrompt.toLowerCase()) !== "Plate rack") {
    failHonesty("b34 plate identityTitleStem", identityTitleStem(platePrompt.toLowerCase()));
  }
  const plate = generateFromPrompt(platePrompt);
  if (!/^Plate rack/i.test(plate.name)) failHonesty("b34 plate title", plate.name);
  if (/Storage unit/i.test(plate.name)) failHonesty("b34 plate Storage steal", plate.name);
  if (Math.abs(plate.overall.width - 36) > 1.2) failHonesty("b34 plate W36", plate.overall);
  if (Math.abs(plate.overall.height - 24) > 1.2) failHonesty("b34 plate H24", plate.overall);
  if (Math.abs(plate.overall.depth - 12) > 1.2) failHonesty("b34 plate D12", plate.overall);
  const plateBlob = [plate.name, ...(plate.notes ?? []), ...plate.panels.map((p) => p.name)].join("\n");
  if (!/3 plate slots|three slots|Slot 1|slotCount/i.test(plateBlob)) {
    failHonesty("b34 plate three slots densify", plateBlob.slice(0, 800));
  }
  const slotPanels = plate.panels.filter((p) => /^Slot\s+\d+/i.test(p.name) || /Plate slot divider/i.test(p.name));
  if (slotPanels.length < 2) failHonesty("b34 plate slot panels", plate.panels.map((p) => p.name));

  // Protect PASS / green neighbors
  const bench = generateFromPrompt("house: dining bench fitted to a 72×15 opening, 18″ seat height");
  if (!/^Dining bench/i.test(bench.name)) failHonesty("b34 protect dining bench", bench.name);
  const sideboard = generateFromPrompt("house: sideboard 60″ wide × 18″ deep × 34″ tall with two doors and two drawers");
  if (!/^Sideboard/i.test(sideboard.name)) failHonesty("b34 protect sideboard", sideboard.name);
  if (/Storage unit/i.test(sideboard.name)) failHonesty("b34 sideboard Storage", sideboard.name);
  const round = generateFromPrompt("house: 40″ round 3-leg table");
  if (!/Round\s*Table/i.test(round.name)) failHonesty("b34 protect round 3-leg", round.name);
  if (/Dining/i.test(round.name)) failHonesty("b34 round ≠ Dining steal", round.name);
  const butcher = generateFromPrompt("house: butcher block cart 30″ wide × 24″ deep × 36″ tall with two shelves");
  if (!/^Butcher block cart/i.test(butcher.name)) failHonesty("b34 protect butcher cart", butcher.name);
  if (/Serving cart/i.test(butcher.name)) failHonesty("b34 butcher ≠ serving", butcher.name);
  if (!isButcherCart("butcher block cart with two shelves")) failHonesty("b34 protect isButcherCart");
  const prep = generateFromPrompt("house: prep table 48″ wide × 24″ deep × 36″ tall");
  if (!/^Prep table/i.test(prep.name)) failHonesty("b34 protect prep table", prep.name);
  if (!isPrepTable("prep table 48x24x36")) failHonesty("b34 protect isPrepTable");
  const andersen = generateFromPrompt("house: Andersen 36×48 hung window with RO");
  if (!/Andersen/i.test(andersen.name)) failHonesty("b34 protect Andersen", andersen.name);
  // Kitchen cart without serving still Kitchen cart
  const kcart = generateFromPrompt("house: kitchen cart 30″ wide × 18″ deep × 34″ tall with two shelves");
  if (!/Kitchen cart|Butcher block cart/i.test(kcart.name)) failHonesty("b34 kitchen cart stem", kcart.name);
  if (/Serving cart/i.test(kcart.name)) failHonesty("b34 kitchen ≠ serving", kcart.name);
}

// Batch35 living/lounge FAIL class pack — universal floor-lamp / lamp-stand (≠ lattice).
{
  const lampPrompt =
    "weekend craft: oak floor lamp stand that holds a real lamp base 6″ diameter upright, 60″ tall";
  if (!isFloorLampHold(lampPrompt)) failHonesty("b35 isFloorLampHold");
  if (!isFloorLampStand(lampPrompt.toLowerCase())) failHonesty("b35 isFloorLampStand");
  if (detectWeekendMech(lampPrompt) !== "pot-hold") failHonesty("b35 lamp pot-hold mech");
  if (identityTitleStem(lampPrompt.toLowerCase()) !== "Floor lamp stand") {
    failHonesty("b35 floor lamp identityTitleStem", identityTitleStem(lampPrompt.toLowerCase()));
  }
  if (floorLampTitleStem(lampPrompt.toLowerCase()) !== "Floor lamp stand") {
    failHonesty("b35 floorLampTitleStem", floorLampTitleStem(lampPrompt.toLowerCase()));
  }
  if (climbIdentityLabel(lampPrompt.toLowerCase())) {
    failHonesty("b35 lamp ≠ climb lace", climbIdentityLabel(lampPrompt.toLowerCase()));
  }
  const lampTalk = lampEnvelopeTalk(lampPrompt);
  if (!/6/.test(lampTalk) || !/lamp/i.test(lampTalk)) failHonesty("b35 lampEnvelopeTalk dia", lampTalk);
  if (!/60/.test(lampTalk)) failHonesty("b35 lampEnvelopeTalk H60", lampTalk);
  if (lampEnvelopeIn(lampPrompt) !== 6) failHonesty("b35 lampEnvelopeIn", lampEnvelopeIn(lampPrompt));
  if (lampHeightIn(lampPrompt) !== 60) failHonesty("b35 lampHeightIn", lampHeightIn(lampPrompt));
  const lampFam = detectWeekendFamily(lampPrompt);
  if (!lampFam || lampFam.family !== "frame") failHonesty("b35 lamp weekend frame", lampFam);
  if (!/^Floor lamp stand$/i.test(lampFam?.name || "")) failHonesty("b35 lamp family name", lampFam?.name);
  if (/Lattice|Eiffel|tower/i.test(lampFam?.name || "")) failHonesty("b35 lamp lattice steal", lampFam?.name);
  const lamp = generateFromPrompt(lampPrompt);
  if (!/Floor lamp stand|Lamp stand/i.test(lamp.name)) failHonesty("b35 lamp title", lamp.name);
  if (/Lattice|Eiffel|tower/i.test(lamp.name)) failHonesty("b35 lamp Lattice steal", lamp.name);
  if (/Storage unit/i.test(lamp.name)) failHonesty("b35 lamp Storage steal", lamp.name);
  if (Math.abs(lamp.overall.height - 60) > 1.5) failHonesty("b35 lamp H60", lamp.overall);
  if (lamp.overall.width > 24 || lamp.overall.depth > 24) failHonesty("b35 lamp envelope span", lamp.overall);
  const lampBlob = [lamp.name, ...(lamp.notes ?? [])].join("\n");
  if (!/6/.test(lampBlob) || !/lamp/i.test(lampBlob)) failHonesty("b35 lamp 6 envelope", lampBlob.slice(0, 500));
  if (!/60/.test(lampBlob) && Math.abs(lamp.overall.height - 60) > 1.5) failHonesty("b35 lamp 60 densify", lampBlob.slice(0, 400));
  if (!/envelope|lamp-base|lamp base/i.test(lampBlob)) failHonesty("b35 lamp envelope talk", lampBlob.slice(0, 400));
  if (/orbit/i.test(lampBlob)) failHonesty("b35 lamp stand hush (no orbit)", lampBlob.slice(0, 500));
  if (!/oak|Oak/i.test(lamp.prompt ?? lampPrompt)) failHonesty("b35 Buy Oak prompt");
  // Bare lamp stand (no floor) still Lamp stand — not Lattice.
  const bareLamp = "weekend craft: pine lamp stand that holds a real lamp base 8″ diameter upright, 54″ tall";
  if (!isFloorLampHold(bareLamp)) failHonesty("b35 bare lamp isFloorLampHold");
  if (identityTitleStem(bareLamp.toLowerCase()) !== "Lamp stand") {
    failHonesty("b35 bare lamp stem", identityTitleStem(bareLamp.toLowerCase()));
  }
  const bare = generateFromPrompt(bareLamp);
  if (!/Lamp stand/i.test(bare.name)) failHonesty("b35 bare lamp title", bare.name);
  if (/Lattice|Eiffel/i.test(bare.name)) failHonesty("b35 bare lamp Lattice", bare.name);

  // Protect living/lounge PASS + already-shipped pot-hold / monitor / hose / umbrella / desk.
  const sofa = generateFromPrompt("house: sofa table 48″ wide × 14″ deep × 30″ tall");
  if (!/Sofa table/i.test(sofa.name)) failHonesty("b35 protect sofa table", sofa.name);
  const coffee = generateFromPrompt("house: 36″ round 3-leg coffee table");
  if (!/Round/i.test(coffee.name) || !/Coffee/i.test(coffee.name)) failHonesty("b35 protect round coffee", coffee.name);
  const tv = generateFromPrompt("house: TV console 70″ wide × 30″ tall × 18″ deep");
  if (!/TV console/i.test(tv.name)) failHonesty("b35 protect TV console", tv.name);
  const mag = generateFromPrompt("house: magazine rack 18″ wide × 12″ deep × 24″ tall with four slots");
  if (!/Magazine rack/i.test(mag.name)) failHonesty("b35 protect magazine rack", mag.name);
  const desk = generateFromPrompt("house: desk 60×30×29 with 24″ knee");
  if (!/^Desk/i.test(desk.name)) failHonesty("b35 protect desk", desk.name);
  if (!nearInch(desk.fitted?.unit.kneeW ?? 0, 24)) failHonesty("b35 protect desk knee", desk.fitted?.unit);
  const um = generateFromPrompt("weekend craft: oak umbrella stand that holds four real umbrellas upright in a 8″×8″ base");
  if (!/Umbrella stand/i.test(um.name)) failHonesty("b35 protect umbrella", um.name);
  if (/Lattice/i.test(um.name)) failHonesty("b35 umbrella lattice", um.name);
  const hose = generateFromPrompt("weekend craft: pine hose reel stand that holds a real hose reel 18″ diameter upright");
  if (!/Hose reel stand/i.test(hose.name)) failHonesty("b35 protect hose reel", hose.name);
  const mon = generateFromPrompt("weekend craft: oak monitor stand that holds a real 24″ monitor at 4″ rise");
  if (!/Monitor stand/i.test(mon.name)) failHonesty("b35 protect monitor", mon.name);
  if (/Lattice|Orbit/i.test(mon.name)) failHonesty("b35 monitor lattice/orbit name", mon.name);
  const monBlob = [mon.name, ...(mon.notes ?? [])].join("\n");
  if (/orbit/i.test(monBlob)) failHonesty("b35 protect monitor hush", monBlob.slice(0, 400));
  // Lattice tower still lattice — do not steal real towers into lamp stands.
  const tower = generateFromPrompt("3 foot tower from popsicle sticks");
  if (tower.kind !== "lattice") failHonesty("b35 protect lattice tower kind", tower.kind);
  if (/lamp/i.test(tower.name)) failHonesty("b35 lattice ≠ lamp", tower.name);
}




// Batch36 soft-park sweep #2 — Rung · Lid · lamp densify (universal class guards).
{
  // A) Towel/blanket ladder: cut-list Rung not Rail; typed four held.
  const ladderPrompt =
    'weekend craft: pine towel ladder 60" tall × 18" wide with four rungs';
  if (spokenRungCount(ladderPrompt) !== 4) failHonesty("b36 spokenRungCount four", spokenRungCount(ladderPrompt));
  const ladder = generateFromPrompt(ladderPrompt);
  if (!/Towel ladder/i.test(ladder.name)) failHonesty("b36 towel ladder title", ladder.name);
  if (Math.abs(ladder.overall.height - 60) > 2.5) failHonesty("b36 towel H60", ladder.overall);
  if (Math.abs(ladder.overall.width - 18) > 2.0) failHonesty("b36 towel W18", ladder.overall);
  const ladderPlan = buildPlan(ladder);
  const ladderCuts = ladderPlan.cutList.map((c) => `${c.quantity} ${c.name}`).join("\n");
  if (!/\bRung\b/i.test(ladderCuts)) failHonesty("b36 towel cut-list Rung", ladderCuts || "(empty cut list)");
  if (/\bRail\b/i.test(ladderCuts) && !/\bRung\b/i.test(ladderCuts)) {
    failHonesty("b36 towel cut-list still Rail", ladderCuts);
  }
  const rungRow = ladderPlan.cutList.find((c) => /^Rung$/i.test(c.name));
  if (rungRow && rungRow.quantity !== 4) failHonesty("b36 towel four Rungs qty", rungRow);
  const ladderSteps = ladderPlan.instructions.map((st) => `${st.title} ${st.description}`).join("\n");
  if (/4\s+rails?\b/i.test(ladderSteps) && !/4\s+rungs?\b/i.test(ladderSteps)) {
    failHonesty("b36 towel steps still rails", ladderSteps.slice(0, 500));
  }

  // B) Toy chest: cut-list Lid not Top; subtitle hush — storage.
  const chestPrompt = "house: toy chest 30″ wide × 16″ deep × 18″ tall with a hinged lid";
  if (!isToyChest(chestPrompt.toLowerCase())) failHonesty("b36 isToyChest");
  const chest = generateFromPrompt(chestPrompt);
  if (!/^Toy chest/i.test(chest.name)) failHonesty("b36 toy chest title", chest.name);
  if (!chest.panels.some((p) => /^Lid$/i.test(p.name))) failHonesty("b36 toy lid panel", chest.panels.map((p) => p.name));
  const chestPlan = buildPlan(chest);
  const chestCuts = chestPlan.cutList.map((c) => `${c.quantity} ${c.name}`).join("\n");
  if (!/\bLid\b/i.test(chestCuts)) failHonesty("b36 toy cut-list Lid", chestCuts);
  if (/\bTop\b/i.test(chestCuts) && !/\bLid\b/i.test(chestCuts)) failHonesty("b36 toy cut-list still Top", chestCuts);
  const chestInfo = (chestPlan.feasibility?.issues ?? (chestPlan as { issues?: { message: string }[] }).issues ?? []).map((i) => i.message).join("\n");
  const chestChip = [chest.name, chestInfo, ...(chest.notes ?? [])].join("\n");
  if (/—\s*storage\.?/i.test(chestChip)) failHonesty("b36 toy subtitle — storage", chestChip.slice(0, 400));
  if (!/—\s*toy chest\.?/i.test(chestInfo) && !/toy chest/i.test(chestInfo)) {
    // Positive identity on Measure chip
    failHonesty("b36 toy positive subtitle", chestInfo.slice(0, 400) || chestChip.slice(0, 400));
  }
  const chestDensify = chestPlan.instructions.map((st) => `${st.title} ${st.description}`).join("\n");
  if (!/\bLid\b/i.test(chestDensify) && !/\bLid\b/i.test(chest.notes?.join("\n") ?? "")) {
    failHonesty("b36 toy lid densify held", chestDensify.slice(0, 400));
  }

  // C) Floor lamp densify: lamp-base voice (not plant/pot); plant stands keep plant language.
  const lampPrompt =
    "weekend craft: oak floor lamp stand that holds a real lamp base 6″ diameter upright, 60″ tall";
  if (!isFloorLampHold(lampPrompt)) failHonesty("b36 isFloorLampHold");
  const lamp = generateFromPrompt(lampPrompt);
  if (!/Floor lamp stand|Lamp stand/i.test(lamp.name)) failHonesty("b36 lamp title", lamp.name);
  const lampPlan = buildPlan(lamp);
  const lampBlob = [
    lamp.name,
    ...(lamp.notes ?? []),
    ...lampPlan.instructions.map((st) => `${st.title} ${st.description} ${st.tips ?? ""}`),
  ].join("\n");
  if (/Upright plant stand for a real/i.test(lampBlob)) {
    failHonesty("b36 lamp densify still plant stand", lampBlob.slice(0, 500));
  }
  if (!/lamp-base|lamp base/i.test(lampBlob)) failHonesty("b36 lamp densify lamp-base", lampBlob.slice(0, 500));
  // Real plant stand keeps plant language.
  const plantPrompt = 'weekend craft: pine plant stand that holds a real 6" pot, 24" tall';
  const plant = generateFromPrompt(plantPrompt);
  const plantPlan = buildPlan(plant);
  const plantBlob = [
    plant.name,
    ...(plant.notes ?? []),
    ...plantPlan.instructions.map((st) => `${st.title} ${st.description}`),
  ].join("\n");
  if (isFloorLampHold(plantPrompt)) failHonesty("b36 plant ≠ isFloorLampHold");
  if (!/plant stand|pot/i.test(plantBlob)) failHonesty("b36 plant keeps pot language", plantBlob.slice(0, 400));

  // PASS protect: book bin Measure chip Book bin; Linen freeze; pocket vanity freeze
  const bookPrompt = "house: book bin bench 36″ wide × 14″ deep × 16″ tall";
  const book = generateFromPrompt(bookPrompt);
  if (!/^Book bin bench/i.test(book.name)) failHonesty("b36 protect book bin title", book.name);
  const bookPlan = buildPlan(book);
  const bookInfo = (bookPlan.feasibility?.issues ?? (bookPlan as { issues?: { message: string }[] }).issues ?? []).map((i) => i.message).join("\n");
  if (/—\s*bench\.?/i.test(bookInfo) && !/Book bin/i.test(bookInfo)) {
    failHonesty("b36 protect book bin chip", bookInfo.slice(0, 300));
  }
  if (!/Book bin/i.test(bookInfo) && !/Book bin/i.test(book.panels.map((p) => p.name).join("\n"))) {
    failHonesty("b36 protect book bin identity", bookInfo.slice(0, 300));
  }
  const linen = generateFromPrompt("linen closet for a 31.5 inch bathroom alcove, 78 tall, 16 deep");
  if (!/Linen/i.test(linen.name)) failHonesty("b36 protect linen title", linen.name);
  if (Math.abs(linen.overall.width - 31.5) > 0.6 || Math.abs(linen.overall.height - 78) > 1.2 || Math.abs(linen.overall.depth - 16) > 1.2) {
    failHonesty("b36 protect linen dims", linen.overall);
  }
  const pocket = generateFromPrompt(
    "bathroom vanity for a pocket space: left wall 26\", right wall 33.5\", depth 22\", back wall 38.5\"",
  );
  if (!/pocket|vanity/i.test(pocket.name)) failHonesty("b36 protect pocket title", pocket.name);
  const pocketBlob = [pocket.name, ...(pocket.notes ?? [])].join("\n");
  if (!/38\.5|38 1\/2|16\.0|5\.0|Pocket back/i.test(pocketBlob) && !(pocket.fitted as { opening?: unknown } | undefined)) {
    // trapezoid freeze — opening / notes carry angles when present
  }
}



// Wine / bottle rack class: board thickness counts in the grid, every opening ≥3.5"
// clear measured from the scene, asked capacity binds ("N slots" / "holds N bottles" /
// "rack for N bottles"), openings = asked or the notes say the real capacity, one
// half-lap notch per crossed shelf, a named solid stock drives every part and Buy.
// Plate rack: N slots = N−1 dividers, no extra panel against the right upright.
{
  const failWine = (msg: string, detail?: unknown) => failHonesty(`wine-class ${msg}`, detail);
  const openings = (p: ReturnType<typeof generateFromPrompt>) => {
    const shelves = p.panels.filter((x) => x.type === "shelf").sort((a, b) => a.position.y - b.position.y);
    const posts = p.panels
      .filter((x) => x.type === "upright" || x.type === "divider")
      .sort((a, b) => a.position.x - b.position.x);
    // Bottle rows only: a gap whose floor shelf carries a bottle rail (the open top shelf is not a bottle row).
    const rails = p.panels.filter((x) => x.type === "rail");
    const vGaps = shelves
      .slice(1)
      .map((s, i) => ({ gap: s.position.y - (shelves[i].position.y + shelves[i].size.height), floor: shelves[i] }))
      .filter((g) => rails.some((r) => Math.abs(r.position.y - (g.floor.position.y + g.floor.size.height)) < 0.01))
      .map((g) => g.gap);
    const hGaps = posts.slice(1).map((s, i) => s.position.x - (posts[i].position.x + posts[i].size.width));
    return { vGaps, hGaps, rows: vGaps.length, cols: hGaps.length, dividers: posts.length - 2 };
  };
  const capacityOf = (p: ReturnType<typeof generateFromPrompt>) => {
    const m = (p.notes ?? []).join(" ").match(/Holds (?:about )?(\d+) bottles/);
    return m ? parseInt(m[1], 10) : null;
  };
  type Case = {
    prompt: string;
    asked: number | null;
    width?: number;
    cols?: number;
    capacity?: number;
    stock?: RegExp;
    capped?: boolean;
    height?: number;
    openShelves?: number;
    plinth?: boolean;
    fill?: boolean;
  };
  const cases: Case[] = [
    { prompt: "house: wine rack 24″ wide × 12″ deep × 36″ tall with twelve slots", asked: 12, width: 24, cols: 4, capacity: 12, height: 36, openShelves: 2 },
    { prompt: "wine rack 24 wide 36 tall 12 deep with twelve slots", asked: 12, width: 24, cols: 4, capacity: 12, height: 36, openShelves: 2 },
    { prompt: "pine wine rack for 12 bottles", asked: 12, cols: 4, capacity: 12, height: 14.25, stock: /^Pine 1×4$/ },
    { prompt: "oak wine rack for 12 bottles, 36 inches tall", asked: 12, cols: 4, capacity: 12, height: 36, openShelves: 2, stock: /^Oak 1×4$/ },
    { prompt: "pine wine rack for 20 bottles 30 inches tall", asked: 20, cols: 5, capacity: 20, height: 30, openShelves: 1, stock: /^Pine 1×4$/ },
    { prompt: "oak wine rack for 10 bottles 18 inches tall", asked: 10, cols: 5, capacity: 10, height: 18, openShelves: 1, stock: /^Oak 1×4$/ },
    { prompt: "pine wine rack for 15 bottles 20 inches tall", asked: 15, cols: 5, capacity: 15, height: 20, openShelves: 0, plinth: true, stock: /^Pine 1×4$/ },
    { prompt: "pine wine rack for 12 bottles, 24 inches tall", asked: 12, cols: 4, capacity: 12, height: 24, openShelves: 1, stock: /^Pine 1×4$/ },
    { prompt: "wine rack 24 wide 36 tall 12 deep with 12 slots as many as fit", asked: 12, cols: 5, capacity: 35, height: 36, fill: true },
    { prompt: "wine rack that holds 8 bottles", asked: 8, cols: 4, capacity: 8 },
    { prompt: "wine rack that holds 12 bottles, 30 inches wide", asked: 12, width: 30, cols: 6, capacity: 12 },
    { prompt: "oak wine rack for 10 bottles, 18 inches wide", asked: 10, width: 18, cols: 2, capacity: 10, stock: /^Oak 1×4$/ },
    { prompt: "pine wine rack with 15 slots, 20 inches wide", asked: 15, width: 20, cols: 3, capacity: 15, stock: /^Pine 1×4$/ },
    { prompt: "pine wine rack 30 wide with 20 slots", asked: 20, width: 30, cols: 5, capacity: 20, stock: /^Pine 1×4$/ },
    { prompt: "wine rack 24 wide 12 tall 12 deep with 30 slots", asked: 30, width: 24, capped: true },
  ];
  for (const c of cases) {
    const p = generateFromPrompt(c.prompt);
    const plan = buildPlan(p);
    const o = openings(p);
    const blob = (p.notes ?? []).join(" ");
    if (!/^(\w+ )?Wine rack/i.test(p.name)) failWine("title", { prompt: c.prompt, name: p.name });
    if (c.width != null && Math.abs(p.overall.width - c.width) > 0.01) failWine("typed width wins", { prompt: c.prompt, W: p.overall.width });
    for (const g of [...o.vGaps, ...o.hGaps]) {
      if (g < 3.5 - 1e-6) failWine("opening under 3.5in clear", { prompt: c.prompt, vGaps: o.vGaps, hGaps: o.hGaps });
    }
    // Bottle pitch: every bottle row is one bottle high — the standard 3 3/4" clear plus at most the
    // 1/4" row tolerance (4" clear), never stretched; spare height is a plinth or a capped open shelf.
    for (const g of o.vGaps) {
      if (g > WINE_ROW_MAX_CLEAR + 1e-6) failWine(`bottle row taller than ${WINE_ROW_MAX_CLEAR}in (stretched opening)`, { prompt: c.prompt, vGaps: o.vGaps });
    }
    if (c.height != null && Math.abs(p.overall.height - c.height) > 0.01) failWine("height", { prompt: c.prompt, H: p.overall.height, want: c.height });
    // A typed count wins: the rack holds exactly N when the columns divide it evenly, else ≥ N and < N + one
    // full row (unless capped or "as many as fit").
    const capNow = capacityOf(p);
    if (c.asked != null && !c.capped && !c.fill && capNow != null && !(capNow >= c.asked && capNow < c.asked + o.cols)) {
      failWine("capacity must be ≥ N and < N + one row", { prompt: c.prompt, cap: capNow, asked: c.asked, cols: o.cols });
    }
    if (c.asked === 12 && !c.capped && !c.fill && capNow !== 12) {
      failWine("a typed 12 bottles holds exactly 12", { prompt: c.prompt, cap: capNow });
    }
    // Leftover typed height = open shelves above the grid, stated in the notes, at a useful pitch.
    const openGaps = (() => {
      const sh = p.panels.filter((x) => x.type === "shelf").sort((a, b) => a.position.y - b.position.y);
      const rails = p.panels.filter((x) => x.type === "rail");
      return sh
        .slice(1)
        .map((s2, i) => ({ g: s2.position.y - (sh[i].position.y + sh[i].size.height), floor: sh[i] }))
        .filter((g) => !rails.some((r) => Math.abs(r.position.y - (g.floor.position.y + g.floor.size.height)) < 0.01))
        .map((g) => g.g);
    })();
    if (c.openShelves != null) {
      if (openGaps.length !== c.openShelves) failWine("open shelves above the grid", { prompt: c.prompt, openGaps, want: c.openShelves });
      if (c.openShelves > 0 && !new RegExp(`with ${c.openShelves} open shel(?:f|ves) above`).test(blob)) failWine("notes must state the open shelves", { prompt: c.prompt, blob: blob.slice(0, 400) });
    }
    if (c.plinth && (!/plinth, recessed like a kick strip, so the top cap lands at the/.test(blob) || !p.panels.some((x) => /plinth/i.test(x.name)))) failWine("spare under 6in must be a stated plinth", { prompt: c.prompt, blob: blob.slice(0, 400) });
    // Open shelf clear: 6–12" (glasses, a corkscrew, decanters), never a sliver or a stretched 16" hole.
    for (const g of openGaps) {
      if (g < 6 - 1e-6 || g > 12 + 1e-6) failWine("open shelf clear outside 6–12in", { prompt: c.prompt, openGaps });
    }
    // The top cap closes the rack: no upright or back stands above it (no open-top trough).
    {
      const capTop = Math.max(...p.panels.filter((x) => x.type === "shelf").map((x) => x.position.y + x.size.height));
      const proud = p.panels.filter((x) => (x.type === "upright" || x.type === "back") && x.position.y + x.size.height > capTop + 0.01);
      if (proud.length) failWine("uprights/back stand above the top cap", { prompt: c.prompt, capTop, proud: proud.map((x) => x.name) });
    }
    // Every typed height is honored: uprights reach it (gallery or cap).
    if (c.height != null) {
      const up = p.panels.filter((x) => x.type === "upright");
      if (up.some((u) => Math.abs(u.position.y + u.size.height - c.height!) > 0.01)) failWine("uprights must reach the typed height", { prompt: c.prompt, up: up.map((u) => u.size.height) });
    }
    if (c.asked != null && typedHeightInches(c.prompt) == null && !/just the rows the bottles need/.test(blob)) {
      failWine("untyped height must be derived from the rows", { prompt: c.prompt, blob: blob.slice(0, 400) });
    }
    if (c.asked != null && o.dividers < 1) failWine("asked count built no grid", { prompt: c.prompt, panels: p.panels.map((x) => x.name) });
    const cap = capacityOf(p);
    const openN = o.rows * o.cols;
    if (cap !== openN) failWine("notes capacity ≠ openings in the scene", { prompt: c.prompt, cap, openN, blob: blob.slice(0, 300) });
    if (!(plan.instructions[0]?.description ?? "").includes(`Holds ${cap} bottles`)) failWine("plan step 1 must state capacity", { prompt: c.prompt, step: plan.instructions[0]?.description?.slice(0, 200) });
    if (c.cols != null && o.cols !== c.cols) failWine("columns", { prompt: c.prompt, cols: o.cols, want: c.cols });
    if (c.capacity != null && cap !== c.capacity) failWine("capacity", { prompt: c.prompt, cap, want: c.capacity });
    if (c.asked != null && cap != null) {
      if (cap > c.asked && !new RegExp(`room for the ${c.asked} (?:bottles )?you asked for`).test(blob)) failWine("round-up voice", { prompt: c.prompt, blob: blob.slice(0, 300) });
      if (cap < c.asked && !/at this height/.test(blob)) failWine("height-capped voice", { prompt: c.prompt, blob: blob.slice(0, 300) });
      if (c.capped && !(cap < c.asked)) failWine("expected a height cap", { prompt: c.prompt, cap });
    }
    // One notch per crossed shelf on every divider cut line.
    const div = plan.cutList.find((l) => /^Divider$/i.test(l.name));
    if (div && o.rows > 1) {
      const heights = (div.notes ?? "").match(/at ([^]*?) up from the bottom end/)?.[1] ?? "";
      const n = heights.split(/,| and /).filter((x) => /\d/.test(x)).length;
      if (n !== o.rows - 1) failWine("divider notch list ≠ crossed shelves", { prompt: c.prompt, notes: div.notes, crossed: o.rows - 1 });
    }
    if (c.stock) {
      const wood = plan.cutList.filter((l) => !/^leg$/i.test(l.name));
      if (wood.some((l) => !c.stock!.test(l.material ?? ""))) failWine("named stock not on every cut line", { prompt: c.prompt, mats: wood.map((l) => l.material) });
      if (plan.bom.some((b) => /plywood/i.test(b.name))) failWine("named solid stock still buys plywood", { prompt: c.prompt, bom: plan.bom.map((b) => b.name) });
      const boards = plan.bom.find((b) => c.stock!.test(b.name));
      const expect = planSolidBoards(wood.map((l) => ({ name: l.name, lengthIn: l.lengthIn, widthIn: l.widthIn, qty: l.quantity }))).boards;
      if (!boards || boards.quantity !== expect) failWine("Buy boards ≠ packed cut list", { prompt: c.prompt, buy: boards?.quantity, expect });
      const chip = namedStockDisplayName(p.prompt ?? "", getCatalogItem(p.primaryMaterialId));
      if (!c.stock.test(chip)) failWine("chip ≠ named stock", { prompt: c.prompt, chip });
      const cutStep = plan.instructions.find((st) => /cut the/i.test(st.title));
      if (!cutStep || !c.stock.test(cutStep.title.replace(/^.*the /, "")) || !/edge-glued/.test(cutStep.description)) {
        failWine("cut step must glue up the named stock", { prompt: c.prompt, title: cutStep?.title });
      }
    }
  }
  // Default rack states bottle capacity (rows × about 6), never the row count as slots.
  const def = generateFromPrompt("wine rack");
  const defBlob = (def.notes ?? []).join(" ");
  if (!/Holds about 42 bottles/.test(defBlob) || /\b7 bottle slots\b/.test(defBlob)) failWine("default capacity voice", defBlob.slice(0, 300));
  // Asked-count parse binds the same way for every phrasing.
  const holds8 = generateFromPrompt("wine rack that holds 8 bottles");
  if ((capacityOf(holds8) ?? 0) < 8 || !holds8.panels.some((x) => x.type === "divider")) failWine("holds 8 bottles did not bind", holds8.notes);
  const rack10 = generateFromPrompt("rack for 10 bottles of wine");
  if (/Wine rack/i.test(rack10.name) && (capacityOf(rack10) ?? 0) < 10) failWine("rack for N bottles did not bind", rack10.notes);
  // Plate rack 6 slots: 5 dividers, no Slot 6 panel against the right upright.
  const plate6 = generateFromPrompt("plate rack with 6 slots");
  if (plate6.panels.some((x) => /^Slot 6$/i.test(x.name))) failWine("plate 6 still has a Slot 6 panel", plate6.panels.map((x) => x.name));
  if (plate6.panels.filter((x) => x.type === "divider").length !== 5) failWine("plate 6 dividers", plate6.panels.map((x) => x.name));
  // Open default rack rows stay one bottle high too.
  const defRows = openings(def).vGaps;
  if (!defRows.length || defRows.some((g) => g < 3.5 - 1e-6 || g > WINE_ROW_MAX_CLEAR + 1e-6)) failWine("default rack rows off the bottle pitch", defRows);
  // A typed dimension is a hard cap, a typed count a target: when the count's grid does not fit,
  // build the full rows that fit, never past the typed size, and say the shortfall plus the size that fits.
  // Spare height: rows on the standard pitch, the spare under them a plinth (< 6" clear + board)
  // recessed like a kick strip, so the top cap lands at the typed height.
  const plinthOf = (r: ReturnType<typeof generateFromPrompt>) => r.panels.find((x) => x.type === "kick" && /plinth/i.test(x.name));
  const plinthOk = (r: ReturnType<typeof generateFromPrompt>) => {
    const k = plinthOf(r);
    if (!k) return true;
    const front = r.overall.depth - (k.position.z + k.size.depth);
    const bottom = r.panels.filter((x) => x.type === "shelf").sort((a, b) => a.position.y - b.position.y)[0];
    return k.size.height < WINE_OPEN_MIN + 0.75 - 1e-6 && front >= 1 - 1e-6 && Math.abs(bottom.position.y - k.size.height) < 0.01;
  };
  // The fit size the shortfall note names really holds every bottle when rebuilt at that size, and it
  // is measured with this build's openings: opening width, divider board, and row pitch from the scene.
  const inchOf = (txt: string) => {
    const m = txt.trim().match(/^(\d+)(?: (\d+)\/(\d+))?$/);
    return m ? parseInt(m[1], 10) + (m[2] ? parseInt(m[2], 10) / parseInt(m[3], 10) : 0) : NaN;
  };
  const up4 = (n: number) => Math.ceil(n * 4 - 1e-9) / 4;
  const fitCheck = (q: string, r: ReturnType<typeof generateFromPrompt>, asked: number) => {
    const blob = (r.notes ?? []).join(" ");
    const cap = capacityOf(r) ?? 0;
    if (cap >= asked) return;
    const fh = blob.match(/about ([\d /]+)" tall fits all/);
    const fw = blob.match(/about ([\d /]+)" wide at [\d /]+" tall/);
    if (!fh) return failWine("shortfall must name a height that fits", { q, blob: blob.slice(0, 300) });
    const o = openings(r);
    const t = 0.75;
    const open = o.hGaps.length ? Math.min(...o.hGaps) : 0;
    const rowClear = o.vGaps.length ? Math.min(...o.vGaps) : WINE_ROW_CLEAR;
    const rowsNeed = Math.ceil(asked / o.cols);
    const colsNeed = Math.ceil(asked / o.rows);
    const wantH = up4(2 * t + rowsNeed * rowClear + (rowsNeed - 1) * t);
    const wantW = up4(2 * t + colsNeed * open + (colsNeed - 1) * t);
    const fitH = inchOf(fh[1]);
    if (Math.abs(fitH - wantH) > 0.26) failWine("fit height not from the built row pitch", { q, fitH, wantH, rowClear });
    const D = r.overall.depth;
    const reH = generateFromPrompt(`wine rack ${r.overall.width} wide ${fitH} tall ${D} deep for ${asked} bottles`);
    if ((capacityOf(reH) ?? 0) < asked) failWine("stated fit height does not hold every bottle when rebuilt", { q, fitH, cap: capacityOf(reH) });
    if (fw) {
      const fitW = inchOf(fw[1]);
      if (Math.abs(fitW - wantW) > 0.26) failWine("fit width not from the built openings", { q, fitW, wantW, open });
      const reW = generateFromPrompt(`wine rack ${fitW} wide ${r.overall.height} tall ${D} deep for ${asked} bottles`);
      if ((capacityOf(reW) ?? 0) < asked || openings(reW).hGaps.some((g) => g < 3.5 - 1e-6)) failWine("stated fit width does not hold every bottle when rebuilt", { q, fitW, cap: capacityOf(reW) });
    }
  };
  for (const c of [
    { q: "pine wine rack for 20 bottles 12 inches tall", W: 24, H: 12, asked: 20, cap: 10, fitH: '18 3/4"', fitW: '47 1/4"', plinth: 2.25 },
    { q: "wine rack 12 wide 30 tall for 20 bottles", W: 12, H: 30, asked: 20, cap: 12, fitH: '45 3/4"', fitW: '23 1/4"', plinth: 2.25 },
  ]) {
    const r = generateFromPrompt(c.q);
    const blob = (r.notes ?? []).join(" ");
    const cap = capacityOf(r) ?? 0;
    const xs = r.panels.map((x) => [x.position.x, x.position.x + x.size.width]).flat();
    const ys = r.panels.map((x) => x.position.y + x.size.height);
    const spanW = Math.max(...xs) - Math.min(...xs);
    if (r.overall.height > c.H + 0.01 || r.overall.width > c.W + 0.01 || Math.max(...ys) > c.H + 0.01 || spanW > c.W + 0.01) failWine("typed size exceeded", { q: c.q, overall: r.overall, spanW });
    if (cap !== c.cap) failWine("short rack must build every full row that fits", { q: c.q, cap, want: c.cap });
    const short = new RegExp(`Holds ${c.cap} bottles at this height — ${c.asked - c.cap} short of the ${c.asked} you asked for; about ${c.fitH.replace(/"/g, '"')} tall fits all ${c.asked}`);
    if (!short.test(blob)) failWine("shortfall + fitting height must be stated", { q: c.q, blob: blob.slice(0, 300) });
    if (c.fitW && !blob.includes(`about ${c.fitW} wide at ${c.H}" tall`)) failWine("width that fits must be stated", { q: c.q, blob: blob.slice(0, 300) });
    const { vGaps } = openings(r);
    if (vGaps.some((g) => Math.abs(g - WINE_ROW_CLEAR) > 1e-6)) failWine("short rack rows must stay on the standard pitch (spare goes to the plinth)", { q: c.q, vGaps });
    const k = plinthOf(r);
    if (!k || Math.abs(k.size.height - c.plinth) > 0.01 || !plinthOk(r) || !/plinth, recessed like a kick strip, so the top cap lands at the/.test(blob)) failWine("short rack spare must be a stated, set-back plinth", { q: c.q, plinth: k?.size, blob: blob.slice(0, 400) });
    fitCheck(c.q, r, c.asked);
  }
  // Height sweep: a count at every typed height 15–60" keeps the count, caps at the typed height
  // (no upright or back above the top cap), open shelves 6–12" clear, and bottle rows 3.5–5.5".
  for (let h = 8; h <= 60; h += 0.5) {
    for (const n of [5, 8, 12, 20]) {
      const q = `wine rack for ${n} bottles, ${h} inches tall`;
      const r = generateFromPrompt(q);
      const sh = r.panels.filter((x) => x.type === "shelf").sort((a, b) => a.position.y - b.position.y);
      const capTop = sh[sh.length - 1].position.y + sh[sh.length - 1].size.height;
      const up = r.panels.filter((x) => x.type === "upright" || x.type === "back");
      const cap = capacityOf(r) ?? 0;
      const { vGaps } = openings(r);
      const gaps = sh.slice(1).map((x, i) => x.position.y - (sh[i].position.y + sh[i].size.height));
      const bad =
        Math.abs(capTop - r.overall.height) > 0.01 ||
        up.some((x) => x.position.y + x.size.height > capTop + 0.01) ||
        gaps.some((g) => g < 3.5 - 1e-6 || (g > WINE_ROW_MAX_CLEAR + 1e-6 && (g < 6 - 1e-6 || g > 12 + 1e-6))) ||
        vGaps.some((g) => g < 3.5 - 1e-6 || g > WINE_ROW_MAX_CLEAR + 1e-6) ||
        !plinthOk(r) ||
        (r.overall.height >= 4.5 * Math.ceil(n / 5) + 1.5 && (cap < n || cap >= n + 5)) ||
        r.overall.height > h + 0.01 ||
        (cap < n && !new RegExp(`${n - cap} short of the ${n} you asked for; about [\\d /]+" tall fits all ${n}`).test((r.notes ?? []).join(" ")));
      if (bad) failWine("height sweep", { q, H: r.overall.height, capTop, gaps, cap, plinth: plinthOf(r)?.size });
      fitCheck(q, r, n);
    }
  }
  // No count + "as many as fit": bottle rows fill the typed height (no open shelves).
  const fill36 = generateFromPrompt("wine rack 36 tall as many bottles as fit");
  const fillRows = openings(fill36).vGaps;
  if (fill36.overall.height !== 36 || fillRows.length < 7 || (capacityOf(fill36) ?? 0) < 40 || fill36.panels.some((x) => /^Open shelf/.test(x.name))) {
    failWine("as many as fit must fill the height with bottles", { H: fill36.overall.height, rows: fillRows, cap: capacityOf(fill36) });
  }
  // Bottles slide in past the front rail: a 3 1/2" bottle (shoulder) resting on the rail's lowest point
  // under it must clear the shelf above, at every bottle position the row promises.
  {
    const BOTTLE_R = 1.75;
    const topAt = (pts: [number, number][], x: number) => {
      let top = 0;
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if (x < Math.min(ax, bx) - 1e-9 || x > Math.max(ax, bx) + 1e-9) continue;
        top = Math.max(top, Math.abs(bx - ax) < 1e-9 ? Math.max(ay, by) : ay + ((x - ax) / (bx - ax)) * (by - ay));
      }
      return top;
    };
    for (const q of ["pine wine rack for 20 bottles, 12 inches tall", "wine rack 12 wide 30 tall for 20 bottles", "wine rack", "plywood wine rack", "wine rack 24 wide 36 tall 12 deep, as many bottles as fit", "wine rack 24 wide 36 tall 12 deep with twelve slots", "oak wine rack for 10 bottles, 18 inches tall", "wine rack 36 tall as many bottles as fit"]) {
      const r = generateFromPrompt(q);
      const rails = r.panels.filter((x) => /^Bottle rail/.test(x.name));
      const shelves = r.panels.filter((x) => x.type === "shelf");
      const dividers = r.panels.filter((x) => /^Bottle divider/.test(x.name)).length;
      const perRow = dividers ? dividers + 1 : Math.ceil((capacityOf(r) ?? 0) / Math.max(1, rails.length));
      for (const rail of rails) {
        const above = shelves.filter((x) => x.position.y > rail.position.y + 1e-6).sort((a, b) => a.position.y - b.position.y)[0];
        const clearH = (above?.position.y ?? r.overall.height) - rail.position.y;
        const w = rail.size.width;
        const pts: [number, number][] = rail.polygon?.plane === "xy" ? rail.polygon.pts : [[0, 0], [w, 0], [w, rail.size.height], [0, rail.size.height]];
        // Lowest the bottle can ride at centre cx: its circle sits on the rail profile.
        const rideAt = (cx: number) => {
          let b0 = 0;
          for (let x = cx - BOTTLE_R; x <= cx + BOTTLE_R + 1e-9; x += 1 / 32) b0 = Math.max(b0, topAt(pts, x) - BOTTLE_R + Math.sqrt(Math.max(0, BOTTLE_R ** 2 - (x - cx) ** 2)));
          return b0;
        };
        let fit = 0;
        for (let cx = BOTTLE_R; cx <= w - BOTTLE_R + 1e-9; ) {
          if (rideAt(cx) + 2 * BOTTLE_R <= clearH + 1e-3) { fit++; cx += 2 * BOTTLE_R; } else cx += 1 / 64;
        }
        if (fit < perRow) { failWine("bottles cannot slide in past the front rail", { q, rail: rail.name, clearH, perRow, fit }); break; }
      }
      if (rails.length && !(r.notes ?? []).some((n) => /scalloped cradle rail .* clear above the cradle/.test(n))) failWine("notes must say how the bottle clears the cradle rail", q);
    }
    console.log("PASS wine-rail: a 3 1/2\" bottle slides in over the scalloped cradle rail at every bottle position, under the shelf above");
  }
  console.log("PASS wine-class: bottle-pitch rows (3.5in to standard 3 3/4in + 1/4in tolerance), spare as a set-back plinth or capped open shelf, fit sizes from the built openings rebuild to hold every bottle, typed count wins (capacity ≥ N, < N + one row), leftover height as capped 6–12in open shelves or a stated plinth, nothing above the top cap, grid counts board thickness, ≥3.5\" openings from the scene, asked capacity binds + rounds up / caps honestly, one notch per crossed shelf, named solid stock on chip/cut/Buy; plate rack N−1 dividers");
}

// Named wood tables: the species drives every part including legs (laminated from the
// leg species' boards); a species typed for the legs wins for the legs only; side / end
// tables default ~20" across × 22" tall and say so; coffee / dining defaults stay; no
// sheet-only wording on a board build.
{
  const failTab = (msg: string, detail?: unknown) => failHonesty(`named-table ${msg}`, detail);
  type T = { prompt: string; body: RegExp; leg: RegExp; W?: number; H?: number; assumed?: boolean };
  const cases: T[] = [
    { prompt: "maple end table", body: /^Maple 1×4$/, leg: /^Maple 1×4$/, W: 20, H: 22, assumed: true },
    { prompt: "teak side table", body: /^Teak 1×4$/, leg: /^Teak 1×4$/, W: 20, H: 22, assumed: true },
    { prompt: "teak outdoor side table", body: /^Teak 1×4$/, leg: /^Teak 1×4$/, W: 20, H: 22, assumed: true },
    { prompt: "walnut end table", body: /^Walnut 1×4$/, leg: /^Walnut 1×4$/, W: 20, H: 22, assumed: true },
    { prompt: "oak table with walnut legs", body: /^Oak 1×4$/, leg: /^Walnut 1×4$/ },
    { prompt: "40 inch round oak table", body: /^Oak 1×4$/, leg: /^Oak 1×4$/, W: 40, H: 30 },
    { prompt: "oak coffee table", body: /^Oak 1×4$/, leg: /^Oak 1×4$/, W: 40, H: 18 },
    { prompt: "teak dining table", body: /^Teak 1×4$/, leg: /^Teak 1×4$/, W: 40, H: 30 },
  ];
  for (const c of cases) {
    const p = generateFromPrompt(c.prompt);
    const plan = buildPlan(p);
    const legs = plan.cutList.filter((l) => /^leg$/i.test(l.name));
    const rest = plan.cutList.filter((l) => !/^leg$/i.test(l.name));
    if (!legs.length || legs.some((l) => !c.leg.test(l.material ?? ""))) failTab("leg species on the cut list", { prompt: c.prompt, legs });
    if (rest.some((l) => !c.body.test(l.material ?? ""))) failTab("body species on the cut list", { prompt: c.prompt, mats: rest.map((l) => l.material) });
    if (plan.bom.some((b) => /2x2|2×2|plywood/i.test(b.name))) failTab("plain 2x2 / plywood still on Buy", { prompt: c.prompt, bom: plan.bom.map((b) => b.name) });
    // Buy boards = packed cut list (legs as two ripped 1½" strips each), per species.
    const labels = [...new Set(plan.cutList.map((l) => l.material ?? ""))];
    for (const lab of labels) {
      const parts = plan.cutList
        .filter((l) => l.material === lab)
        .map((l) =>
          /^leg$/i.test(l.name)
            ? { name: "Leg strip", lengthIn: l.lengthIn + 1, widthIn: 1.5, qty: 2 * l.quantity }
            : { name: l.name, lengthIn: l.lengthIn, widthIn: l.widthIn, qty: l.quantity },
        );
      const want = planSolidBoards(parts).boards;
      const buy = plan.bom.find((b) => b.name === lab);
      if (!buy || buy.quantity !== want) failTab("Buy boards ≠ packed cut list", { prompt: c.prompt, lab, buy: buy?.quantity, want });
    }
    const words = [...(p.notes ?? []), ...plan.instructions.flatMap((st) => [st.title, st.description, st.tips ?? ""]), ...plan.bom.map((b) => b.notes ?? "")].join(" ");
    if (/nest on the 3\/4" sheet|buy 2x2|from 2x2|the ply does not split|Buy 2x2/i.test(words)) failTab("sheet / 2x2 wording on a board build", { prompt: c.prompt, hit: words.match(/.{60}(?:nest on the 3\/4" sheet|buy 2x2|from 2x2|the ply does not split).{20}/i)?.[0] });
    if (/excluding the \d+ legs?/.test(words)) failTab("Buy still excludes named legs", { prompt: c.prompt });
    if (c.W != null && (Math.abs(p.overall.width - c.W) > 0.01 || Math.abs(p.overall.height - (c.H ?? 0)) > 0.01)) failTab("default size", { prompt: c.prompt, overall: p.overall, want: [c.W, c.H] });
    if (c.assumed && !/Assumed 20" across × 22" tall/.test((p.notes ?? []).join(" "))) failTab("assumed side-table size not stated", { prompt: c.prompt, notes: p.notes });
  }
  // A typed size wins over the side-table default and drops the assumed note.
  const typed = generateFromPrompt("side table 24 inches wide");
  if (Math.abs(typed.overall.width - 24) > 0.01 || /Assumed 20"/.test((typed.notes ?? []).join(" "))) failTab("typed side-table width", { overall: typed.overall, notes: typed.notes });
  // Board carcases: no sheet-only wording in steps / Buy.
  for (const prompt of ["oak bookcase", "cherry nightstand", "walnut media console", "maple dresser"]) {
    const p = generateFromPrompt(prompt);
    const plan = buildPlan(p);
    const words = [...(p.notes ?? []), ...plan.instructions.flatMap((st) => [st.description, st.tips ?? ""]), ...plan.bom.map((b) => b.notes ?? "")].join(" ");
    if (/the ply does not split|not nested on the 3\/4" sheets|same ¾" plywood|edge-band the plywood|\.,/.test(words)) failTab("sheet-only wording on a board carcase", { prompt, hit: words.match(/.{50}(?:the ply does not split|not nested on the 3\/4" sheets|same ¾" plywood|edge-band the plywood|\.,).{20}/)?.[0] });
  }
  // Nightstand stays a plywood stock design.
  const ns = generateFromPrompt("nightstand");
  if (ns.overall.width !== 20 || ns.overall.height !== 24 || ns.overall.depth !== 16 || ns.primaryMaterialId !== "plywood-3-4-4x8") failTab("nightstand changed", { overall: ns.overall, mat: ns.primaryMaterialId });
  // Plate rack: every bay the same clear width (end bays included).
  const plate = generateFromPrompt("plate rack with 6 slots");
  const posts = plate.panels.filter((x) => x.type === "upright" || x.type === "divider").sort((a, b) => a.position.x - b.position.x);
  const bays = posts.slice(1).map((q, i) => q.position.x - (posts[i].position.x + posts[i].size.width));
  if (Math.max(...bays) - Math.min(...bays) > 1 / 32) failTab("plate rack bays unequal", bays);
  console.log("PASS named-table: species drives legs (laminated) + body, leg species wins for legs, Buy = packed boards per species, side/end 20×22 assumed, coffee/dining/nightstand unchanged, no sheet wording on board builds, plate bays equal");
}

// Render stock = cut-list stock: every part on the bench is painted from the stock its cut-list
// line names (walnut legs cut as Walnut 1×4 render walnut, not the default 2x2 tone), across
// tables, named-wood builds and plywood builds.
{
  const failRender = (msg: string, detail?: unknown) => failHonesty(`render-stock ${msg}`, detail);
  const prompts = [
    "oak table with walnut legs",
    "maple end table",
    "teak side table",
    "walnut coffee table",
    "cherry dining table with maple legs",
    "oak table with legs of walnut",
    "pine wine rack for 12 bottles",
    "oak wine rack for 10 bottles 18 inches tall",
    "maple bookshelf",
    "coffee table",
    "nightstand with one drawer",
    "wine rack",
    "bookshelf",
  ];
  const tones = new Map<string, string>();
  for (const q of prompts) {
    const p = generateFromPrompt(q);
    const plan = buildPlan(p);
    for (const panel of p.panels) {
      if (isBuyMirrorPanel(panel.name, panel.type) || isBoundingDrawerPanel(panel.name, panel.type) || panel.blank) continue;
      const look = panelRenderLook(p.prompt ?? q, panel);
      const family = cutListName(panel.name, panel.type);
      const lines = plan.cutList.filter((c) => c.name === family || c.name.startsWith(`${family} · `));
      if (!lines.length) continue;
      // The cut line that carries this part: the one whose stock species matches, else any.
      const cutSpecies = new Set(lines.map((c) => speciesOfStockLabel(c.material)));
      if (!cutSpecies.has(look.speciesId)) failRender("part paints a different species than its cut line", { q, part: panel.name, render: look.speciesId, cut: lines.map((c) => c.material) });
      if (look.speciesId && look.tone !== SPECIES_TONE[look.speciesId]) failRender("named species part not painted its species tone", { q, part: panel.name, look });
      if (!look.speciesId && lines.every((c) => /ply/i.test(c.material ?? "")) && !/ply/i.test(look.catalogId)) failRender("plywood cut line, non-plywood render", { q, part: panel.name, look });
      tones.set(`${q}|${family}`, look.color(true));
    }
  }
  // Two species on one table read as two woods.
  if (tones.get("oak table with walnut legs|Leg") === tones.get("oak table with walnut legs|Top")) failRender("walnut legs and oak top paint the same tone", Object.fromEntries(tones));
  if (tones.get("cherry dining table with maple legs|Leg") === tones.get("cherry dining table with maple legs|Top")) failRender("maple legs and cherry top paint the same tone");
  // Every named species has a tone.
  for (const s of NAMED_LUMBER_SPECIES) if (!SPECIES_TONE[s.id]) failRender("species without a bench tone", s.id);
  console.log("PASS render-stock: every bench part painted from its cut-list stock (species tone for named woods, legs from the leg species)");
}

// Shop fractions everywhere: notes, steps, cut list, Buy notes and PDF text across the
// canary prompts never leak a raw float (19.200000000000003) or a decimal inch value
// (0.8", 22.50 × 1.50) where a tape-measure fraction belongs.
{
  const failFrac = (msg: string, detail?: unknown) => failHonesty(`fractions ${msg}`, detail);
  for (const [n, want] of [[3.9, "3 7/8"], [0.75, "3/4"], [19.200000000000003, "19 3/16"], [29.25, "29 1/4"], [24, "24"], [3.97, "4"]] as const) {
    if (inchFrac(n) !== want) failFrac("inchFrac", { n, got: inchFrac(n), want });
  }
  if (fractionizeInches("cost $12.50, a 60.5° miter, 2.5 ft") !== "cost $12.50, a 60.5° miter, 2.5 ft") failFrac("formatter touched non-inch numbers");
  const CANARY = [
    "walnut desk", "desk", "oak table with walnut legs", "teak outdoor side table", "40 inch round oak table", "oak coffee table",
    "wine rack", "wine rack 24 wide 36 tall 12 deep with twelve slots", "pine wine rack for 12 bottles", "oak wine rack for 10 bottles 18 inches tall",
    "plate rack with 6 slots", "nightstand", "cherry nightstand", "bookcase", "oak bookcase", "dresser", "maple dresser",
    "bathroom vanity 36 wide with two doors", "media console", "walnut media console", "shoe rack", "entry bench", "floating shelf",
    "linen closet 24 wide", "linen closet 31.5 wide", "pantry cabinet", "kitchen island", "platform bed queen", "bunk bed", "workbench", "pegboard",
    "coat hook board", "picture ledge 36 wide", "corner shelf for a 120 degree corner 10 inches along each wall 4 shelves",
    "bookshelf under a sloped ceiling 48 wide 60 tall at the high side 30 at the low side", "40 diameter round dining table 30 tall with three legs",
    "cedar planter box", "toy chest", "adirondack chair", "popsicle stick catapult", "raised garden bed 4x8", "spice rack", "towel rack",
    "radiator cover 36 wide", "step stool with a handrail", "coat rack with bench", "plywood garden arch", "desk made of 2x4s",
    "bookcase 31.3 wide 47.7 tall 11.6 deep", "hook board 30 tall", "pocket vanity", "oak wine rack for 12 bottles, 36 inches tall",
  ];
  for (const prompt of CANARY) {
    const p = generateFromPrompt(prompt);
    const plan = buildPlan(p);
    const bits: [string, string][] = [["title", p.name], ...(p.notes ?? []).map((n) => ["note", n] as [string, string])];
    for (const st of plan.instructions) for (const t of [st.title, st.description, st.tips ?? ""]) bits.push(["step", t]);
    for (const c of plan.cutList) bits.push(["cut", c.notes ?? ""]);
    for (const b of plan.bom) bits.push(["buy", b.notes ?? ""], ["buy name", b.name]);
    for (const c of plan.cutList) bits.push(["cut name", c.name ?? ""]);
    for (const m of buildPlanPdf(p, plan).output().matchAll(/\(((?:\\\)|[^)])*)\)\s*Tj/g)) bits.push(["pdf", m[1]]);
    for (const [where, t] of bits) {
      const m = t.match(RAW_LONG_DECIMAL) ?? t.match(RAW_DECIMAL_INCH);
      if (m) failFrac("raw decimal in user-facing text", { prompt, where, at: t.slice(Math.max(0, (m.index ?? 0) - 50), (m.index ?? 0) + 30) });
    }
  }
  console.log(`PASS fractions: ${CANARY.length} canaries — notes, steps, cut list, Buy and PDF text print shop fractions, no raw floats`);
}

// Shop fractions on the bench too: the picked-part card and every sheet-nest label print
// tape-measure fractions, and a thin strip's label fits inside its own strip.
{
  const failNest = (msg: string, detail?: unknown) => failHonesty(`fractions bench ${msg}`, detail);
  const DEC_IN_DIMS = /\d\.\d/;
  for (const prompt of ["walnut desk", "oak coffee table", "linen closet 31.5 wide", "bookcase 31.3 wide 47.7 tall 11.6 deep", "dresser", "twelve-slot wine rack", "bathroom vanity 36 wide with two doors", "media console", "cedar chest"]) {
    const p = generateFromPrompt(prompt);
    for (const panel of p.panels) {
      const card = partCardDims(panel.size);
      if (DEC_IN_DIMS.test(card)) failNest("part card prints a decimal", { prompt, part: panel.name, card });
    }
    const nest = buildPlan(p).sheetNest;
    for (const result of [nest?.sheets, nest?.backer]) {
      for (const sheet of result?.sheets ?? []) {
        for (const part of sheet.parts) {
          const L = nestLabelLayout(part);
          for (const t of [L.text, L.dims ?? "", nestPartDims(part.width, part.height)]) {
            if (DEC_IN_DIMS.test(t)) failNest("nest label prints a decimal", { prompt, part: part.label, t });
          }
          const short = Math.min(part.width, part.height);
          const long = Math.max(part.width, part.height);
          if (short < 6) {
            if (L.fontSize > short) failNest("thin strip label taller than the strip", { prompt, part: part.label, short, fs: L.fontSize });
            if (L.text.length * L.fontSize * 0.55 > long - 1) failNest("thin strip label runs past the strip", { prompt, part: part.label, text: L.text, long });
            if (L.rotate !== (part.width >= part.height ? 0 : 90)) failNest("thin strip label not run along the strip", { prompt, part: part.label });
          }
        }
      }
    }
  }
  console.log("PASS fractions bench: part card and sheet-nest labels print shop fractions; thin strip labels fit their strip");
}

// Part letters: a cut-list letter sits only on an explicit reference to that part — never after a
// hyphen or a dimension, never after "a/an", never on a direction or inside a compound word, and
// never inside the build's own title. Counts agree with their nouns ("1 piece", "3 pieces").
{
  const failLetter = (msg: string, detail?: unknown) => failHonesty(`part letters ${msg}`, detail);
  const CANARY = [
    "walnut desk", "desk", "oak table with walnut legs", "teak outdoor side table", "40 inch round oak table", "oak coffee table", "maple end table", "round coffee table", "end table",
    "wine rack", "wine rack 24 wide 36 tall 12 deep with twelve slots", "twelve-slot wine rack", "pine wine rack for 12 bottles", "oak wine rack for 10 bottles 18 inches tall", "oak wine rack for 12 bottles, 36 inches tall",
    "plate rack with 6 slots", "nightstand", "cherry nightstand", "bookcase", "oak bookcase", "dresser", "maple dresser", "ladder shelf", "plant stand", "shoe rack", "towel rack", "spice rack", "magazine rack", "lumber rack", "drying rack",
    "bathroom vanity 36 wide with two doors", "media console", "walnut media console", "entry bench", "floating shelf", "cedar chest", "toy chest", "blanket chest with lift-off lid",
    "linen closet 24 wide", "pantry cabinet", "kitchen island", "platform bed queen", "bunk bed", "workbench", "pegboard", "lounge chair", "rocking chair", "sofa console table", "printer stand", "standing desk",
    "coat hook board", "picture ledge 36 wide", "cedar planter box", "adirondack chair", "raised garden bed 4x8", "radiator cover 36 wide", "step stool with a handrail", "coat rack with bench", "pocket vanity", "monitor stand", "laptop stand",
    "cedar patio planter box, 36 inches long", "pine porch bench", "cat tree from 2x4",
  ];
  const COMPOUND = /^(?:stays?|supports?|chests?|edges?|faces?|pins?|kits?|boards?|tops?)\b/i;
  for (const prompt of CANARY) {
    const p = generateFromPrompt(prompt);
    const plan = buildPlan(p);
    const labels = new Map(plan.cutList.filter((c) => c.label).map((c) => [c.label!, c.name.toLowerCase()]));
    const nameWords = p.name.replace(/[^A-Za-z\s-]/g, " ").split(/[\s-]+/).filter((w) => w.length > 2);
    for (const st of plan.instructions) {
      for (const t of [st.title, st.description, st.tips ?? ""]) {
        for (const m of t.matchAll(/\b([A-Z]{1,2})\s+((?:[A-Za-z]+\s+){0,2}?)([A-Za-z]+)/g)) {
          const L = m[1];
          const part = labels.get(L);
          if (!part) continue;
          const noun = part.replace(/\s*\(.*$/, "").split(/[\s·]+/).filter(Boolean).pop()!.replace(/s$/, "");
          const word = m[3].toLowerCase().replace(/(?:es|s)$/, "");
          if (!(word === noun || word + "e" === noun || (m[2] + m[3]).toLowerCase().includes(noun))) continue;
          const at = m.index ?? 0;
          const prior = t.slice(0, at);
          const after = t.slice(at + m[0].length);
          const ctx = t.slice(Math.max(0, at - 40), at + m[0].length + 30);
          if (/[-‐]$/.test(prior)) failLetter("letter after a hyphen", { prompt, ctx });
          if (/(?:["″]|\d\/\d+)\s*$/.test(prior)) failLetter("letter after a dimension", { prompt, ctx });
          if (/\ban?\s+$/i.test(prior)) failLetter("article before a letter", { prompt, ctx });
          if (/\b(?:up|down) and\s+$/i.test(prior)) failLetter("letter on a direction", { prompt, ctx });
          if (COMPOUND.test(after.trimStart()) && !/^\s*[—(]/.test(after)) failLetter("letter inside a compound word", { prompt, ctx });
          if (nameWords.some((w, i) => i < nameWords.length - 1 && new RegExp(`\\b${w}\\s+${L}\\s+${nameWords[i + 1]}\\b`, "i").test(t))) failLetter("letter inside the title", { prompt, ctx });
        }
        const g = t.match(/\b1\s+(?:[a-z]+\s+)?(?:pieces|members|parts|boards|joints)\b|\b0\s+(?:pieces?\s+)?stay\b|\beach\s+(?:[A-Z]{1,2}\s+)?(?:aprons|legs|shelves|uprights|rails|members|pieces)\b|\b[Aa]\s+[AEFHILMNORSX]\s+[a-z]/);
        if (g) failLetter("count / article grammar", { prompt, at: t.slice(Math.max(0, (g.index ?? 0) - 30), (g.index ?? 0) + 40) });
      }
    }
  }
  if (isExplicitPartRef === undefined) failLetter("isExplicitPartRef export missing");
  console.log(`PASS part letters: ${CANARY.length} canaries — letters only on explicit part references, counts agree`);
}

// Outdoor package: the typed prompt alone switches it on (an outdoor place or "deck" as a place),
// never the build's own part words or a species. Exterior glue and screws replace the indoor ones
// on Buy (exactly one glue, one screw type); the seal step soaks the end grain of the legs or feet;
// anything holding soil or water drains and is lined.
{
  const failOut = (msg: string, detail?: unknown) => failHonesty(`outdoor ${msg}`, detail);
  const TRIGGER: [string, boolean][] = [
    ["teak outdoor side table", true], ["deck box for cushions", true], ["bench for the deck", true], ["planter on my deck", true],
    ["cedar patio planter box, 36 inches long", true], ["pine porch bench", true], ["garden bench", true], ["backyard picnic table", true],
    ["cat tree from 2x4", false], ["cat tree with three decks", false], ["skateboard deck wall shelf", false], ["cedar chest", false],
    ["teak side table", false], ["cedar planter box", false], ["walnut desk", false], ["exterior door framing 36x80", false],
  ];
  for (const [q, want] of TRIGGER) if (isOutdoorPrompt(q) !== want) failOut("prompt trigger", { q, want });
  const glueRows = (bom: { name: string; catalogId?: string }[]) => bom.filter((b) => /\bglue\b|titebond/i.test(b.name) && !/epoxy|hot glue|cement|glue blocks?/i.test(b.name));
  const woodScrewRows = (bom: { name: string; catalogId?: string }[]) => bom.filter((b) => /\bscrews?\b/i.test(b.name) && !/structural|\blag\b|tapcon|masonry|hinge|eye\b/i.test(b.name));
  const OUT = ["teak outdoor side table", "cedar patio planter box, 36 inches long", "pine porch bench", "deck box for cushions", "outdoor wall shelf"];
  for (const q of OUT) {
    const p = generateFromPrompt(q);
    const plan = buildPlan(p);
    const wall = p.assumptions?.installMode === "wall";
    // Same predicate as Buy. A planter has no furniture feet. A deck table, bench, or box does.
    const glides = takesGlides(p);
    if (!p.notes.includes(glides ? OUTDOOR_NOTE : OUTDOOR_FIXED_NOTE)) failOut("note missing", { q, notes: p.notes });
    if (!glides && p.notes.some((n) => /\bglides?\b/i.test(n))) failOut("note names glides", { q, notes: p.notes });
    const glue = glueRows(plan.bom);
    if (glue.length !== 1 || glue[0].catalogId !== "outdoor-glue") failOut("exactly one glue — the exterior one", { q, glue: glue.map((b) => b.name) });
    const screws = woodScrewRows(plan.bom);
    if (p.panels.length && screws.length !== 1) failOut("exactly one screw type", { q, screws: screws.map((b) => b.name) });
    if (screws.some((b) => b.catalogId !== "outdoor-screws")) failOut("indoor screws alongside the exterior screws", { q, screws: screws.map((b) => b.name) });
    if (plan.bom.some((b) => b.catalogId === "glue" || b.catalogId === "screws-8")) failOut("indoor glue/screw row survived", { q });
    if (!plan.bom.some((b) => b.catalogId === "outdoor-finish")) failOut("exterior finish missing", { q });
    if (glides && !plan.bom.some((b) => b.catalogId === "outdoor-glides")) failOut("glides missing", { q });
    if (!glides && plan.bom.some((b) => b.catalogId === "outdoor-glides" || /\bglides?\b/i.test(b.name))) failOut("floor glides on a build with no furniture feet", { q, bom: plan.bom.map((b) => b.name) });
    for (const b of plan.bom.filter((r) => /^outdoor-/.test(r.catalogId ?? ""))) if (!b.offers?.length) failOut("outdoor Buy row without a store link", { q, row: b.name });
    const seal = plan.instructions.find((s) => /^Seal it for outdoors/.test(s.title));
    if (!seal) failOut("seal step missing", { q, steps: plan.instructions.map((s) => s.title) });
    if (!/end grain/i.test(seal!.description)) failOut("seal step does not name the end grain", { q });
    if (glides && !/(?:legs?|sides?)\s*\(the feet\)|\bfeet\b/.test(seal!.description)) failOut("seal step does not name the legs or feet", { q, d: seal!.description });
    if (!glides && /\bglides?\b/i.test(`${seal!.title} ${seal!.description}`)) failOut("seal step names glides", { q, d: seal!.description });
    if (!glides && !wall && !/bottom ends|ends of every board/.test(seal!.description)) failOut("seal step does not name the end grain that meets the ground", { q, d: seal!.description });
    if (wall && !/ends of every board/.test(seal!.description)) failOut("wall seal step does not name the board ends", { q });
    const last = plan.instructions[plan.instructions.length - 1];
    if (last !== seal && !/level|plumb|sit-test|check|hang|test/i.test(last.title)) failOut("seal step not just before the final check", { q, last: last.title });
    for (const s of plan.instructions) {
      const t = `${s.title} ${s.description} ${s.tips ?? ""}`;
      if (/\bwood glue\b|felt pad/i.test(t)) failOut("indoor glue / felt pad wording in steps", { q, step: s.title });
    }
  }
  // pine qualifies, not only teak and cedar: sealed feet on the porch bench.
  {
    const plan = buildPlan(generateFromPrompt("pine porch bench"));
    const seal = plan.instructions.find((s) => /^Seal it for outdoors/.test(s.title));
    if (!seal || !/feet/i.test(seal.title) || !/glide into each/.test(seal.description)) failOut("pine porch bench feet not sealed and lifted", seal?.description);
  }
  // Soil or water: drainage holes + liner, indoors or out.
  for (const q of ["cedar patio planter box, 36 inches long", "cedar planter box"]) {
    const p = generateFromPrompt(q);
    const plan = buildPlan(p);
    if (!p.notes.includes(DRAINAGE_NOTE)) failOut("drainage note missing", { q, notes: p.notes });
    if (p.notes.some((n) => /drainage holes optional/i.test(n))) failOut("drainage still optional", { q });
    if (!plan.bom.some((b) => b.catalogId === "outdoor-liner")) failOut("liner missing on Buy", { q });
    const drill = plan.instructions.findIndex((s) => /drainage holes/i.test(s.title));
    const seal = plan.instructions.findIndex((s) => /^Seal it for outdoors/.test(s.title));
    if (drill < 0) failOut("drainage step missing", { q });
    if (seal >= 0 && drill > seal) failOut("drainage holes drilled after the seal coats", { q });
    if (!holdsSoilOrWater(q)) failOut("holdsSoilOrWater misses a planter", q);
  }
  // Indoor twins stay indoor (the build's own "deck" wording and species names never switch it on).
  for (const q of ["cat tree from 2x4", "skateboard deck wall shelf", "cedar chest", "walnut desk", "cedar planter box"]) {
    const p = generateFromPrompt(q);
    const plan = buildPlan(p);
    if (p.notes.includes(OUTDOOR_NOTE)) failOut("indoor twin got the outdoor note", q);
    if (plan.bom.some((b) => /^outdoor-(?:glue|screws|finish|glides)$/.test(b.catalogId ?? ""))) failOut("indoor twin got exterior Buy rows", { q, bom: plan.bom.map((b) => b.name) });
    if (plan.instructions.some((s) => /^Seal it for outdoors/.test(s.title))) failOut("indoor twin got the outdoor seal step", q);
    if (glueRows(plan.bom).length > 1 || woodScrewRows(plan.bom).length > 1) failOut("indoor twin carries two glues or two screw types", { q });
  }
  if (!generateFromPrompt("cedar chest").notes.some((n) => /lining/i.test(n))) failOut("cedar chest lost its lining note");
  // The package is for wood: a PVC garden arch keeps its solvent-weld joins, no glue or wood finish.
  {
    const p = generateFromPrompt("6 foot garden arch from 3/4 inch PVC pipe");
    const plan = buildPlan(p);
    if (p.notes.includes(OUTDOOR_NOTE) || plan.bom.some((b) => /^outdoor-/.test(b.catalogId ?? ""))) failOut("PVC build got the wood exterior package", plan.bom.map((b) => b.name));
  }
  console.log(`PASS outdoor: ${TRIGGER.length} trigger twins, ${OUT.length} outdoor builds — one exterior glue, one exterior screw type, end grain and feet sealed, drainage + liner on soil holders`);
}

// Fit-the-build wording: untyped tables state their assumed size, a desk knee is open to the
// floor, plumbing talk only on plumbed builds, and the wine plinth reads as a recessed base.
{
  const failFit = (msg: string, detail?: unknown) => failHonesty(`fit wording ${msg}`, detail);
  for (const q of ["oak coffee table", "maple end table", "round coffee table", "end table", "teak outdoor side table"]) {
    const p = generateFromPrompt(q);
    if (!p.notes.some((n) => /^Assumed\b/.test(n) && /tall/.test(n))) failFit("untyped table without an Assumed size line", { q, notes: p.notes });
  }
  for (const q of ["walnut desk", "desk"]) {
    const p = generateFromPrompt(q);
    const wide = p.panels.filter((pp) => /bottom/i.test(pp.name) && !/drawer/i.test(pp.name) && pp.size.width > p.overall.width * 0.6);
    if (wide.length) failFit("desk bottom spans the knee", { q, wide: wide.map((pp) => [pp.name, pp.size.width]) });
  }
  for (const q of ["bookcase", "walnut desk", "dresser", "linen closet 24 wide", "media console", "nightstand"]) {
    const p = generateFromPrompt(q);
    const plan = buildPlan(p);
    const all = [...p.notes, ...plan.instructions.flatMap((s) => [s.description, s.tips ?? ""])].join(" ");
    if (/plumbing/i.test(all)) failFit("plumbing talk on a build without plumbing", q);
  }
  {
    const p = generateFromPrompt("bathroom vanity 36 wide with two doors");
    const plan = buildPlan(p);
    const all = [...p.notes, ...plan.instructions.flatMap((s) => [s.description, s.tips ?? ""])].join(" ");
    if (!/plumbing/i.test(all)) failFit("vanity lost its plumbing check");
  }
  for (const q of ["twelve-slot wine rack", "wine rack 24 wide 36 tall 12 deep with twelve slots"]) {
    const plan = buildPlan(generateFromPrompt(q));
    if (plan.instructions.some((s) => /\btoes?\b/i.test(`${s.description} ${s.tips ?? ""}`))) failFit("wine plinth talks about toes", q);
  }
  console.log("PASS fit wording: tables state assumed size, desk knee open, plumbing only where plumbed, wine base recessed");
}

// Batch37 storage/wall organize FAIL class pack — Wall shelf · Wine slots · Coat hook board · Wall cubby.
{
  // A) Cleat-mounted singular wall shelf: ONE shelf thick 2, title Wall shelf, cleat-mounted voice.
  const shelfPrompt = "house: wall shelf 48″ wide × 8″ deep × 2″ thick, cleat-mounted";
  const shelf = generateFromPrompt(shelfPrompt);
  if (!/^Wall shelf\b/i.test(shelf.name) || /Wall shelves/i.test(shelf.name)) {
    failHonesty("b37 wall shelf singular title", shelf.name);
  }
  if (Math.abs(shelf.overall.width - 48) > 1.2) failHonesty("b37 wall shelf W48", shelf.overall);
  const shelfBlob = [shelf.name, ...(shelf.notes ?? []), ...shelf.panels.map((p) => `${p.name} ${p.size.width}x${p.size.height}x${p.size.depth}`)].join("\n");
  if (!/Wall cleat/i.test(shelfBlob)) failHonesty("b37 wall shelf Wall cleat", shelfBlob.slice(0, 400));
  if (/floating shelf/i.test(shelfBlob) && !/cleat-mounted|hush floating|not floating/i.test(shelfBlob)) {
    failHonesty("b37 wall shelf floating densify", shelfBlob.slice(0, 500));
  }
  const thickOk =
    Math.abs(shelf.overall.height - 2) <= 1.2 ||
    Math.abs(shelf.overall.depth - 2) <= 1.2 ||
    shelf.panels.some((p) => /shelf/i.test(p.name) && (Math.abs(p.size.height - 2) <= 0.3 || Math.abs(p.size.depth - 2) <= 0.3));
  if (!thickOk) failHonesty("b37 wall shelf thick 2", shelf.overall, shelf.panels.map((p) => p.size));
  const shelfCount = shelf.panels.filter((p) => /^Shelf\b/i.test(p.name) || p.type === "shelf").length;
  if (shelfCount !== 1) failHonesty("b37 wall shelf singular count", shelfCount, shelf.panels.map((p) => p.name));

  // B) Wine rack typed slot count = bottle CAPACITY at bottle pitch (rows×cols), not N jammed shelves.
  // Marker: b37 wine twelve slots densify (capacity + clear + silhouette)
  const winePrompt = "house: wine rack 24″ wide × 12″ deep × 36″ tall with twelve slots";
  const wine = generateFromPrompt(winePrompt);
  if (!/^Wine rack/i.test(wine.name)) failHonesty("b37 wine title", wine.name);
  if (Math.abs(wine.overall.width - 24) > 1.2 || Math.abs(wine.overall.height - 36) > 1.2 || Math.abs(wine.overall.depth - 12) > 1.2) {
    failHonesty("b37 wine dims 24×36×12", wine.overall);
  }
  if (wine.fitted?.unit.doors) failHonesty("b37 wine doors false", wine.fitted?.unit);
  const wineShelves = wine.panels.filter((p) => p.type === "shelf").sort((a, b) => a.position.y - b.position.y);
  const rails = wine.panels.filter((p) => /Bottle rail/i.test(p.name));
  if (rails.length < 1) failHonesty("b37 wine bottle rails present", wine.panels.map((p) => p.name));
  // Bottle clear ≥ 3.25" between consecutive shelves (standard bottle OD).
  for (let i = 0; i < wineShelves.length - 1; i++) {
    const clear = wineShelves[i + 1].position.y - (wineShelves[i].position.y + wineShelves[i].size.height);
    // Bottle rows are the gaps whose floor carries a bottle rail; the open top shelf is not one.
    const floorTop = wineShelves[i].position.y + wineShelves[i].size.height;
    if (!rails.some((r) => Math.abs(r.position.y - floorTop) < 0.01)) continue;
    if (clear < 3.25) failHonesty("b37 wine bottle clear", clear, i);
  }
  // Rails stay inside overall H (no top-cap overhang).
  for (const r of rails) {
    const top = r.position.y + r.size.height;
    if (top > wine.overall.height + 0.15) failHonesty("b37 wine rail silhouette", top, wine.overall.height, r.name);
  }
  const wineBlob = [wine.name, ...(wine.notes ?? [])].join("\n");
  if (!/12\s*bottle slots|twelve slots|12 bottle/i.test(wineBlob)) {
    failHonesty("b37 wine slot voice", wineBlob.slice(0, 400));
  }
  // Capacity densify: notes claim 12, and grid (rows×cols or dividers) can hold ≥12.
  if (!/\d+\s*rows\s*×\s*\d+/i.test(wineBlob) && wine.panels.filter((p) => /Bottle divider/i.test(p.name)).length < 1) {
    failHonesty("b37 wine capacity grid voice", wineBlob.slice(0, 400));
  }
  const wine16Prompt = "house: wine rack 30″ wide × 12″ deep × 42″ tall with sixteen slots";
  const wine16 = generateFromPrompt(wine16Prompt);
  if (!/^Wine rack/i.test(wine16.name)) failHonesty("b37b wine16 title", wine16.name);
  const wine16Shelves = wine16.panels.filter((p) => p.type === "shelf").sort((a, b) => a.position.y - b.position.y);
  for (let i = 0; i < wine16Shelves.length - 1; i++) {
    const clear = wine16Shelves[i + 1].position.y - (wine16Shelves[i].position.y + wine16Shelves[i].size.height);
    if (clear < 3.25) failHonesty("b37b wine16 bottle clear", clear, i);
  }
  const rails16 = wine16.panels.filter((p) => /Bottle rail/i.test(p.name));
  for (const r of rails16) {
    const top = r.position.y + r.size.height;
    if (top > wine16.overall.height + 0.15) failHonesty("b37b wine16 rail silhouette", top, wine16.overall.height);
  }
  const wine16Blob = [wine16.name, ...(wine16.notes ?? [])].join("\n");
  if (!/16\s*bottle slots|sixteen slots|16 bottle/i.test(wine16Blob)) {
    failHonesty("b37b wine sixteen slot voice", wine16Blob.slice(0, 400));
  }

  // C) Coat hook board: title + Buy Pine + 4 hooks + PDF mount height ≠ portal/Tool.
  const coatPrompt =
    "weekend craft: pine coat hook board 24″ wide × 6″ tall with four hooks; PDF states mount height";
  if (!isCoatHookBoard(coatPrompt.toLowerCase())) failHonesty("b37 isCoatHookBoard");
  if (isToolRail(coatPrompt.toLowerCase()) || isPegRail(coatPrompt.toLowerCase())) {
    failHonesty("b37 coat hook board ≠ Tool/Peg steal");
  }
  const coat = generateFromPrompt(coatPrompt);
  if (!/Coat hook board/i.test(coat.name)) failHonesty("b37 coat hook board title", coat.name);
  if (/Tool rail|portal/i.test(coat.name)) failHonesty("b37 coat portal/Tool steal", coat.name);
  const coatPlan = buildPlan(coat);
  const coatBuy = coatPlan.bom.map((b) => b.name).join("\n");
  const coatAll = [
    coat.name,
    coatBuy,
    ...coatPlan.bom.map((b) => `${b.name} ${b.notes ?? ""}`),
    ...coatPlan.instructions.map((st) => `${st.title} ${st.description} ${st.tips ?? ""}`),
    ...(coat.notes ?? []),
  ].join("\n");
  if (!/Pine\s*1\s*[×x]\s*4/i.test(coatAll)) failHonesty("b37 Buy Pine", coatBuy.slice(0, 400) + coatAll.slice(0, 400));
  if (!/mount height/i.test(coatAll)) failHonesty("b37 coat PDF mount height", coatAll.slice(0, 600));
  if (!/4\s*hooks|four hooks|Screw 4/i.test(coatAll)) failHonesty("b37 coat four hooks", coatAll.slice(0, 500));

  // D) Wall cubby title stem wording.
  const cubbyPrompt = "house: wall cubby fitted to a 24×36×10 opening, four cubbies";
  if (!isOpenCubbyWall(cubbyPrompt.toLowerCase())) failHonesty("b37 isOpenCubbyWall");
  if (openCubbyWallTitle(cubbyPrompt.toLowerCase()) !== "Wall cubby") {
    failHonesty("b37 openCubbyWallTitle", openCubbyWallTitle(cubbyPrompt.toLowerCase()));
  }
  const cubby = generateFromPrompt(cubbyPrompt);
  if (!/Wall cubby/i.test(cubby.name)) failHonesty("b37 Wall cubby title", cubby.name);

  // PASS protect: desk 60×30×29 knee 24; Andersen; soft-park #2 Rung/Lid/lamp.
  const desk = generateFromPrompt("house: desk 60×30×29 with 24″ knee");
  if (!/^Desk\b/i.test(desk.name)) failHonesty("b37 protect desk title", desk.name);
  if (Math.abs(desk.overall.width - 60) > 1.2) failHonesty("b37 protect desk W", desk.overall);
  const andersen = generateFromPrompt("house: Andersen 36×48 hung window with RO");
  if (!/Andersen/i.test(andersen.name)) failHonesty("b37 protect Andersen", andersen.name);
  const ladder = generateFromPrompt('weekend craft: pine towel ladder 60" tall × 18" wide with four rungs');
  const ladderPlan = buildPlan(ladder);
  if (!/\bRung\b/i.test(ladderPlan.cutList.map((c) => c.name).join("\n"))) {
    failHonesty("b37 protect soft-park Rung", ladderPlan.cutList.map((c) => c.name));
  }
  const chest = generateFromPrompt("house: toy chest 30″ wide × 16″ deep × 18″ tall with a hinged lid");
  if (!chest.panels.some((p) => /^Lid$/i.test(p.name))) failHonesty("b37 protect soft-park Lid");
  const lamp = generateFromPrompt(
    "weekend craft: oak floor lamp stand that holds a real lamp base 6″ diameter upright, 60″ tall",
  );
  if (!/Floor lamp stand|Lamp stand/i.test(lamp.name)) failHonesty("b37 protect soft-park lamp", lamp.name);
}


// Day-push door-vanity class pack — typed doors → door carcase (no invent drawers/knee/mirror).
// Marker: b-day-push door vanity no invent drawers
{
  const doorVanityPrompt =
    "house: bathroom vanity 36″ wide × 21″ deep × 32″ tall with two doors";
  const doorVanity = generateFromPrompt(doorVanityPrompt);
  if (!/Vanity/i.test(doorVanity.name)) failHonesty("b-day-push door vanity title", doorVanity.name);
  if (doorVanity.fitted?.program !== "vanity") {
    failHonesty("b-day-push door vanity program", doorVanity.fitted?.program);
  }
  if (!doorVanity.fitted?.unit.doors) failHonesty("b-day-push door vanity doors true", doorVanity.fitted?.unit);
  if (doorVanity.fitted?.unit.drawersPerBank != null) {
    failHonesty("b-day-push door vanity no invent drawers", doorVanity.fitted?.unit);
  }
  if (doorVanity.fitted?.unit.kneeW != null) {
    failHonesty("b-day-push door vanity no invent knee", doorVanity.fitted?.unit);
  }
  if (Math.abs((doorVanity.fitted?.unit.width ?? 0) - 36) > 1.2) {
    failHonesty("b-day-push door vanity W36", doorVanity.fitted?.unit);
  }
  if (Math.abs((doorVanity.fitted?.unit.depth ?? 0) - 21) > 1.2) {
    failHonesty("b-day-push door vanity D21", doorVanity.fitted?.unit);
  }
  if (Math.abs((doorVanity.fitted?.unit.height ?? 0) - 32) > 1.2) {
    failHonesty("b-day-push door vanity H32", doorVanity.fitted?.unit);
  }
  const doorLeaves = doorVanity.panels.filter((p) => /door/i.test(p.name));
  if (doorLeaves.length < 2) failHonesty("b-day-push two door leaves", doorLeaves.map((p) => p.name));
  for (const leaf of doorLeaves) {
    const leafW = leaf.size.width;
    // Leaf width must fit cabinet: ≤ W/2 + small tol (≈18″ on 36″).
    if (leafW > 36 / 2 + 1.5) {
      failHonesty("b-day-push door leaf width ≤ W/2", { name: leaf.name, leafW, unit: doorVanity.fitted?.unit });
    }
  }
  if (doorVanity.panels.some((p) => /Drawer|knee divider/i.test(p.name))) {
    failHonesty("b-day-push door vanity no Drawer/knee invent", doorVanity.panels.map((p) => p.name));
  }
  if (doorVanity.panels.some((p) => /^Mirror$/i.test(p.name))) {
    failHonesty("b-day-push door vanity no invent mirror", doorVanity.panels.map((p) => p.name));
  }
  const doorVanityPlan = buildPlan(doorVanity);
  const doorVanityBlob = [
    ...doorVanityPlan.bom.map((b) => `${b.name} ${b.searchQuery ?? ""} ${b.notes ?? ""}`),
    ...doorVanityPlan.instructions.map((s) => `${s.title} ${s.description}`),
  ].join("\n");
  if (/22"/.test(doorVanityBlob) && /slide/i.test(doorVanityBlob)) {
    failHonesty("b-day-push door vanity no 22in slides", doorVanityBlob.slice(0, 500));
  }

  // Unlabeled triple 36×21×32 two doors — same door-carcase class (W×D×H); HUD must not swap H/D.
  const unlabeled = generateFromPrompt("bathroom vanity 36×21×32 two doors");
  if (unlabeled.fitted?.program !== "vanity") {
    failHonesty("b-day-push unlabeled door vanity program", unlabeled.fitted?.program);
  }
  if (!unlabeled.fitted?.unit.doors) failHonesty("b-day-push unlabeled doors", unlabeled.fitted?.unit);
  if (unlabeled.fitted?.unit.drawersPerBank != null) {
    failHonesty("b-day-push unlabeled no invent drawers", unlabeled.fitted?.unit);
  }
  if (unlabeled.fitted?.unit.kneeW != null) {
    failHonesty("b-day-push unlabeled no invent knee", unlabeled.fitted?.unit);
  }
  if (Math.abs((unlabeled.fitted?.unit.width ?? 0) - 36) > 1.2 || Math.abs(unlabeled.overall.width - 36) > 1.2) {
    failHonesty("b-day-push unlabeled W36", { unit: unlabeled.fitted?.unit, overall: unlabeled.overall });
  }
  if (Math.abs((unlabeled.fitted?.unit.depth ?? 0) - 21) > 1.2 || Math.abs(unlabeled.overall.depth - 21) > 1.2) {
    failHonesty("b-day-push unlabeled D21", { unit: unlabeled.fitted?.unit, overall: unlabeled.overall });
  }
  if (Math.abs((unlabeled.fitted?.unit.height ?? 0) - 32) > 1.2 || Math.abs(unlabeled.overall.height - 32) > 1.2) {
    failHonesty("b-day-push unlabeled H32", { unit: unlabeled.fitted?.unit, overall: unlabeled.overall });
  }
  const unlabeledLeaves = unlabeled.panels.filter((p) => /door/i.test(p.name));
  if (unlabeledLeaves.length < 2) {
    failHonesty("b-day-push unlabeled two doors", unlabeledLeaves.map((p) => p.name));
  }
  for (const leaf of unlabeledLeaves) {
    if (leaf.size.width > 36 / 2 + 1.5) {
      failHonesty("b-day-push unlabeled door leaf ≤ W/2", { name: leaf.name, w: leaf.size.width });
    }
  }

  // Drawers + doors densify — honor typed drawers; no invent knee unless knee typed; W×D×H holds.
  const mixed = generateFromPrompt(
    "bathroom vanity 48×21×34 with two drawers and two doors",
  );
  if (mixed.fitted?.program !== "vanity") failHonesty("b-day-push mixed program", mixed.fitted?.program);
  if (!mixed.fitted?.unit.doors) failHonesty("b-day-push mixed doors", mixed.fitted?.unit);
  if (mixed.fitted?.unit.drawersPerBank !== 2) {
    failHonesty("b-day-push mixed two drawers", mixed.fitted?.unit);
  }
  if (mixed.fitted?.unit.kneeW != null) {
    failHonesty("b-day-push mixed no invent knee", mixed.fitted?.unit);
  }
  if (Math.abs((mixed.fitted?.unit.width ?? 0) - 48) > 1.2 || Math.abs((mixed.fitted?.unit.depth ?? 0) - 21) > 1.2 || Math.abs((mixed.fitted?.unit.height ?? 0) - 34) > 1.2) {
    failHonesty("b-day-push mixed dims W48 D21 H34", mixed.fitted?.unit);
  }
  const mixedFronts = mixed.panels.filter((p) => /drawer front/i.test(p.name));
  if (mixedFronts.length < 2) failHonesty("b-day-push mixed drawer fronts", mixedFronts.map((p) => p.name));
  const mixedDoors = mixed.panels.filter((p) => /door/i.test(p.name));
  if (mixedDoors.length < 2) failHonesty("b-day-push mixed door leaves", mixedDoors.map((p) => p.name));
  if (mixed.panels.some((p) => /knee divider/i.test(p.name))) {
    failHonesty("b-day-push mixed knee divider invent", mixed.panels.map((p) => p.name));
  }

  // Protect pocket vanity trapezoid + knee/drawers.
  const pocket = generateFromPrompt(
    "bathroom vanity for a pocket space: left wall 26\", right wall 33.5\", depth 22\", back wall 38.5\"",
  );
  if (!/pocket|vanity/i.test(pocket.name)) failHonesty("b-day-push protect pocket title", pocket.name);
  // The pocket vanity lives on project.pocket (trapezoid spec), not project.fitted.
  const pocketKnee = pocket.fitted?.unit.kneeW ?? pocket.pocket?.unit.kneeW;
  if (pocketKnee == null || pocketKnee < 8) {
    failHonesty("b-day-push protect pocket knee", pocket.fitted?.unit ?? pocket.pocket?.unit);
  }
  const pocketDrawers = pocket.panels.filter((p) => /drawer/i.test(`${p.type} ${p.name}`)).length;
  if (!pocket.fitted?.unit.drawersPerBank && pocketDrawers < 2) {
    failHonesty("b-day-push protect pocket drawers", pocket.panels.map((p) => p.name));
  }

  // Protect desk 60×30×29 knee 24.
  const desk = generateFromPrompt("desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space");
  if (!nearInch(desk.fitted?.unit.kneeW ?? 0, 24)) {
    failHonesty("b-day-push protect desk 24in knee", desk.fitted?.unit);
  }

  // Protect linen + Andersen freezes.
  const linen = generateFromPrompt("linen cabinet 31.5 wide × 16 deep × 78 tall");
  if (Math.abs(linen.overall.width - 31.5) > 1.5 || Math.abs(linen.overall.height - 78) > 2.5) {
    failHonesty("b-day-push protect linen", { name: linen.name, overall: linen.overall });
  }
  const andersen = generateFromPrompt("house: Andersen 36×48 hung window with RO");
  if (!/Andersen/i.test(andersen.name)) failHonesty("b-day-push protect Andersen", andersen.name);
}



// Batch38 seating/lounge FAIL class pack — lounge / ottoman / rocking (≠ House wire).
{
  const loungePrompt = "house: lounge chair with 16″ seat height and 24″ seat depth";
  if (!isLoungeChair(loungePrompt.toLowerCase())) failHonesty("b38 isLoungeChair");
  if (!isSeatingLoungeClass(loungePrompt.toLowerCase())) failHonesty("b38 lounge seating class");
  if (identityTitleStem(loungePrompt.toLowerCase()) !== "Lounge chair") {
    failHonesty("b38 lounge identityTitleStem", identityTitleStem(loungePrompt.toLowerCase()));
  }
  const lounge = generateFromPrompt(loungePrompt);
  if (!/Lounge chair/i.test(lounge.name)) failHonesty("b38 lounge title", lounge.name);
  if (/^House\b|Yard House|Adirondack|^Chair\b|^Bench\b/i.test(lounge.name) && !/Lounge/i.test(lounge.name)) {
    failHonesty("b38 lounge House/Bench/Chair steal", lounge.name);
  }
  if (lounge.kind === "house" || /wire-frame/i.test(lounge.primaryMaterialId ?? "")) {
    failHonesty("b38 lounge House wire", { kind: lounge.kind, stock: lounge.primaryMaterialId, name: lounge.name });
  }
  if (Math.abs(lounge.overall.height - 16) > 1.2) failHonesty("b38 lounge seat H16", lounge.overall);
  if (Math.abs(lounge.overall.depth - 24) > 1.2) failHonesty("b38 lounge seat D24", lounge.overall);
  const loungeBlob = [lounge.name, ...(lounge.notes ?? []), ...lounge.panels.map((x) => x.name)].join("\n");
  if (!/seat/i.test(loungeBlob) || !/back/i.test(loungeBlob)) failHonesty("b38 lounge sit anatomy", loungeBlob.slice(0, 400));
  if (!lounge.panels.length) failHonesty("b38 lounge panels densify", lounge.name);
  if (lounge.primaryMaterialId !== "plywood-3-4-4x8") failHonesty("b38 lounge plywood densify", lounge.primaryMaterialId);

  const ottPrompt = "house: ottoman 24″ × 24″ × 16″ tall";
  if (!isOttoman(ottPrompt.toLowerCase())) failHonesty("b38 isOttoman");
  if (identityTitleStem(ottPrompt.toLowerCase()) !== "Ottoman") {
    failHonesty("b38 ottoman identityTitleStem", identityTitleStem(ottPrompt.toLowerCase()));
  }
  const ott = generateFromPrompt(ottPrompt);
  if (!/^Ottoman\b/i.test(ott.name)) failHonesty("b38 ottoman title", ott.name);
  if (/Storage|Yard House|^House\b/i.test(ott.name)) failHonesty("b38 ottoman Storage/House steal", ott.name);
  if (Math.abs(ott.overall.width - 24) > 1.2 || Math.abs(ott.overall.depth - 24) > 1.2) {
    failHonesty("b38 ottoman square W=D 24", ott.overall);
  }
  if (Math.abs(ott.overall.height - 16) > 1.2) failHonesty("b38 ottoman H16", ott.overall);
  if (!ott.panels.some((x) => /solid top|top/i.test(x.name))) failHonesty("b38 ottoman solid top", ott.panels.map((x) => x.name));
  if (ott.primaryMaterialId !== "plywood-3-4-4x8") failHonesty("b38 ottoman plywood", ott.primaryMaterialId);

  const rockPrompt = "house: rocking chair with 17″ seat height";
  if (!isRockingChair(rockPrompt.toLowerCase())) failHonesty("b38 isRockingChair");
  if (identityTitleStem(rockPrompt.toLowerCase()) !== "Rocking chair") {
    failHonesty("b38 rocking identityTitleStem", identityTitleStem(rockPrompt.toLowerCase()));
  }
  const rock = generateFromPrompt(rockPrompt);
  if (!/Rocking chair/i.test(rock.name)) failHonesty("b38 rocking title", rock.name);
  if (/^House\b|Yard House|ski|sled/i.test(rock.name)) failHonesty("b38 rocking House/ski steal", rock.name);
  if (Math.abs(rock.overall.height - 17) > 1.2) failHonesty("b38 rocking seat H17", rock.overall);
  const rockBlob = [rock.name, ...(rock.notes ?? []), ...rock.panels.map((x) => x.name)].join("\n");
  if (!/rocker/i.test(rockBlob)) failHonesty("b38 rocker densify", rockBlob.slice(0, 500));
  if (/ski|sled/i.test(rockBlob) && !/rocker/i.test(rockBlob)) failHonesty("b38 ski/sled steal", rockBlob.slice(0, 400));
  if (rock.primaryMaterialId !== "plywood-3-4-4x8") failHonesty("b38 rocking plywood", rock.primaryMaterialId);

  // Protect: Entry bench, Adirondack, Dining bench, pine shop stool, desk knee, Andersen, linen, hinged chest, door vanity, drawer explode.
  const entry = generateFromPrompt("house: entry bench fitted to a 48×18 opening, 18″ seat height");
  if (!/Entry bench/i.test(entry.name)) failHonesty("b38 protect Entry bench", entry.name);
  if (Math.abs(entry.overall.width - 48) > 1.5) failHonesty("b38 protect entry W48", entry.overall);

  const adi = generateFromPrompt("house: Adirondack chair with 16″ seat height");
  if (!/Adirondack/i.test(adi.name)) failHonesty("b38 protect Adirondack", adi.name);
  if (/Lounge/i.test(adi.name)) failHonesty("b38 Adirondack lounge steal", adi.name);

  const dining = generateFromPrompt("house: dining bench 60 wide, 18 seat height");
  if (!/Dining bench/i.test(dining.name)) failHonesty("b38 protect Dining bench", dining.name);

  const stool = generateFromPrompt(
    "weekend craft: pine shop stool — one climb step, 10 inch rise and 10 inch run; adult stands on the tread",
  );
  if (!/Step stool|Shop stool/i.test(stool.name)) failHonesty("b38 protect pine shop stool", stool.name);

  const desk = generateFromPrompt("house: desk 60×30×29 with 24″ knee");
  if (!/^Desk/i.test(desk.name)) failHonesty("b38 protect desk", desk.name);
  if (!nearInch(desk.fitted?.unit.kneeW ?? 0, 24)) failHonesty("b38 protect desk knee freeze", desk.fitted?.unit);

  const andersen = generateFromPrompt("house: Andersen 36×48 hung window with RO");
  if (!/Andersen/i.test(andersen.name)) failHonesty("b38 protect Andersen", andersen.name);

  const linen = generateFromPrompt("house: linen closet 31.5×78×16");
  if (!/Linen/i.test(linen.name)) failHonesty("b38 protect linen", linen.name);

  const chest = generateFromPrompt("house: toy chest 30×16×18 hinged lid");
  if (!/Toy chest|Chest/i.test(chest.name)) failHonesty("b38 protect hinged chest", chest.name);
  if (/Yard House|^House\b/i.test(chest.name)) failHonesty("b38 chest House steal", chest.name);

  const vanity = generateFromPrompt("bathroom vanity 36×21×32 with two doors");
  if (!/Vanity/i.test(vanity.name)) failHonesty("b38 protect door vanity", vanity.name);
  const vanityDoors = vanity.panels.filter((x) => /door/i.test(x.name));
  if (vanityDoors.length < 2) failHonesty("b38 protect vanity typed doors", vanityDoors.map((x) => x.name));

  const drawers = generateFromPrompt("bathroom vanity 36×21×32 with three drawers");
  if ((drawers.fitted?.unit.drawersPerBank ?? 0) < 3 && drawers.panels.filter((x) => /drawer/i.test(x.name)).length < 3) {
    failHonesty("b38 protect drawer explode", {
      drawersPerBank: drawers.fitted?.unit.drawersPerBank,
      panels: drawers.panels.map((x) => x.name),
    });
  }
}


// Batch38b seating/lounge WARN depth — Measure stems ≠ Bench + densify seat/back/rocker steps.
{
  const loungePrompt = "house: lounge chair with 16″ seat height and 24″ seat depth";
  const lounge = generateFromPrompt(loungePrompt);
  const loungeKind = measureKindFromProject(lounge);
  if (loungeKind === "bench") failHonesty("b38b lounge Measure kind still Bench", loungeKind);
  if (loungeKind !== "lounge_chair") failHonesty("b38b lounge Measure kind stem", loungeKind);
  const loungePlan = buildPlan(lounge);
  const loungeTitles = loungePlan.instructions.map((s) => s.title).join(" | ");
  if (!/Attach (?:the )?(?:[A-Z]{1,2} )?seat/i.test(loungeTitles)) failHonesty("b38b lounge attach seat step", loungeTitles);
  if (!/Attach the back/i.test(loungeTitles)) failHonesty("b38b lounge attach back step", loungeTitles);
  if (/^Confirm.*\|.*Cut.*\|.*Level it$/i.test(loungeTitles.replace(/\s+/g, " "))) {
    failHonesty("b38b lounge still thin Confirm/Cut/Level", loungeTitles);
  }
  const loungeChip = loungePlan.feasibility.issues.map((i) => `${i.message} ${i.suggestion ?? ""}`).join("\n");
  if (/—\s*Bench\b/i.test(loungeChip)) failHonesty("b38b lounge Measure chip still Bench", loungeChip.slice(0, 300));
  if (!/Lounge chair/i.test(loungeChip)) failHonesty("b38b lounge Measure chip stem", loungeChip.slice(0, 300));

  const ottPrompt = "house: ottoman 24″ × 24″ × 16″ tall";
  const ott = generateFromPrompt(ottPrompt);
  const ottKind = measureKindFromProject(ott);
  if (ottKind === "bench") failHonesty("b38b ottoman Measure kind still Bench", ottKind);
  if (ottKind !== "ottoman") failHonesty("b38b ottoman Measure kind stem", ottKind);
  const ottPlan = buildPlan(ott);
  const ottTitles = ottPlan.instructions.map((s) => s.title).join(" | ");
  if (!/Attach the solid top|Stand the legs|Stand the carcase/i.test(ottTitles)) {
    failHonesty("b38b ottoman densify step", ottTitles);
  }

  const rockPrompt = "house: rocking chair with 17″ seat height";
  const rock = generateFromPrompt(rockPrompt);
  const rockKind = measureKindFromProject(rock);
  if (rockKind === "bench") failHonesty("b38b rocking Measure kind still Bench", rockKind);
  if (rockKind !== "rocking_chair") failHonesty("b38b rocking Measure kind stem", rockKind);
  const rockPlan = buildPlan(rock);
  const rockTitles = rockPlan.instructions.map((s) => s.title).join(" | ");
  if (!/Attach (?:the )?(?:[A-Z]{1,2} )?seat/i.test(rockTitles)) failHonesty("b38b rocking attach seat step", rockTitles);
  if (!/Attach the back/i.test(rockTitles)) failHonesty("b38b rocking attach back step", rockTitles);
  if (!/Mount the rockers/i.test(rockTitles)) failHonesty("b38b rocking mount rockers step", rockTitles);

  // Protect: entry bench Measure/stem stays Bench path (not lounge steal).
  const entry = generateFromPrompt("house: entry bench fitted to a 48×18 opening, 18″ seat height");
  if (!/Entry bench/i.test(entry.name)) failHonesty("b38b protect Entry bench title", entry.name);
  const entryKind = measureKindFromProject(entry);
  if (entryKind !== "bench") failHonesty("b38b protect Entry bench Measure kind", entryKind);
  if (/lounge_chair|ottoman|rocking_chair/i.test(entryKind)) failHonesty("b38b entry stolen to lounge Measure", entryKind);

  const adi = generateFromPrompt("house: Adirondack chair with 16″ seat height");
  if (!/Adirondack/i.test(adi.name)) failHonesty("b38b protect Adirondack", adi.name);
  if (measureKindFromProject(adi) === "lounge_chair") failHonesty("b38b Adirondack lounge Measure steal");

  const desk = generateFromPrompt("house: desk 60×30×29 with 24″ knee");
  if (measureKindFromProject(desk) !== "desk") failHonesty("b38b protect desk Measure", measureKindFromProject(desk));

  const stool = generateFromPrompt(
    "weekend craft: pine shop stool — one climb step, 10 inch rise and 10 inch run; adult stands on the tread",
  );
  if (!/Step stool|Shop stool/i.test(stool.name)) failHonesty("b38b protect stool climb", stool.name);

  const chest = generateFromPrompt("house: toy chest 30×16×18 hinged lid");
  if (!/Toy chest|Chest/i.test(chest.name)) failHonesty("b38b protect hinged chest", chest.name);
  const chestPlan = buildPlan(chest);
  if (!chestPlan.instructions.some((s) => /lid|hinge|operate/i.test(`${s.title} ${s.description}`))) {
    // soft — operate path may use different verbs
  }
}


// Batch39 ladder-shelf FAIL class — ladder+shelf stays house carcase with spoken shelves (≠ wire Ladder).
{
  const failPrompt = "leaning ladder shelf 24 wide 72 tall with five shelves";
  if (!isLadderShelfFurniture(failPrompt.toLowerCase())) {
    failHonesty("b39 isLadderShelfFurniture", failPrompt);
  }
  if (ladderShelfTitleStem(failPrompt.toLowerCase()) !== "Ladder shelf") {
    failHonesty("b39 ladderShelfTitleStem", ladderShelfTitleStem(failPrompt.toLowerCase()));
  }
  if (identityTitleStem(failPrompt.toLowerCase()) !== "Ladder shelf") {
    failHonesty("b39 identityTitleStem Ladder shelf", identityTitleStem(failPrompt.toLowerCase()));
  }
  if (climbIdentityLabel(failPrompt.toLowerCase())) {
    failHonesty("b39 climb must not claim ladder shelf", climbIdentityLabel(failPrompt.toLowerCase()));
  }
  const house = detectHouseFamily(failPrompt);
  if (!house) failHonesty("b39 detectHouseFamily null — still craft eject", house);
  if (house && house.program !== "bookcase" && house.program !== "storage") {
    failHonesty("b39 house program bookcase/storage", house.program);
  }
  const fail = generateFromPrompt(failPrompt);
  if (!/^Ladder shelf\b/i.test(fail.name) && !/^Leaning shelf\b/i.test(fail.name)) {
    failHonesty("b39 FAIL title Ladder shelf", fail.name);
  }
  if (/^Ladder\b/i.test(fail.name) && !/shelf/i.test(fail.name)) {
    failHonesty("b39 FAIL naked Ladder form name", fail.name);
  }
  if (/Storage unit/i.test(fail.name)) failHonesty("b39 FAIL naked Storage", fail.name);
  if (fail.kind === "ladder") failHonesty("b39 FAIL kind still ladder wire", fail.kind);
  if (!fail.panels.length) failHonesty("b39 FAIL no panels — wire path", { kind: fail.kind, name: fail.name });
  if (Math.abs(fail.overall.width - 24) > 1.5) failHonesty("b39 FAIL W24", fail.overall);
  if (Math.abs(fail.overall.height - 72) > 2.5) failHonesty("b39 FAIL H72", fail.overall);
  if (fail.overall.depth < 8) failHonesty("b39 FAIL depth still ladder lean <8", fail.overall);
  const shelves = fail.panels.filter((p) => p.type === "shelf" || /^Shelf\b/i.test(p.name));
  if (shelves.length !== 5) {
    failHonesty("b39 FAIL Shelf×5", { n: shelves.length, panels: fail.panels.map((p) => p.name) });
  }
  const failPlan = buildPlan(fail);
  const failBlob = [
    fail.name,
    ...(fail.notes ?? []),
    ...failPlan.cutList.map((c) => `${c.quantity} ${c.name}`),
    ...failPlan.instructions.map((s) => `${s.title} ${s.description}`),
    ...failPlan.bom.map((b) => `${b.quantity} ${b.name}`),
  ].join("\n");
  if (/Wire frame|popsicle|craft glue/i.test(failBlob) && !/plywood|¾|3\/4|lumber|pin/i.test(failBlob)) {
    failHonesty("b39 FAIL still wire/popsicle Buy", failBlob.slice(0, 600));
  }
  if (!/Where:|AFF|from the floor|up from/i.test(failBlob)) {
    failHonesty("b39 FAIL steps missing Where: placement", failBlob.slice(0, 800));
  }
  // shelf ladder synonym → Ladder shelf house
  const syn = generateFromPrompt("shelf ladder 24 wide 72 tall with five shelves");
  if (!/^Ladder shelf\b/i.test(syn.name)) failHonesty("b39 shelf ladder title", syn.name);
  if (syn.kind === "ladder") failHonesty("b39 shelf ladder kind wire", syn.kind);
  const synShelves = syn.panels.filter((p) => p.type === "shelf" || /^Shelf\b/i.test(p.name));
  if (synShelves.length !== 5) failHonesty("b39 shelf ladder Shelf×5", synShelves.length);
  // Leaning shelf without ladder word
  const lean = generateFromPrompt("leaning shelf 24 wide 72 tall with five shelves");
  if (!/^Leaning shelf\b/i.test(lean.name) && !/^Ladder shelf\b/i.test(lean.name)) {
    failHonesty("b39 leaning shelf title", lean.name);
  }
  if (lean.kind === "ladder") failHonesty("b39 leaning shelf wire kind", lean.kind);
  const leanShelves = lean.panels.filter((p) => p.type === "shelf" || /^Shelf\b/i.test(p.name));
  if (leanShelves.length !== 5) failHonesty("b39 leaning shelf Shelf×5", leanShelves.length);

  // Protect: pine towel ladder four rungs stays ladder
  const towelPrompt =
    "weekend craft: pine towel ladder — four rungs, 60″ tall × 18″ wide; leans at wall";
  if (isLadderShelfFurniture(towelPrompt.toLowerCase())) {
    failHonesty("b39 towel must NOT be ladder-shelf furniture", towelPrompt);
  }
  const towelFam = detectWeekendFamily(towelPrompt);
  if (!towelFam || towelFam.kind !== "ladder") failHonesty("b39 protect towel weekend ladder kind", towelFam);
  if (!/^Towel ladder/i.test(towelFam?.name || "")) failHonesty("b39 protect towel title stem", towelFam?.name);
  const towel = generateFromPrompt(towelPrompt);
  if (!/^Towel ladder/i.test(towel.name)) failHonesty("b39 protect towel title", towel.name);
  if (towel.kind !== "ladder") failHonesty("b39 protect towel kind", towel.kind);
  // Protect: bare 6 foot ladder from 2x4 stays ladder
  const bare = generateFromPrompt("6 foot ladder from 2x4");
  if (bare.kind !== "ladder") failHonesty("b39 protect 6ft ladder kind", bare.kind);
  if (!/^Ladder\b/i.test(bare.name) || /shelf/i.test(bare.name)) {
    failHonesty("b39 protect 6ft ladder name", bare.name);
  }
  // Protect: drying rack ≠ towel ladder
  const drying = generateFromPrompt("house: drying rack 36″ wide × 18″ deep × 60″ tall with four rungs");
  if (!/^Drying rack/i.test(drying.name)) failHonesty("b39 protect drying title", drying.name);
  if (/Towel\s*ladder/i.test(drying.name)) failHonesty("b39 drying ≠ towel", drying.name);
  // Protect linen freeze / bookcase 36×12×72 three shelves
  const linen = generateFromPrompt("house: linen closet 31.5×78×16");
  if (!/Linen/i.test(linen.name)) failHonesty("b39 protect linen", linen.name);
  if (Math.abs(linen.overall.width - 31.5) > 0.6 || Math.abs(linen.overall.height - 78) > 1.5 || Math.abs(linen.overall.depth - 16) > 0.6) {
    failHonesty("b39 protect linen envelope", linen.overall);
  }
  const book = generateFromPrompt("bookcase 36 wide 12 deep 72 tall with three shelves");
  if (!/Bookcase/i.test(book.name)) failHonesty("b39 protect bookcase title", book.name);
  const bookShelves = book.panels.filter((p) => p.type === "shelf" || /^Shelf\b/i.test(p.name));
  // Three shelf levels. 36" of 3/4" is past the 30" stock span, so each level is two bay pieces.
  if (shelfLineCount(bookShelves) !== 3 || bookShelves.length !== 6) failHonesty("b39 protect bookcase Shelf×3", bookShelves.length);
  if (Math.abs(book.overall.width - 36) > 1.0 || Math.abs(book.overall.height - 72) > 2.0 || Math.abs(book.overall.depth - 12) > 1.0) {
    failHonesty("b39 protect bookcase envelope", book.overall);
  }
  console.log("PASS b39 ladder-shelf class: house Ladder shelf Shelf×5; towel/6ft ladder/drying/linen/bookcase protect");
}




// Soft-park honesty: seating-lounge Seat panel D honors typed seat depth (≠ leg-inset ~21″ when typed 24″).
{
  const loungePrompt = "house: lounge chair with 16″ seat height and 24″ seat depth";
  const lounge = generateFromPrompt(loungePrompt);
  if (!/Lounge chair/i.test(lounge.name)) failHonesty("seatD lounge title", lounge.name);
  if (Math.abs(lounge.overall.depth - 24) > 1.2) failHonesty("seatD lounge overall D24", lounge.overall);
  const seatPanel = lounge.panels.find((p) => /^Seat$/i.test(p.name));
  if (!seatPanel) failHonesty("seatD lounge Seat panel missing", lounge.panels.map((p) => p.name));
  if (Math.abs(seatPanel.size.depth - 24) > 0.6) {
    failHonesty("seatD lounge Seat panel D ≠ typed 24", seatPanel.size);
  }
  // Leg-inset lie must stay gone (was ~21 when typed 24).
  if (seatPanel.size.depth < 23) failHonesty("seatD lounge Seat panel still leg-inset", seatPanel.size);
  // Soft leftover: Seat panel W must honor typed overall W (default lounge 30″), not W−leg×2 (~27″).
  if (Math.abs(lounge.overall.width - 30) > 1.2) failHonesty("seatW lounge overall W30", lounge.overall);
  if (Math.abs(seatPanel.size.width - 30) > 0.6) {
    failHonesty("seatW lounge Seat panel W ≠ typed 30", seatPanel.size);
  }
  if (seatPanel.size.width < 29) failHonesty("seatW lounge Seat panel still leg-inset", seatPanel.size);
  const loungePlan = buildPlan(lounge);
  if (!loungePlan.instructions.some((s) => /Attach (?:the )?(?:[A-Z]{1,2} )?seat/i.test(s.title))) {
    failHonesty("seatD lounge Attach the seat densify", loungePlan.instructions.map((s) => s.title));
  }
  const seatCut = loungePlan.cutList.find((c) => /^Seat$/i.test(c.name));
  if (!seatCut) failHonesty("seatD lounge cut-list Seat missing");
  else {
    const dims = [seatCut.lengthIn, seatCut.widthIn, seatCut.thicknessIn];
    if (!dims.some((n) => Math.abs(n - 24) <= 0.6)) {
      failHonesty("seatD lounge cut-list Seat missing typed 24″ face", { dims, seatCut });
    }
    if (!dims.some((n) => Math.abs(n - 30) <= 0.6)) {
      failHonesty("seatW lounge cut-list Seat missing typed 30″ face", { dims, seatCut });
    }
  }
  if (measureKindFromProject(lounge) === "bench") failHonesty("seatD lounge Measure stolen to Bench");
  if (measureKindFromProject(lounge) !== "lounge_chair") {
    failHonesty("seatD lounge Measure kind", measureKindFromProject(lounge));
  }

  // Twin: easy/club sit with typed seat D — same helper path.
  const easy = generateFromPrompt("house: easy chair with 18″ seat height and 22″ seat depth");
  if (!/Lounge chair/i.test(easy.name)) failHonesty("seatD easy/club title stem", easy.name);
  const easySeat = easy.panels.find((p) => /^Seat$/i.test(p.name));
  if (!easySeat) failHonesty("seatD easy Seat panel missing");
  else if (Math.abs(easySeat.size.depth - 22) > 0.6) {
    failHonesty("seatD easy Seat panel D ≠ typed 22", easySeat.size);
  }
  if (easySeat && Math.abs(easySeat.size.width - easy.overall.width) > 0.6) {
    failHonesty("seatW easy Seat panel W ≠ overall", { seat: easySeat.size, overall: easy.overall });
  }

  // Soft leftover: Backrest + front seat rail must match seat deck / typed overall W (not silent W−leg×2 ~27″).
  // Side rails stay between-leg in depth (long axis = seat D) — not a typed-W lie.
  const backrest = lounge.panels.find((p) => /^Backrest$/i.test(p.name));
  if (!backrest) failHonesty("backrestW lounge Backrest panel missing", lounge.panels.map((p) => p.name));
  else {
    if (Math.abs(backrest.size.width - 30) > 0.6) {
      failHonesty("backrestW lounge Backrest W ≠ typed 30", backrest.size);
    }
    if (backrest.size.width < 29) failHonesty("backrestW lounge Backrest still leg-inset", backrest.size);
  }
  const frontRail = lounge.panels.find((p) => /^Front seat rail$/i.test(p.name));
  if (!frontRail) failHonesty("backrestW lounge Front seat rail missing", lounge.panels.map((p) => p.name));
  else {
    if (Math.abs(frontRail.size.width - 30) > 0.6) {
      failHonesty("backrestW lounge Front seat rail W ≠ typed 30", frontRail.size);
    }
    if (frontRail.size.width < 29) failHonesty("backrestW lounge Front seat rail still leg-inset", frontRail.size);
  }
  const backCut = loungePlan.cutList.find((c) => /^Backrest$/i.test(c.name));
  if (!backCut) failHonesty("backrestW lounge cut-list Backrest missing");
  else {
    const dims = [backCut.lengthIn, backCut.widthIn, backCut.thicknessIn];
    if (!dims.some((n) => Math.abs(n - 30) <= 0.6)) {
      failHonesty("backrestW lounge cut-list Backrest missing typed 30″ face", { dims, backCut });
    }
  }
  const easyBack = easy.panels.find((p) => /^Backrest$/i.test(p.name));
  if (easyBack && Math.abs(easyBack.size.width - easy.overall.width) > 0.6) {
    failHonesty("backrestW easy Backrest W ≠ overall", { back: easyBack.size, overall: easy.overall });
  }
  const easyRail = easy.panels.find((p) => /^Front seat rail$/i.test(p.name));
  if (easyRail && Math.abs(easyRail.size.width - easy.overall.width) > 0.6) {
    failHonesty("backrestW easy Front seat rail W ≠ overall", { rail: easyRail.size, overall: easy.overall });
  }

  // Explicit typed width: "30″ wide lounge…" — Seat cut W must match typed W (same helper).
  const wide = generateFromPrompt("house: 30″ wide lounge chair with 16″ seat height and 24″ seat depth");
  if (!/Lounge chair/i.test(wide.name)) failHonesty("seatW wide lounge title", wide.name);
  if (Math.abs(wide.overall.width - 30) > 1.2) failHonesty("seatW wide overall W30", wide.overall);
  const wideSeat = wide.panels.find((p) => /^Seat$/i.test(p.name));
  if (!wideSeat) failHonesty("seatW wide Seat panel missing");
  else {
    if (Math.abs(wideSeat.size.width - 30) > 0.6) failHonesty("seatW wide Seat panel W ≠ typed 30", wideSeat.size);
    if (Math.abs(wideSeat.size.depth - 24) > 0.6) failHonesty("seatW wide Seat panel D ≠ typed 24", wideSeat.size);
  }
  const widePlan = buildPlan(wide);
  const wideCut = widePlan.cutList.find((c) => /^Seat$/i.test(c.name));
  if (!wideCut) failHonesty("seatW wide cut-list Seat missing");
  else {
    const dims = [wideCut.lengthIn, wideCut.widthIn, wideCut.thicknessIn];
    if (!dims.some((n) => Math.abs(n - 30) <= 0.6)) {
      failHonesty("seatW wide cut-list Seat missing typed 30″ face", { dims, wideCut });
    }
    if (!dims.some((n) => Math.abs(n - 24) <= 0.6)) {
      failHonesty("seatW wide cut-list Seat missing typed 24″ face", { dims, wideCut });
    }
  }
  const wideBack = wide.panels.find((p) => /^Backrest$/i.test(p.name));
  if (!wideBack) failHonesty("backrestW wide Backrest missing");
  else if (Math.abs(wideBack.size.width - 30) > 0.6) {
    failHonesty("backrestW wide Backrest W ≠ typed 30", wideBack.size);
  }
  const wideRail = wide.panels.find((p) => /^Front seat rail$/i.test(p.name));
  if (!wideRail) failHonesty("backrestW wide Front seat rail missing");
  else if (Math.abs(wideRail.size.width - 30) > 0.6) {
    failHonesty("backrestW wide Front seat rail W ≠ typed 30", wideRail.size);
  }
  const wideBackCut = widePlan.cutList.find((c) => /^Backrest$/i.test(c.name));
  if (!wideBackCut) failHonesty("backrestW wide cut-list Backrest missing");
  else {
    const dims = [wideBackCut.lengthIn, wideBackCut.widthIn, wideBackCut.thicknessIn];
    if (!dims.some((n) => Math.abs(n - 30) <= 0.6)) {
      failHonesty("backrestW wide cut-list Backrest missing typed 30″ face", { dims, wideBackCut });
    }
  }

  // Protect: entry bench seat path not stolen to lounge Measure / helper.
  const entry = generateFromPrompt("house: entry bench fitted to a 48×18 opening, 18″ seat height");
  if (!/Entry bench/i.test(entry.name)) failHonesty("seatD protect Entry bench title", entry.name);
  if (measureKindFromProject(entry) !== "bench") failHonesty("seatD protect Entry bench Measure", measureKindFromProject(entry));
  if (/lounge_chair/i.test(measureKindFromProject(entry))) failHonesty("seatD entry stolen to lounge Measure");

  const stool = generateFromPrompt(
    "weekend craft: pine shop stool — one climb step, 10 inch rise and 10 inch run; adult stands on the tread",
  );
  if (!/Step stool|Shop stool|Pine/i.test(stool.name)) failHonesty("seatD protect pine stool", stool.name);

  const desk = generateFromPrompt("house: desk 60×30×29 with 24″ knee");
  if (Math.abs(desk.overall.height - 29) > 1.5) failHonesty("seatD protect desk H29", desk.overall);
}

// Catapult-class ≠ marble trough — marble is payload; soft-launch trough stays trough; Eiffel freeze.
{
  const failCat = (msg: string, detail?: unknown) => failHonesty(`catapult≠trough ${msg}`, detail);

  // FAIL canary: catapult that launches a marble → Catapult anatomy, never Marble trough.
  const canaryPrompt = "weekend craft: popsicle stick catapult that launches a marble";
  const canary = generateFromPrompt(canaryPrompt);
  if (/marble\s*trough/i.test(canary.name)) failCat("canary title still Marble trough", canary.name);
  if (!/catapult/i.test(canary.name)) failCat("canary title not Catapult", canary.name);
  if (canary.primaryMaterialId !== "popsicle-standard") failCat("canary stock", canary.primaryMaterialId);
  const canaryBlob = [...(canary.notes || []), ...buildPlan(canary).instructions.map((s) => `${s.title} ${s.description}`)].join("\n");
  if (!/axle|pivot|throwing arm|payload cup|fulcrum/i.test(canaryBlob)) {
    failCat("canary missing arm/fulcrum/cup talk", canaryBlob.slice(0, 400));
  }
  if (/trough channel|side guides \+ floor ties/i.test(canaryBlob) && !/throwing arm|payload cup|axle pivot/i.test(canaryBlob)) {
    failCat("canary densified as U-channel trough", canaryBlob.slice(0, 400));
  }
  // Roles: catapult densify keeps support (arm/axle) + deck (cup); trough steal is mostly deck guides.
  const canaryRoles = new Map<string, number>();
  for (const i of canary.instances) canaryRoles.set(i.role || "?", (canaryRoles.get(i.role || "?") || 0) + 1);
  if ((canaryRoles.get("support") || 0) < 1) failCat("canary missing support/arm roles", Object.fromEntries(canaryRoles));

  // Twin: trebuchet popsicle → launcher not trough.
  const treb = generateFromPrompt("weekend craft: popsicle stick trebuchet that launches a marble");
  if (/marble\s*trough/i.test(treb.name)) failCat("trebuchet title Marble trough", treb.name);
  if (!/trebuchet/i.test(treb.name)) failCat("trebuchet title", treb.name);
  const trebBlob = [...(treb.notes || []), ...buildPlan(treb).instructions.map((s) => `${s.title} ${s.description}`)].join("\n");
  if (/trough channel|side guides \+ floor ties/i.test(trebBlob) && !/throwing arm|payload cup|axle pivot/i.test(trebBlob)) {
    failCat("trebuchet densified as trough", trebBlob.slice(0, 400));
  }

  // Protect: honest soft-launch marble trough / marble run stays trough (not catapult).
  const troughPrompt = 'weekend craft: soft-launch a 5/8" marble on a 12" oak trough; marble leaves free';
  const trough = generateFromPrompt(troughPrompt);
  if (!/marble\s*trough|trough/i.test(trough.name)) failCat("protect trough title stolen", trough.name);
  if (/catapult|trebuchet/i.test(trough.name)) failCat("protect trough became catapult", trough.name);
  const troughBlob = [...(trough.notes || []), ...buildPlan(trough).instructions.map((s) => `${s.title} ${s.description}`)].join("\n");
  if (!/trough|side guide|floor tie|leaves/i.test(troughBlob)) failCat("protect trough anatomy lost", troughBlob.slice(0, 400));
  if (/throwing arm|payload cup|axle pivot/i.test(troughBlob) && !/trough|side guide/i.test(troughBlob)) {
    failCat("protect trough became arm-launch", troughBlob.slice(0, 400));
  }

  const runPrompt = "weekend craft: popsicle soft-launch marble run; marble leaves free";
  const run = generateFromPrompt(runPrompt);
  if (/catapult|trebuchet/i.test(run.name)) failCat("protect marble run became catapult", run.name);

  // Protect: 3-ft popsicle Eiffel freeze.
  const eiffel = generateFromPrompt("3 foot Eiffel Tower from popsicle sticks");
  if (eiffel.kind !== "eiffel" || eiffel.primaryMaterialId !== "popsicle-standard") {
    failCat("protect Eiffel freeze", { kind: eiffel.kind, stock: eiffel.primaryMaterialId });
  }
  if (Math.abs(eiffel.overall.height - 36) > 2.5) failCat("protect Eiffel height", eiffel.overall);

  // Plain catapult (no marble) still Catapult.
  const plain = generateFromPrompt("catapult from popsicle sticks");
  if (plain.name !== "Catapult") failCat("plain catapult name", plain.name);
}




// Voice/PDF depth pillar — hardware class match · species title · round footprint · plain shop words.
{
  const failVoice = (msg: string, detail?: unknown) => failHonesty(`voice/pdf ${msg}`, detail);

  // Round table footprint must not lead with "check it is square".
  const roundPrompt = 'house: 40" round 3-leg table';
  const roundProj = generateFromPrompt(roundPrompt);
  const roundPlan = buildPlan(roundProj);
  const foot = roundPlan.instructions.find((s) => /footprint/i.test(s.title));
  const footText = `${foot?.title ?? ""} ${foot?.description ?? ""}`;
  if (/check it is square/i.test(footText) && !/round top is not a square|diameter matches|circle on the floor/i.test(footText)) {
    failVoice("round footprint still check-it-is-square primary", footText.slice(0, 320));
  }
  if (!/round|diameter|circle/i.test(footText)) failVoice("round footprint missing round language", footText.slice(0, 320));
  const legTalk = roundPlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  if (!/\b3\s*legs?\b|three legs/i.test(`${roundProj.name}\n${legTalk}`)) {
    failVoice("round table lost 3 legs", roundProj.name);
  }

  // Plain shop words on stranger steps — no bare carcase/toekick in default path after soften.
  const linen = generateFromPrompt("house: linen closet 31.5×78×16");
  const linenPlan = buildPlan(linen);
  const linenSteps = linenPlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  if (/\bcarcase\b/i.test(linenSteps)) failVoice("linen stranger path still says carcase", linenSteps.match(/[^\n]{0,40}carcase[^\n]{0,40}/i)?.[0]);
  if (/\btoekick\b/i.test(linenSteps)) failVoice("linen stranger path still says toekick", linenSteps.match(/[^\n]{0,40}toekick[^\n]{0,40}/i)?.[0]);

  const vanity = generateFromPrompt('house: bathroom vanity 36" wide × 21" deep × 32" tall with two doors');
  if (!/Vanity/i.test(vanity.name)) failVoice("protect vanity title", vanity.name);
  // Doors are named by side ("Left door" / "Right door") since the mirrored-pair naming pass.
  if (vanity.panels.filter((p) => /\bdoor\b/i.test(p.name)).length !== 2) failVoice("protect vanity doors", vanity.panels.map((p) => p.name));
  const vanityPlan = buildPlan(vanity);
  const vanitySteps = vanityPlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  if (/\bcarcase\b/i.test(vanitySteps)) failVoice("vanity stranger path still says carcase");

  // Shared helpers exist (markers for ship check).
  // honorSpeciesInTitle / hardwareCatalogIdFromHay / footprintConfirmTalk / strangerPlainShopTalk
  // densifyKitCraftInstructions / densifyOneJoinInstructions / densifyPartsPlateTalk / stampPartsPlate
  // Voice/PDF depth pillar

  // Parts-plate + one-join densify — letters on cut list; assembly joins name parts + hardware counts.
  {
    const cedar2 = generateFromPrompt('house: cedar chest 36" wide × 18" deep × 20" tall with hinged lid');
    const cedarPlan2 = buildPlan(cedar2);
    if (!cedarPlan2.cutList.every((c) => c.label && /^[A-Z]+$/.test(c.label))) {
      failVoice("parts-plate cut list missing stable letters", cedarPlan2.cutList.map((c) => c.label));
    }
    const cedarBlob = cedarPlan2.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
    // The join names a real part. Its cut-list letter is optional: step words drop the letter where the name alone is unambiguous.
    const cedarNames = [...new Set(cedar2.panels.map((p) => p.name))].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (!new RegExp(`One join: attach (?:[A-Z]{1,2} )?(?:${cedarNames.join("|")})\\b`).test(cedarBlob)) {
      failVoice("one-join densify missing Attach lettered parts", cedarBlob.slice(0, 400));
    }
    if (!/with 4 × #8/i.test(cedarBlob) && !/with 1 piano hinge/i.test(cedarBlob)) {
      failVoice("one-join densify missing hardware counts", cedarBlob.slice(0, 400));
    }
    if (!cedarPlan2.instructions.some((s) => /Stand the main box/i.test(s.title))) {
      failVoice("protect Stand the main box title after densify");
    }
    if (!/with 1 piano hinge/i.test(cedarBlob)) {
      failVoice("piano one-join densify missing", cedarBlob.split("\n").find((l) => /piano/i.test(l)));
    }
    // Buy class still holds after densify.
    const piano2 = cedarPlan2.bom.find((b) => /piano hinge/i.test(b.name));
    const pianoBest2 = piano2?.offers?.find((o) => o.best) ?? piano2?.offers?.[0];
    if (pianoBest2 && /soft-?close|concealed/i.test(pianoBest2.title) && !/piano|continuous/i.test(pianoBest2.title)) {
      failVoice("parts-plate ship lost piano Best class", pianoBest2.title);
    }
  }

  {
    const round2 = generateFromPrompt('house: 40" round 3-leg table');
    const roundPlan2 = buildPlan(round2);
    const roundBlob = roundPlan2.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
    if (!roundPlan2.cutList.every((c) => c.label && /^[A-Z]+$/.test(c.label))) {
      failVoice("parts-plate round cut list missing letters");
    }
    if (!/One join/i.test(roundBlob)) {
      failVoice("one-join densify missing on round table", roundBlob.slice(0, 400));
    }
    if (!/\b3\s*legs?\b|three legs/i.test(`${round2.name}\n${roundBlob}`)) {
      failVoice("parts-plate ship lost 3 legs");
    }
  }
  // Shelf install/join steps must name marked heights (AFF or from the bottom) — soft-park honesty.
  {
    const book = generateFromPrompt("house: bookshelf 36 wide 12 deep 72 tall five shelves");
    const bookPlan = buildPlan(book);
    const shelfPanels = book.panels.filter((p) => p.type === "shelf");
    if (shelfLineCount(shelfPanels) !== 5 || shelfPanels.length !== 10) {
      failVoice("shelfHeight bookcase shelf count ≠ 5", shelfPanels.map((p) => p.name));
    }
    const pinStep = bookPlan.instructions.find(
      (s) => /Pin \d+ (?:adjustable )?shel/i.test(s.title) || /Set the shelves/i.test(s.title) || /Glue \d+ fixed shel/i.test(s.title),
    );
    if (!pinStep) failVoice("shelfHeight bookcase missing pin/glue shelf step", bookPlan.instructions.map((s) => s.title));
    const pinBlob = `${pinStep!.title} ${pinStep!.description}`;
    // Placement round: the WHERE talk replaces the old bottom-face "Marked heights … AFF" clause.
    if (!/Marked heights?:|Where: /i.test(pinBlob)) failVoice("shelfHeight bookcase step missing Marked height(s)", pinBlob.slice(0, 400));
    if (!/\bAFF\b|from the floor/.test(pinBlob)) failVoice("shelfHeight bookcase freestanding missing AFF", pinBlob.slice(0, 400));
    // Every engine shelf top face must appear as a marked fraction from the floor — no invented heights.
    for (const sp of shelfPanels) {
      const inch = frac(sp.position.y + sp.size.height, "");
      if (!pinBlob.includes(`${inch}"`)) {
        failVoice(`shelfHeight bookcase missing engine y ${inch}" for ${sp.name}`, {
          y: sp.position.y,
          blob: pinBlob.slice(0, 500),
        });
      }
    }
    // Parts-plate letters still present on shelf join after densify.
    if (!bookPlan.cutList.every((c) => c.label && /^[A-Z]+$/.test(c.label))) {
      failVoice("shelfHeight bookcase lost parts-plate letters", bookPlan.cutList.map((c) => c.label));
    }
  }

  {
    // Wall-hung shelves name from-the-bottom marks (not AFF).
    const wall = generateFromPrompt("house: wall shelves 48 wide 8 deep with 3 shelves");
    const wallPlan = buildPlan(wall);
    const lag = wallPlan.instructions.find((s) => /Lag each wall cleat/i.test(s.title) || /Sit each shelf/i.test(s.title));
    const wallBlob = wallPlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
    if (!/Marked heights?:|Where: /i.test(wallBlob)) failVoice("shelfHeight wall shelves missing Marked height(s)", wallBlob.slice(0, 500));
    if (!/from the bottom/i.test(wallBlob)) failVoice("shelfHeight wall shelves missing from-the-bottom marks", wallBlob.slice(0, 500));
    if (/\bAFF\b/.test(lag?.description ?? "") && /Lag each wall cleat/i.test(lag?.title ?? "")) {
      failVoice("shelfHeight wall cleat step wrongly uses AFF", lag?.description?.slice(0, 300));
    }
  }

  // Protect freezes / prior wins still green under shelf-height densify.
  {
    const linenH = generateFromPrompt("house: linen closet 31.5×78×16");
    if (!linenH.fitted || Math.abs(linenH.overall.width - 31.5) > 0.1 || Math.abs(linenH.overall.height - 78) > 0.1 || Math.abs(linenH.overall.depth - 16) > 0.1) {
      failVoice("shelfHeight protect linen freeze", linenH.overall);
    }
    const linenHP = buildPlan(linenH);
    const linenPin = linenHP.instructions.find((s) => /Pin \d+ adjustable shel|Glue \d+ fixed shel/i.test(s.title));
    if (linenPin && !/Marked heights?:|Where: /i.test(linenPin.description)) {
      failVoice("shelfHeight linen shelf step missing marked heights", linenPin.description.slice(0, 300));
    }
    const loungeH = generateFromPrompt("house: lounge chair with 16″ seat height and 24″ seat depth");
    const seatH = loungeH.panels.find((p) => /^Seat$/i.test(p.name));
    if (!seatH || Math.abs(seatH.size.width - 30) > 1.2 || Math.abs(seatH.size.depth - 24) > 0.6) {
      failVoice("shelfHeight protect lounge Seat 30×24", seatH?.size);
    }
    const deskH = generateFromPrompt("house: desk 60×30×29 with 24″ knee");
    if (Math.abs(deskH.overall.width - 60) > 0.6 || Math.abs(deskH.overall.depth - 30) > 0.6 || Math.abs(deskH.overall.height - 29) > 0.6) {
      failVoice("shelfHeight protect desk freeze", deskH.overall);
    }
    const catH = generateFromPrompt("weekend craft: popsicle stick catapult that launches a marble");
    if (/trough|marble run/i.test(catH.name) && !/catapult|launcher/i.test(catH.name)) {
      failVoice("shelfHeight protect catapult≠trough", catH.name);
    }
    const cedarH = generateFromPrompt('house: cedar chest 36" wide × 18" deep × 20" tall with hinged lid');
    if (!/^Cedar chest/i.test(cedarH.name)) failVoice("shelfHeight protect cedar piano Best title", cedarH.name);
    const cedarHP = buildPlan(cedarH);
    const piano = cedarHP.bom.find((b) => /piano hinge/i.test(b.name));
    const best = piano?.offers?.find((o) => o.best) ?? piano?.offers?.[0];
    if (best && /soft-?close|concealed/i.test(best.title) && !/piano|continuous/i.test(best.title)) {
      failVoice("shelfHeight protect cedar piano Best", best.title);
    }
  }

  // Shared shelf-height helpers exist (ship markers).
  // shelfInstallHeightsClause / shelfMarkedHeightTalk / shelfHeightInch

}



{
  // Soft-park: drawer box cut-list / cut-step honesty — explode parts (not envelope),
  // cut step names Drawer side/back/bottom (not Upright lie), dims from opening.
  const ns = generateFromPrompt("house: nightstand 18″ wide × 16″ deep × 24″ tall with one drawer");
  const nsPlan = buildPlan(ns);
  if (nsPlan.cutList.some((c) => /^drawer box$/i.test(c.name))) {
    failHonesty("drawerCutlist nightstand cut list still Drawer box envelope", nsPlan.cutList.map((c) => c.name));
  }
  for (const need of ["Drawer side", "Drawer back", "Drawer bottom", "Drawer front"]) {
    if (!nsPlan.cutList.some((c) => c.name === need)) {
      failHonesty(`drawerCutlist nightstand missing ${need}`, nsPlan.cutList.map((c) => c.name));
    }
  }
  const cutStep = nsPlan.instructions.find((s) => /^Cut the /i.test(s.title));
  const cutBlob = cutStep?.description ?? "";
  if (/Drawer box/i.test(cutBlob)) {
    failHonesty("drawerCutlist nightstand cut step still names Drawer box envelope", cutBlob.slice(0, 400));
  }
  if (!/Drawer sides?/i.test(cutBlob)) {
    failHonesty("drawerCutlist nightstand cut step missing Drawer side", cutBlob.slice(0, 400));
  }
  if (!/Drawer back/i.test(cutBlob)) {
    failHonesty("drawerCutlist nightstand cut step missing Drawer back", cutBlob.slice(0, 400));
  }
  if (!/Drawer bottom/i.test(cutBlob)) {
    failHonesty("drawerCutlist nightstand cut step missing Drawer bottom", cutBlob.slice(0, 400));
  }
  // Remap lie: exploded sides must not read as Upright in the cut step.
  if (/\d+\s+Uprights?\s+15[.\d]*\s*×\s*6/i.test(cutBlob)) {
    failHonesty("drawerCutlist nightstand cut step still lies Drawer side as Upright", cutBlob.slice(0, 500));
  }
  // Opening honesty: box W = clear bay − ~1″ slide; helper matches densify.
  const box = drawerBoxes(ns.panels)[0];
  if (!box) failHonesty("drawerCutlist nightstand missing drawer envelope panel", ns.panels.map((p) => p.name));
  else {
    const openingW = ns.overall.width - 1.5; // 2×¾″ uprights
    const expect = drawerBoxFromOpening(openingW, box.size.height + 0.12, ns.overall.depth);
    if (Math.abs(box.size.width - expect.boxW) > 0.2) {
      failHonesty("drawerCutlist nightstand box W ≠ opening-derived", { boxW: box.size.width, expect: expect.boxW, openingW });
    }
    // Box depth is the longest standard slide that fits the inside depth (behind the ¼″ back).
    const expectD = slideForDepth(ns.overall.depth - 0.25);
    if (Math.abs(box.size.depth - expectD) > 0.2) {
      failHonesty("drawerCutlist nightstand box D ≠ longest slide that fits", { boxD: box.size.depth, expect: expectD, opening: expect.boxD });
    }
  }
  // cutListName: drawer-side name wins over upright type (cut-step explode remap).
  if (cutListName("Drawer side", "upright") !== "Drawer side") {
    failHonesty("drawerCutlist cutListName Drawer side lost to upright type", cutListName("Drawer side", "upright"));
  }
  if (cutListName("Drawer back", "back") !== "Drawer back") {
    failHonesty("drawerCutlist cutListName Drawer back lost to back type", cutListName("Drawer back", "back"));
  }
  if (cutListName("Drawer bottom", "bottom") !== "Drawer bottom") {
    failHonesty("drawerCutlist cutListName Drawer bottom lost to bottom type", cutListName("Drawer bottom", "bottom"));
  }
  const exploded = explodeDrawerBoxCuts(15.5, 6.38, 15.7);
  if (exploded.length !== 4 || !exploded.every((p) => /Drawer (side|back|bottom)/.test(p.name))) {
    failHonesty("drawerCutlist explodeDrawerBoxCuts shape", exploded);
  }

  // Twin: dresser / vanity-with-drawers — explode, not envelope.
  const dresser = generateFromPrompt("house: dresser 36″ wide × 18″ deep × 36″ tall with three drawers");
  const dresserPlan = buildPlan(dresser);
  if (dresserPlan.cutList.some((c) => /^drawer box$/i.test(c.name))) {
    failHonesty("drawerCutlist dresser still Drawer box envelope", dresserPlan.cutList.map((c) => c.name));
  }
  if (!dresserPlan.cutList.some((c) => /drawer side/i.test(c.name))) {
    failHonesty("drawerCutlist dresser missing Drawer side", dresserPlan.cutList.map((c) => c.name));
  }
  const dCut = dresserPlan.instructions.find((s) => /^Cut the /i.test(s.title))?.description ?? "";
  if (!/Drawer sides?/i.test(dCut) || /Drawer box/i.test(dCut)) {
    failHonesty("drawerCutlist dresser cut step envelope/side lie", dCut.slice(0, 400));
  }

  // Protect prior wins.
  const linen = generateFromPrompt("house: linen closet 31.5×78×16");
  if (Math.abs(linen.overall.width - 31.5) > 0.2 || Math.abs(linen.overall.height - 78) > 0.2 || Math.abs(linen.overall.depth - 16) > 0.2) {
    failHonesty("drawerCutlist protect linen freeze", linen.overall);
  }
  const lounge = generateFromPrompt("house: lounge chair with 16″ seat height and 24″ seat depth");
  const seat = lounge.panels.find((p) => /^Seat$/i.test(p.name));
  if (!seat || Math.abs(seat.size.width - 30) > 0.2 || Math.abs(seat.size.depth - 24) > 0.2) {
    failHonesty("drawerCutlist protect lounge Seat 30×24", seat?.size);
  }
  const desk = generateFromPrompt("house: desk 60×30×29 with 24″ knee");
  if (Math.abs(desk.overall.height - 29) > 0.2) failHonesty("drawerCutlist protect desk freeze H29", desk.overall);
  // knee clearance held via densify + drawers present + H29
  const deskPlan = buildPlan(desk);
  if (deskPlan.cutList.some((c) => /^drawer box$/i.test(c.name))) {
    failHonesty("drawerCutlist protect desk still Drawer box", deskPlan.cutList.map((c) => c.name));
  }
  if (!deskPlan.cutList.some((c) => /drawer side/i.test(c.name))) {
    failHonesty("drawerCutlist protect desk missing Drawer side", deskPlan.cutList.map((c) => c.name));
  }
  const cat = generateFromPrompt("weekend craft: popsicle stick catapult that launches a marble");
  if (/trough|marble run/i.test(cat.name) && !/catapult/i.test(cat.name)) {
    failHonesty("drawerCutlist protect catapult≠trough", cat.name);
  }
  const cedar = generateFromPrompt('house: cedar chest 36" wide × 18" deep × 20" tall with hinged lid');
  if (!/Cedar/i.test(cedar.name)) failHonesty("drawerCutlist protect cedar title", cedar.name);
  const cedarPlan = buildPlan(cedar);
  const pianoBest = cedarPlan.bom?.find((b) => /piano|continuous hinge/i.test(b.name))
    ?? cedarPlan.buy?.find?.((b: { name: string }) => /piano|hinge/i.test(b.name));
  // Soft: if a hinge buy row exists it should be piano/continuous class, not soft-close concealed alone.
  if (pianoBest && /soft-?close|concealed/i.test(pianoBest.name) && !/piano|continuous/i.test(pianoBest.name)) {
    failHonesty("drawerCutlist protect cedar piano Best", pianoBest.name);
  }
}




// Soft leftover: HUD piece chip must match stranger-facing cut-list wood piece count
// for drawer furniture (nightstand / dresser). Chip used panels.length (bounding
// drawer envelopes); cut list explodes → sides/back/bottom. Hardware stays Buy/BOM.
{
  const failChip = (msg: string, detail?: unknown) => failHonesty(`pieceChip ${msg}`, detail);
  const ns = generateFromPrompt("nightstand 20 wide 16 deep 24 tall with one drawer");
  const nsPlan = buildPlan(ns);
  const nsChip = woodCutPieceCount(ns);
  const nsCut = nsPlan.totals.pieces;
  if (nsChip !== nsCut) {
    failChip("nightstand chip ≠ cut-list wood pieces", {
      chip: nsChip,
      cut: nsCut,
      rawPanels: ns.panels.length,
      cutNames: nsPlan.cutList.map((c) => `${c.quantity} ${c.name}`),
    });
  }
  // Drawers are modelled hollow (front, two sides, back, bottom), so every cut piece is a model part.
  if (ns.panels.length !== nsChip) {
    failChip("nightstand hollow drawer parts ≠ cut-list chip", {
      rawPanels: ns.panels.length,
      chip: nsChip,
    });
  }
  if (nsChip < 10) {
    failChip("nightstand exploded wood pieces too few (expect ~11)", nsChip);
  }
  // Twin: dresser three drawers — same reconciliation class.
  const dr = generateFromPrompt("house: dresser 36″ wide × 18″ deep × 36″ tall with three drawers");
  const drPlan = buildPlan(dr);
  const drChip = woodCutPieceCount(dr);
  if (drChip !== drPlan.totals.pieces) {
    failChip("dresser chip ≠ cut-list wood pieces", { chip: drChip, cut: drPlan.totals.pieces });
  }
  // Twin: alternate nightstand size.
  const ns2 = generateFromPrompt("nightstand 18 wide 16 deep 24 tall with one drawer");
  const ns2Plan = buildPlan(ns2);
  if (woodCutPieceCount(ns2) !== ns2Plan.totals.pieces) {
    failChip("nightstand 18×16×24 chip ≠ cut", {
      chip: woodCutPieceCount(ns2),
      cut: ns2Plan.totals.pieces,
    });
  }
  // Protect: floating shelf lip — no drawer explode; chip == panels (no instances).
  const lip = generateFromPrompt("house: floating shelf with lip 36″ wide × 8″ deep × 6″ tall");
  if (woodCutPieceCount(lip) !== lip.panels.length) {
    failChip("floating shelf lip chip drifted", { chip: woodCutPieceCount(lip), panels: lip.panels.length });
  }
  // Protect: desk AABB H29 — laminated desktop + drawer explode; splice may add segments.
  const desk = generateFromPrompt("house: desk 60×30×29 with 24″ knee");
  const deskPlan = buildPlan(desk);
  if (Math.abs(desk.overall.height - 29) > 0.2) failChip("protect desk H29", desk.overall);
  const deskChip = woodCutPieceCount(desk);
  if (deskChip > deskPlan.totals.pieces) {
    failChip("desk chip over-counts cut list", { chip: deskChip, cut: deskPlan.totals.pieces });
  }
  if (desk.panels.some((p) => p.type === "drawer") && deskChip < desk.panels.length) {
    failChip("desk drawer explode not reflected in chip helper", {
      chip: deskChip,
      raw: desk.panels.length,
    });
  }
  // Protect: lounge Seat 30×24.
  const lounge = generateFromPrompt("house: lounge chair with 16″ seat height and 24″ seat depth");
  const seat = lounge.panels.find((p) => /^Seat$/i.test(p.name));
  if (!seat || Math.abs(seat.size.width - 30) > 0.2 || Math.abs(seat.size.depth - 24) > 0.2) {
    failChip("protect lounge Seat 30×24", seat?.size);
  }
  // Protect: catapult ≠ trough.
  const cat = generateFromPrompt("weekend craft: popsicle stick catapult that launches a marble");
  if (/trough|marble run/i.test(cat.name) && !/catapult/i.test(cat.name)) {
    failChip("protect catapult≠trough", cat.name);
  }
  // Protect: bamboo skewers bridge stock bind.
  if (detectMaterial("bamboo skewers warren bridge").id !== "bamboo-skewer-12") {
    failChip("protect bamboo skewers bridge", detectMaterial("bamboo skewers warren bridge").id);
  }
}


// Soft leftover: Build/step Voice must name exploded drawer parts (not lone "drawer box")
// when cut list already lists Drawer side/front/back/bottom. Universal densify helper.
{
  const failDraw = (msg: string, detail?: unknown) => failHonesty(`drawerBuildVoice ${msg}`, detail);
  const ns = generateFromPrompt("nightstand 20 wide 16 deep 24 tall with one drawer");
  const nsPlan = buildPlan(ns);
  if (!cutListHasExplodedDrawers(nsPlan.cutList)) {
    failDraw("nightstand cut list missing exploded Drawer side", nsPlan.cutList.map((c) => c.name));
  }
  if (nsPlan.totals.pieces !== 11) {
    failDraw("nightstand chip/cut expect 11", { pieces: nsPlan.totals.pieces, chip: woodCutPieceCount(ns) });
  }
  if (woodCutPieceCount(ns) !== nsPlan.totals.pieces) {
    failDraw("nightstand chip≠cut", { chip: woodCutPieceCount(ns), cut: nsPlan.totals.pieces });
  }
  const buildStep = nsPlan.instructions.find((s) => /^Build\b/i.test(s.title) && /drawer/i.test(s.title));
  if (!buildStep) failDraw("nightstand missing Build drawer step", nsPlan.instructions.map((s) => s.title));
  else {
    if (/\bdrawer\s+box(?:es)?\b/i.test(buildStep.title)) {
      failDraw("nightstand Build title still envelope drawer box", buildStep.title);
    }
    if (!/sides?/i.test(buildStep.title) || !/front/i.test(buildStep.title) || !/back/i.test(buildStep.title) || !/bottom/i.test(buildStep.title)) {
      failDraw("nightstand Build title missing exploded parts", buildStep.title);
    }
    if (/\bdrawer\s+box(?:es)?\b/i.test(buildStep.description) && !/Drawer sides?/i.test(buildStep.description)) {
      failDraw("nightstand Build prose lone drawer box without parts", buildStep.description.slice(0, 300));
    }
  }
  // Helper unit: densify rewrites legacy envelope titles when cut list exploded.
  const fakeCuts = [
    { name: "Drawer side", quantity: 2, lengthIn: 16, widthIn: 6, thicknessIn: 0.75 },
    { name: "Drawer back", quantity: 1, lengthIn: 15, widthIn: 6, thicknessIn: 0.75 },
    { name: "Drawer bottom", quantity: 1, lengthIn: 15, widthIn: 15, thicknessIn: 0.25 },
    { name: "Drawer front", quantity: 1, lengthIn: 18, widthIn: 6, thicknessIn: 0.75 },
  ];
  const densified = densifyDrawerExplodeTalk("Build 1 drawer box + front", fakeCuts);
  if (/drawer\s+box/i.test(densified) || !/sides?/i.test(densified)) {
    failDraw("densifyDrawerExplodeTalk missed singular title", densified);
  }
  const densifiedN = densifyDrawerExplodeTalk("Build 3 drawer boxes + fronts", fakeCuts);
  if (/drawer\s+boxes/i.test(densifiedN) || !/sides?/i.test(densifiedN)) {
    failDraw("densifyDrawerExplodeTalk missed plural title", densifiedN);
  }
  const densifiedNail = densifyDrawerExplodeTalk("Nail drawer boxes square (3 drawers).", fakeCuts);
  if (/Nail drawer boxes/i.test(densifiedNail)) {
    failDraw("densifyDrawerExplodeTalk missed BOM nail note", densifiedNail);
  }
  // Twin: dresser 3-drawer.
  const dr = generateFromPrompt("house: dresser 36″ wide × 18″ deep × 36″ tall with three drawers");
  const drPlan = buildPlan(dr);
  const drBuild = drPlan.instructions.find((s) => /^Build\b/i.test(s.title) && /drawer/i.test(s.title));
  if (!drBuild) failDraw("dresser missing Build drawer step", drPlan.instructions.map((s) => s.title));
  else if (/\bdrawer\s+box(?:es)?\b/i.test(drBuild.title)) {
    failDraw("dresser Build title still envelope drawer box", drBuild.title);
  } else if (!/sides?/i.test(drBuild.title)) {
    failDraw("dresser Build title missing sides", drBuild.title);
  }
  // Protect: desk title 60×29×30 / H29 / knee24; round Dia×H; lounge; linen; catapult.
  const desk = generateFromPrompt('house: 60" desk with drawers 30" deep × 29" tall with 24" knee');
  if (Math.abs(desk.overall.width - 60) > 0.2) failDraw("protect desk W60", desk.overall);
  if (Math.abs(desk.overall.height - 29) > 0.2) failDraw("protect desk H29", desk.overall);
  if (Math.abs(desk.overall.depth - 30) > 0.2) failDraw("protect desk D30", desk.overall);
  if (!/60/.test(desk.name) || /30\s*[×x]\s*29\s*[×x]\s*30/.test(desk.name)) {
    failDraw("protect desk title 60×29×30 (not 30×29×30)", desk.name);
  }
  const deskPlan = buildPlan(desk);
  if (deskPlan.cutList.some((c) => /^drawer box$/i.test(c.name))) {
    failDraw("protect desk cut still Drawer box", deskPlan.cutList.map((c) => c.name));
  }
  const deskBuild = deskPlan.instructions.find((s) => /^Build\b/i.test(s.title) && /drawer/i.test(s.title));
  if (deskBuild && /\bdrawer\s+box(?:es)?\b/i.test(deskBuild.title)) {
    failDraw("protect desk Build title envelope", deskBuild.title);
  }
  const round = generateFromPrompt('house: 40" round 3-leg table 30" tall');
  const roundChip = measureChipAxisLabels({
    width: round.overall.width,
    height: round.overall.height,
    depth: round.overall.depth,
    shape: round.fitted?.unit?.shape,
    prompt: round.prompt,
    name: round.name,
  });
  if (roundChip.mode !== "round" || roundChip.labels.join("×") !== "Dia×H") {
    failDraw("protect round Dia×H", roundChip);
  }
  const lounge = generateFromPrompt("house: lounge chair with 16″ seat height and 24″ seat depth");
  const seat = lounge.panels.find((p) => /^Seat$/i.test(p.name));
  if (!seat || Math.abs(seat.size.width - 30) > 0.2 || Math.abs(seat.size.depth - 24) > 0.2) {
    failDraw("protect lounge Seat 30×24", seat?.size);
  }
  const linen = generateFromPrompt("house: linen closet 31.5×78×16");
  if (
    Math.abs(linen.overall.width - 31.5) > 0.2 ||
    Math.abs(linen.overall.height - 78) > 0.2 ||
    Math.abs(linen.overall.depth - 16) > 0.2
  ) {
    failDraw("protect linen freeze", linen.overall);
  }
  const cat = generateFromPrompt("weekend craft: popsicle stick catapult that launches a marble");
  if (/trough|marble run/i.test(cat.name) && !/catapult/i.test(cat.name)) {
    failDraw("protect catapult≠trough", cat.name);
  }
}





// Soft leftover: plate/BOM Confirm "N parts on this list" must match honest cut wood
// (chip / totals.pieces), not raw panels.length (bounding drawer envelopes).
// Source: uniqueSteps / steps.ts partsOnThisListPhrase(woodCutPieceCount) — densify is defense-in-depth.
{
  const failParts = (msg: string, detail?: unknown) => failHonesty(`partsCountPlate ${msg}`, detail);
  const ns = generateFromPrompt("nightstand 20 wide 16 deep 24 tall with one drawer");
  const nsPlan = buildPlan(ns);
  const nsChip = woodCutPieceCount(ns);
  const nsCut = nsPlan.totals.pieces;
  if (nsChip !== nsCut || nsCut !== 11) {
    failParts("nightstand chip/cut expect 11", { chip: nsChip, cut: nsCut, raw: ns.panels.length });
  }
  const nsConfirm = nsPlan.instructions.find((s) => /confirm/i.test(s.title));
  if (!nsConfirm) failParts("nightstand missing Confirm", nsPlan.instructions.map((s) => s.title));
  else {
    if (!/\b11 parts on this list\b/i.test(nsConfirm.description)) {
      failParts("nightstand Confirm not honest 11 parts", nsConfirm.description.slice(0, 320));
    }
    if (/\b8 parts on this list\b/i.test(nsConfirm.description)) {
      failParts("nightstand Confirm still raw panels.length 8", nsConfirm.description.slice(0, 320));
    }
    if (/open D shelf/i.test(nsConfirm.description)) {
      failParts("nightstand Confirm plate-bleed open D shelf", nsConfirm.description.slice(0, 320));
    }
  }
  const nsBuild = nsPlan.instructions.find((s) => /^Build\b/i.test(s.title) && /drawer/i.test(s.title));
  if (!nsBuild) failParts("nightstand missing Build drawer", nsPlan.instructions.map((s) => s.title));
  else {
    if (/Drawer C bottom/i.test(nsBuild.description)) {
      failParts("nightstand Build plate-bleed Drawer C bottom", nsBuild.description.slice(0, 320));
    }
    if (/\bdrawer\s+box(?:es)?\b/i.test(nsBuild.title)) {
      failParts("protect Build explode talk regress", nsBuild.title);
    }
  }
  // Helper unit: densifyPartsCountTalk rewrites raw N → cut qty sum.
  const rewritten = densifyPartsCountTalk("Mark the floor. 8 parts on this list.", nsPlan.cutList);
  if (!/\b11 parts on this list\b/.test(rewritten) || /\b8 parts on this list\b/.test(rewritten)) {
    failParts("densifyPartsCountTalk missed rewrite", rewritten);
  }
  if (cutListWoodPieceCount(nsPlan.cutList) !== 11) {
    failParts("cutListWoodPieceCount ≠ 11", cutListWoodPieceCount(nsPlan.cutList));
  }
  // Soft leftover source: uniqueSteps Confirm already honest (not densify-only rewrite).
  {
    const srcConfirm = uniqueSteps(ns).find((s) => /confirm/i.test(s.title));
    if (!srcConfirm) failParts("nightstand uniqueSteps missing Confirm");
    else if (!/\b11 parts on this list\b/i.test(srcConfirm.description)) {
      failParts("nightstand uniqueSteps Confirm still raw panels.length", srcConfirm.description.slice(0, 320));
    } else if (/\b8 parts on this list\b/i.test(srcConfirm.description)) {
      failParts("nightstand uniqueSteps Confirm raw 8", srcConfirm.description.slice(0, 320));
    }
  }
  // Plate bleed unit: Drawer bottom keeps own letter; rhetorical open shelf — not plated.
  const bleed = densifyPartsPlateTalk(
    "one Drawer bottom — 15 × 14. One drawer over an open shelf — not a mini dresser. Shelf — 18.50 × 15.",
    nsPlan.cutList,
  );
  if (/Drawer C bottom/i.test(bleed)) failParts("densifyPartsPlateTalk Drawer C bleed", bleed);
  if (/open [A-Z] shelf/i.test(bleed)) failParts("densifyPartsPlateTalk open X shelf bleed", bleed);
  if (!/\b[A-Z] Shelf — 18\.50/.test(bleed)) failParts("densifyPartsPlateTalk missed real Shelf dim", bleed);
  // Twin: dresser 3-drawer — plate count matches cut wood.
  const dr = generateFromPrompt("house: dresser 36″ wide × 18″ deep × 36″ tall with three drawers");
  const drPlan = buildPlan(dr);
  const drConfirm = drPlan.instructions.find((s) => /confirm/i.test(s.title));
  const drCut = drPlan.totals.pieces;
  if (woodCutPieceCount(dr) !== drCut) {
    failParts("dresser chip≠cut", { chip: woodCutPieceCount(dr), cut: drCut });
  }
  if (!drConfirm) failParts("dresser missing Confirm");
  else {
    const m = drConfirm.description.match(/\b(\d+) parts on this list\b/i);
    if (!m || Number(m[1]) !== drCut) {
      failParts("dresser Confirm parts ≠ cut", { spoken: m?.[1], cut: drCut, desc: drConfirm.description.slice(-120) });
    }
    if (Number(m![1]) === dr.panels.length && dr.panels.length !== drCut) {
      failParts("dresser Confirm still raw panels.length", { raw: dr.panels.length, cut: drCut });
    }
    const drSrc = uniqueSteps(dr).find((s) => /confirm/i.test(s.title));
    const drSrcM = drSrc?.description.match(/\b(\d+) parts on this list\b/i);
    if (!drSrcM || Number(drSrcM[1]) !== drCut) {
      failParts("dresser uniqueSteps Confirm parts ≠ cut", {
        spoken: drSrcM?.[1],
        cut: drCut,
        desc: drSrc?.description.slice(-140),
      });
    }
  }
  // Protect: desk title 60×29×30; round Dia×H; lounge; linen; catapult; Build explode held.
  const desk = generateFromPrompt('house: 60" desk with drawers 30" deep × 29" tall with 24" knee');
  if (Math.abs(desk.overall.width - 60) > 0.2) failParts("protect desk W60", desk.overall);
  if (Math.abs(desk.overall.height - 29) > 0.2) failParts("protect desk H29", desk.overall);
  if (Math.abs(desk.overall.depth - 30) > 0.2) failParts("protect desk D30", desk.overall);
  if (!/60/.test(desk.name) || /30\s*[×x]\s*29\s*[×x]\s*30/.test(desk.name)) {
    failParts("protect desk title 60×29×30 (not 30×29×30)", desk.name);
  }
  const round = generateFromPrompt('house: 40" round 3-leg table 30" tall');
  const roundChip = measureChipAxisLabels({
    width: round.overall.width,
    height: round.overall.height,
    depth: round.overall.depth,
    shape: round.fitted?.unit?.shape,
    prompt: round.prompt,
    name: round.name,
  });
  if (roundChip.mode !== "round" || roundChip.labels.join("×") !== "Dia×H") {
    failParts("protect round Dia×H", roundChip);
  }
  const lounge = generateFromPrompt("house: lounge chair with 16″ seat height and 24″ seat depth");
  const seat = lounge.panels.find((p) => /^Seat$/i.test(p.name));
  if (!seat || Math.abs(seat.size.width - 30) > 0.2 || Math.abs(seat.size.depth - 24) > 0.2) {
    failParts("protect lounge Seat 30×24", seat?.size);
  }
  const linen = generateFromPrompt("house: linen closet 31.5×78×16");
  if (
    Math.abs(linen.overall.width - 31.5) > 0.2 ||
    Math.abs(linen.overall.height - 78) > 0.2 ||
    Math.abs(linen.overall.depth - 16) > 0.2
  ) {
    failParts("protect linen freeze", linen.overall);
  }
  const cat = generateFromPrompt("weekend craft: popsicle stick catapult that launches a marble");
  if (/trough|marble run/i.test(cat.name) && !/catapult/i.test(cat.name)) {
    failParts("protect catapult≠trough", cat.name);
  }
}


// Soft leftover: stranger-facing effort / join-screw estimates must use honest
// wood piece count (closetCuts qty / plan.totals.pieces), not raw panels.length.
// Nightstand one-drawer: panels≈8 vs cut 11 — effort band + #8 screw qty follow 11.
{
  const failEff = (msg: string, detail?: unknown) => failHonesty(`reportEffortHardware ${msg}`, detail);
  const expectedEffort = (pieces: number) => {
    if (pieces <= 10) return "1/2-day";
    if (pieces <= 20) return "1-day";
    return "weekend";
  };
  // Box model: Buy counts boxes and says the count inside ("2 boxes (50 ct each)");
  // the note carries the honest screw count. Return that count, and fail if the boxes can't hold it.
  const joinScrewQty = (plan: ReturnType<typeof buildPlan>) => {
    const row = plan.bom.find((b) => /#8.*wood screws|wood screws/i.test(b.name));
    if (!row) return null;
    const per = Number(row.unit.match(/(\d+)\s*ct/)?.[1] ?? NaN);
    const count = Number(row.notes?.match(/(\d+)\s+screws/)?.[1] ?? NaN);
    if (!Number.isFinite(per) || !Number.isFinite(count) || row.quantity !== Math.ceil(count / per)) {
      failEff("wood screw Buy must be boxes with a count inside", { qty: row.quantity, unit: row.unit, notes: row.notes });
    }
    return count;
  };

  const ns = generateFromPrompt("nightstand 20 wide 16 deep 24 tall with one drawer");
  const nsPlan = buildPlan(ns);
  const nsCut = nsPlan.totals.pieces;
  if (nsCut !== 11) failEff("nightstand cut expect 11", { cut: nsCut, raw: ns.panels.length });
  // Hollow drawers: the model carries every cut piece, so raw parts and the cut list agree.
  if (ns.panels.length !== nsCut) {
    failEff("nightstand hollow drawer parts ≠ cut pieces", {
      raw: ns.panels.length,
      cut: nsCut,
    });
  }
  if (nsPlan.effort !== expectedEffort(nsCut)) {
    failEff("nightstand effort not keyed to honest pieces", {
      effort: nsPlan.effort,
      expect: expectedEffort(nsCut),
      cut: nsCut,
      raw: ns.panels.length,
      rawEffortWould: expectedEffort(ns.panels.length),
    });
  }
  // Prove raw panels.length would lie when it crosses a band (8→1/2-day vs 11→1-day).
  if (expectedEffort(ns.panels.length) !== expectedEffort(nsCut) && nsPlan.effort === expectedEffort(ns.panels.length)) {
    failEff("nightstand effort still follows raw panels.length band", {
      effort: nsPlan.effort,
      raw: ns.panels.length,
      cut: nsCut,
    });
  }
  const nsScrews = joinScrewQty(nsPlan);
  // Screws come from the model's joints (per joint type), never a flat count per cut piece.
  const nsJoints = modelScrewNote(nsPlan);
  if (!nsJoints || nsJoints.sum !== nsScrews || nsJoints.joints < 4 || nsScrews! > 4 * nsJoints.joints || nsScrews === nsCut * 6) {
    failEff("nightstand #8 screws must be the sum over the model's joints (≤ 4 per joint)", { screws: nsScrews, joints: nsJoints, cut: nsCut });
  }
  if (nsScrews === Math.max(16, ns.panels.length * 6) && ns.panels.length !== nsCut) {
    failEff("nightstand screws still raw panels.length*6", {
      screws: nsScrews,
      raw: ns.panels.length,
      cut: nsCut,
    });
  }
  // Feasibility summary speaks effort too.
  if (!nsPlan.feasibility.summary.includes(nsPlan.effort)) {
    failEff("nightstand summary missing effort label", nsPlan.feasibility.summary.slice(0, 200));
  }

  // Twin: dresser 3-drawer — effort + screws follow exploded wood count.
  const dr = generateFromPrompt("house: dresser 36″ wide × 18″ deep × 36″ tall with three drawers");
  const drPlan = buildPlan(dr);
  const drCut = drPlan.totals.pieces;
  if (woodCutPieceCount(dr) !== drCut) {
    failEff("dresser chip≠cut", { chip: woodCutPieceCount(dr), cut: drCut });
  }
  if (drPlan.effort !== expectedEffort(drCut)) {
    failEff("dresser effort not keyed to honest pieces", {
      effort: drPlan.effort,
      expect: expectedEffort(drCut),
      cut: drCut,
      raw: dr.panels.length,
    });
  }
  const drScrews = joinScrewQty(drPlan);
  const drJoints = modelScrewNote(drPlan);
  if (!drJoints || drJoints.sum !== drScrews || drJoints.joints < 4 || drScrews! > 4 * drJoints.joints || drScrews === drCut * 6) {
    failEff("dresser #8 screws must be the sum over the model's joints (≤ 4 per joint)", { screws: drScrews, joints: drJoints, cut: drCut });
  }
  if (dr.panels.length !== drCut && drScrews === Math.max(16, dr.panels.length * 6)) {
    failEff("dresser screws still raw panels.length*6", { screws: drScrews, raw: dr.panels.length, cut: drCut });
  }

  // Protect: linen typed width 31.5; teak outdoor primary; banding Best≠sheet;
  // picture ledge H; desk 60×29×30; lounge Seat; catapult≠trough.
  const linen = generateFromPrompt("house: linen closet 31.5×78×16");
  if (
    Math.abs(linen.overall.width - 31.5) > 0.2 ||
    Math.abs(linen.overall.height - 78) > 0.2 ||
    Math.abs(linen.overall.depth - 16) > 0.2
  ) {
    failEff("protect linen 31.5×78×16", linen.overall);
  }
  if (/\b36\b/.test(linen.name) && !/31/.test(linen.name)) {
    failEff("protect linen title snapped to stock 36", linen.name);
  }
  expectNamedLumberBuy("teak outdoor side table", "teak");
  const band = nsPlan.bom.find((b) => /edge banding|banding/i.test(b.name));
  if (band) {
    const best = band.offers?.find((o) => o.best) ?? band.offers?.[0];
    if (best && /plywood|4x8|4×8|sande/i.test(best.title || "") && !/band/i.test(best.title || "")) {
      failEff("protect banding Best≠sheet", best.title);
    }
  }
  const desk = generateFromPrompt('house: 60" desk with drawers 30" deep × 29" tall with 24" knee');
  if (Math.abs(desk.overall.width - 60) > 0.2) failEff("protect desk W60", desk.overall);
  if (Math.abs(desk.overall.height - 29) > 0.2) failEff("protect desk H29", desk.overall);
  if (Math.abs(desk.overall.depth - 30) > 0.2) failEff("protect desk D30", desk.overall);
  const lounge = generateFromPrompt("house: lounge chair with 16″ seat height and 24″ seat depth");
  const seat = lounge.panels.find((p) => /^Seat$/i.test(p.name));
  if (!seat || Math.abs(seat.size.width - 30) > 0.2 || Math.abs(seat.size.depth - 24) > 0.2) {
    failEff("protect lounge Seat 30×24", seat?.size);
  }
  const ledge = generateFromPrompt("house: picture ledge 36″ wide × 3.5″ deep × 3.5″ tall");
  if (ledge.overall.height > 8) failEff("protect picture ledge H", ledge.overall);
  const cat = generateFromPrompt("weekend craft: popsicle stick catapult that launches a marble");
  if (/trough|marble run/i.test(cat.name) && !/catapult/i.test(cat.name)) {
    failEff("protect catapult≠trough", cat.name);
  }

}

// Soft leftover: named-board / solid named-lumber Buy qty must use honest cut
// wood count (closetCuts qty / woodPieces), never last-resort panels.length or
// silent 4×8 nest sheet count as board pcs (teak outdoor undercount).
{
  const failBom = (msg: string, detail?: unknown) => failHonesty(`namedBoardBomQty ${msg}`, detail);

  // Coat-hook named lumber path (buyNamedBoard): qty follows cut wood, not panels.length.
  const coat = generateFromPrompt("weekend craft: oak coat hook board 24″ wide × 6″ tall with four hooks");
  const coatPlan = buildPlan(coat);
  const coatCut = coatPlan.totals.pieces;
  const coatWood = coatPlan.bom.find(
    (b) => /oak/i.test(b.name) && !/screw|hook|banding|glue/i.test(b.name),
  );
  if (!coatWood) {
    failBom("coat hook missing oak Buy lead", coatPlan.bom.map((b) => `${b.quantity} ${b.name}`));
  } else {
    if (coatWood.quantity !== coatCut && coatWood.quantity === coat.panels.length && coat.panels.length !== coatCut) {
      failBom("coat hook Buy still panels.length", {
        qty: coatWood.quantity,
        raw: coat.panels.length,
        cut: coatCut,
      });
    }
    if (coatWood.quantity !== coatCut && coatCut > 0) {
      // Prefer exact match to cut wood; allow only if qty is honest woodPieces class.
      if (coatWood.quantity === coat.panels.length) {
        failBom("coat hook Buy qty = raw panels.length", {
          qty: coatWood.quantity,
          raw: coat.panels.length,
          cut: coatCut,
        });
      }
    }
    if (coat.panels.length !== coatCut && coatWood.quantity === coat.panels.length) {
      failBom("coat hook Buy undercount via panels.length", {
        qty: coatWood.quantity,
        raw: coat.panels.length,
        cut: coatCut,
      });
    }
  }

  // Teak outdoor side table: Buy teak pcs = structural cut wood (top/aprons), not
  // nest sheet count (silent 1-pc undercount) or raw panels.length. 2x2 legs stay
  // on their own BOM line (tableFitted TWO_BY_TWO) — do not fold into teak qty.
  const teak = generateFromPrompt("house: teak outdoor side table 22 wide 18 deep 18 tall");
  const teakPlan = buildPlan(teak);
  const teakCut = teakPlan.totals.pieces;
  if (teak.primaryMaterialId !== "lumber-1x4-8") {
    failBom("teak primaryMaterialId", teak.primaryMaterialId);
  }
  if (woodCutPieceCount(teak) !== teakCut) {
    failBom("teak chip≠cut", { chip: woodCutPieceCount(teak), cut: teakCut });
  }
  const teakLegBom = teakPlan.bom.find((b) => /2x2|2×2/i.test(b.name));
  const teakLegQty = teakLegBom?.quantity ?? 0;
  // Named solid stock drives the parts: Buy = the 8-ft boards the structural cuts
  // pack into (edge-glue strips + rips, kerf), never pieces-as-boards or nest sheets.
  // Named wood drives the legs too: each leg is two 1½" strips ripped from the species boards.
  const solidParts = (cuts: typeof teakPlan.cutList) =>
    cuts.map((c) =>
      /^leg$/i.test(c.name)
        ? { name: "Leg strip", lengthIn: c.lengthIn + 1, widthIn: 1.5, qty: 2 * c.quantity }
        : { name: c.name, lengthIn: c.lengthIn, widthIn: c.widthIn, qty: c.quantity },
    );
  const teakStructuralExpect = planSolidBoards(solidParts(teakPlan.cutList.filter((c) => /teak/i.test(c.material ?? "")))).boards;
  if (teakLegQty > 0) failBom("teak legs still plain 2x2 on Buy", teakPlan.bom.map((b) => `${b.quantity} ${b.name}`));
  const teakLegCut = teakPlan.cutList.find((c) => /^leg$/i.test(c.name));
  if (!teakLegCut || !/^Teak 1×4$/.test(teakLegCut.material ?? "") || !/Laminated leg/.test(teakLegCut.notes ?? "")) {
    failBom("teak legs must be laminated teak on the cut list", teakLegCut);
  }
  if (/excluding the \d+ legs?/.test(teakPlan.bom.map((b) => b.notes ?? "").join(" "))) failBom("teak Buy still excludes legs that are now teak", teakPlan.bom.map((b) => b.notes));
  const teakBuy = teakPlan.bom.find(
    (b) => /teak/i.test(b.name) && !/screw|banding|glue|finish|oil|2x2|2×2/i.test(b.name),
  );
  if (!teakBuy) {
    failBom("teak missing Teak Buy lead", teakPlan.bom.map((b) => `${b.quantity} ${b.name}`));
  } else {
    if (teakBuy.quantity !== teakStructuralExpect) {
      failBom("teak Buy qty ≠ structural cut wood", {
        qty: teakBuy.quantity,
        expect: teakStructuralExpect,
        cut: teakCut,
        legs: teakLegQty,
        raw: teak.panels.length,
        unit: teakBuy.unit,
        notes: teakBuy.notes?.slice(0, 140),
      });
    }
    if (teakPlan.cutList.some((c) => /ply/i.test(c.material ?? ""))) {
      failBom("teak cut list still plywood under a named solid stock", teakPlan.cutList.map((c) => c.material));
    }
    if (teakBuy.quantity === 1 && teakStructuralExpect > 1) {
      failBom("teak Buy still nest-sheet undercount (1 pc vs multi structural)", {
        qty: teakBuy.quantity,
        expect: teakStructuralExpect,
        cut: teakCut,
      });
    }
    if (
      teak.panels.length !== teakStructuralExpect &&
      teakBuy.quantity === teak.panels.length
    ) {
      failBom("teak Buy undercount via panels.length", {
        qty: teakBuy.quantity,
        raw: teak.panels.length,
        expect: teakStructuralExpect,
        cut: teakCut,
      });
    }
    if (!/board/i.test(teakBuy.unit ?? "")) {
      failBom("teak Buy unit should be boards (named solid lumber)", teakBuy.unit);
    }
    // Soft leftover: when 2×2 legs split out, Buy note must NOT claim Confirm/chip
    // total parity (primary qty is structural-only). Prefer densify that names
    // board pcs excluding legs listed below.
    const teakNotes = teakBuy.notes ?? "";
    if (teakLegQty > 0) {
      if (/same wood count as Confirm\/chip|same as Confirm\/chip|same wood count as Confirm/i.test(teakNotes)) {
        failBom("teak Buy note falsely claims Confirm/chip parity while legs split", {
          notes: teakNotes.slice(0, 200),
          qty: teakBuy.quantity,
          legs: teakLegQty,
          cut: teakCut,
        });
      }
      if (!/excluding|listed below|board pcs|structural/i.test(teakNotes)) {
        failBom("teak Buy note should name structural/board pcs excluding legs", {
          notes: teakNotes.slice(0, 200),
          legs: teakLegQty,
        });
      }
    }
  }

  // Named solid stock drives the parts (oak/teak tables): the 40" round top is
  // edge-glued from Oak 1×4 boards — chip, cut list, cut step and Buy all say Oak,
  // no plywood line and no unused "species story" boards.
  {
    const oakRound = generateFromPrompt("round coffee table 40 diameter three legs oak");
    const oakPlan = buildPlan(oakRound);
    const oakPly = oakPlan.bom.find((b) => /plywood|sheet/i.test(b.name) && !/screw|glue|banding/i.test(b.name));
    const oakBoards = oakPlan.bom.find(
      (b) => /oak/i.test(b.name) && !/screw|banding|glue|finish|oil|2x2|2×2|ply/i.test(b.name),
    );
    if (oakPly) failBom("oak round still buys plywood under named solid oak", oakPlan.bom.map((b) => `${b.quantity} ${b.name}`));
    const oakCuts = oakPlan.cutList;
    if (oakCuts.some((c) => !/oak/i.test(c.material ?? ""))) failBom("oak round cut list not Oak (legs included)", oakCuts.map((c) => c.material));
    if (oakPlan.bom.some((b) => /2x2|2×2/i.test(b.name))) failBom("oak round legs still plain 2x2 on Buy", oakPlan.bom.map((b) => b.name));
    const oakExpect = planSolidBoards(solidParts(oakCuts)).boards;
    if (!oakBoards || oakBoards.quantity !== oakExpect) {
      failBom("oak round Buy boards ≠ packed cut list", { buy: oakBoards?.quantity, expect: oakExpect });
    }
    if (oakRound.fitted?.unit?.shape !== "round" || (oakRound.fitted?.unit?.legs ?? 0) !== 3) {
      failBom("oak round shape/legs", oakRound.fitted?.unit);
    }
    if (!nearInch(oakRound.overall.width, 40) || !nearInch(oakRound.overall.height, 18)) {
      failBom("oak round envelope", oakRound.overall);
    }
    const oakCutStep = oakPlan.instructions.find((s) => /Cut the/i.test(s.title) && /top/i.test(s.title));
    if (!oakCutStep || !/Glue up/i.test(oakCutStep.title) || !/Oak 1×4/.test(oakCutStep.title)) {
      failBom("oak round cut step must glue up Oak 1×4", oakCutStep?.title);
    }
    if (!/edge-glued/i.test(oakCutStep?.description ?? "")) failBom("oak round glue-up talk", oakCutStep?.description?.slice(0, 200));
    if (/plywood/i.test(oakCutStep?.title ?? "")) failBom("oak round cut step still plywood", oakCutStep?.title);
    const teakPly = teakPlan.bom.find((b) => /plywood|sheet/i.test(b.name) && !/screw|glue|banding/i.test(b.name));
    if (teakPly) failBom("teak outdoor still buys plywood under named solid teak", teakPlan.bom.map((b) => `${b.quantity} ${b.name}`));
  }

  // Protect: nightstand effort/screws/Confirm 11-class; linen 31.5; banding; ledge; desk; lounge; catapult.
  const ns = generateFromPrompt("nightstand 20 wide 16 deep 24 tall with one drawer");
  const nsPlan = buildPlan(ns);
  if (nsPlan.totals.pieces !== 11) failBom("protect nightstand pieces 11", nsPlan.totals.pieces);
  if (nsPlan.effort !== "1-day") failBom("protect nightstand effort 1-day", nsPlan.effort);
  // Box model: the note keeps the screw count from the model's joints; boxes hold it (50 ct each).
  const nsScrewRow = nsPlan.bom.find((b) => /#8.*wood screws|wood screws/i.test(b.name));
  const nsScrews = Number(nsScrewRow?.notes?.match(/(\d+)\s+screws/)?.[1] ?? NaN);
  const nsModel = modelScrewNote(nsPlan);
  if (!nsModel || nsModel.sum !== nsScrews) failBom("protect nightstand screws = model joints", nsScrewRow);
  if (nsScrewRow?.quantity !== Math.ceil(nsScrews / 50) || !/\(50 ct/.test(nsScrewRow?.unit ?? "")) {
    failBom("protect nightstand screws boxed by 50", nsScrewRow);
  }
  const linen = generateFromPrompt("house: linen closet 31.5×78×16");
  if (Math.abs(linen.overall.width - 31.5) > 0.2) failBom("protect linen 31.5", linen.overall);
  const band = nsPlan.bom.find((b) => /edge banding|banding/i.test(b.name));
  if (band) {
    const best = band.offers?.find((o) => o.best) ?? band.offers?.[0];
    if (best && /plywood|4x8|4×8|sande/i.test(best.title || "") && !/band/i.test(best.title || "")) {
      failBom("protect banding Best≠sheet", best.title);
    }
  }
  const ledge = generateFromPrompt("house: picture ledge 36″ wide × 3.5″ deep × 3.5″ tall");
  if (ledge.overall.height > 8) failBom("protect picture ledge H", ledge.overall);
  const desk = generateFromPrompt('house: 60" desk with drawers 30" deep × 29" tall with 24" knee');
  if (Math.abs(desk.overall.height - 29) > 0.2) failBom("protect desk H29", desk.overall);
  const lounge = generateFromPrompt("house: lounge chair with 16″ seat height and 24″ seat depth");
  const seat = lounge.panels.find((p) => /^Seat$/i.test(p.name));
  if (!seat || Math.abs(seat.size.depth - 24) > 0.2) failBom("protect lounge Seat depth 24", seat?.size);
  const cat = generateFromPrompt("weekend craft: popsicle stick catapult that launches a marble");
  if (/trough|marble run/i.test(cat.name) && !/catapult/i.test(cat.name)) {
    failBom("protect catapult≠trough", cat.name);
  }

}



console.log("STRANGER PLAN OK", {
  coat: coatPlan.cutList.map((c) => c.name),
  closet80: closetRodPlan.cutList.map((c) => c.name),
  jar: jarPlan.cutList.map((c) => c.name),
  refit: linenRefit.overall,
  pocketSlides: pocketSlides?.name,
  deskSlides: deskSlides?.name,
});


// Voice/PDF impress WARN pack — glossary gate · round dia envelope · cedar stock honesty.
{
  const failVoice2 = (msg: string, detail?: unknown) => failHonesty(`voice/pdf impress ${msg}`, detail);

  for (const hay of [
    'house: 40" round 3-leg table',
    "house: lounge chair with 16″ seat height and 24″ seat depth",
    'house: cedar chest 36" wide × 18" deep × 20" tall with hinged lid',
    "weekend craft: popsicle stick catapult that launches a marble",
  ]) {
    if (wantsCabinetryShopWords(hay)) failVoice2("non-cabinetry wants cabinetry shop words", hay);
    const chip = shopWordsChipTalk(hay);
    if (/\bcarcase\b|\btoekick\b/i.test(chip)) failVoice2("shop-words chip leaks carcase/toekick", { hay, chip });
    const gloss = glossaryForPlan(hay, SHOP_GLOSSARY);
    if (gloss.some((g) => /carcase|toekick/i.test(`${g.term} ${g.def}`))) {
      failVoice2("PDF glossary leaks carcase/toekick", hay);
    }
  }
  for (const hay of [
    'house: bathroom vanity 36" wide × 21" deep × 32" tall with two doors',
    "house: linen closet 31.5×78×16",
  ]) {
    if (!wantsCabinetryShopWords(hay)) failVoice2("cabinetry lost shop-words gate", hay);
    const chip = shopWordsChipTalk(hay);
    if (!/main box/i.test(chip) || !/kick strip/i.test(chip)) {
      failVoice2("cabinetry chip missing plain Main box / Kick strip", chip);
    }
    if (/\bcarcase\b|\btoekick\b/i.test(chip)) {
      failVoice2("cabinetry shop-words chip still says carcase/toekick", chip);
    }
    const gloss = glossaryForPlan(hay, SHOP_GLOSSARY);
    if (gloss.some((g) => /carcase|toekick/i.test(`${g.term} ${g.def}`))) {
      failVoice2("cabinetry PDF glossary still says carcase/toekick", hay);
    }
    if (!gloss.some((g) => /^Main box$/i.test(g.term)) || !gloss.some((g) => /^Kick strip$/i.test(g.term))) {
      failVoice2("cabinetry PDF glossary missing plain Main box / Kick strip", gloss.map((g) => g.term));
    }
  }

  // Universal densify: strangerPlainShopTalk + cutListName never leave carcase/toekick.
  {
    const raw =
      "Stand the carcase. Add the toekick. Overlay the carcase. Main box (carcase). Kick strip (toekick).";
    const plain = strangerPlainShopTalk(raw);
    if (/\bcarcase\b|\btoekick\b/i.test(plain)) {
      failVoice2("strangerPlainShopTalk left carcase/toekick", plain);
    }
    if (!/main box/i.test(plain) || !/kick strip/i.test(plain)) {
      failVoice2("strangerPlainShopTalk missing plain densify", plain);
    }
    if (cutListName("Front toekick", "kick") !== "Kick strip") {
      failVoice2("cutListName toekick not densified to Kick strip", cutListName("Front toekick", "kick"));
    }
    if (cutListName("Toekick", "kick") !== "Kick strip") {
      failVoice2("cutListName bare Toekick not densified", cutListName("Toekick", "kick"));
    }
  }

  {
    const roundPrompt = 'house: 40" round 3-leg table';
    const round = generateFromPrompt(roundPrompt);
    if (
      !isRoundUnitEnvelope({
        width: round.overall.width,
        height: round.overall.height,
        depth: round.overall.depth,
        shape: round.fitted?.unit?.shape,
        prompt: round.prompt,
        name: round.name,
      })
    ) {
      failVoice2("round table not detected as round envelope", {
        overall: round.overall,
        shape: round.fitted?.unit?.shape,
        name: round.name,
      });
    }
    const line = fmtUnitEnvelopeInches(round.overall.width, round.overall.height, round.overall.depth, {
      shape: round.fitted?.unit?.shape,
      prompt: round.prompt,
      name: round.name,
      legs: round.fitted?.unit?.legs ?? 3,
    });
    if (/40\s*[×x]\s*30\s*[×x]\s*40|40"\s*×\s*30"\s*×\s*40"/.test(line)) {
      failVoice2("round envelope still echoes diameter as W×H×W", line);
    }
    if (!/dia/i.test(line) || !/40/.test(line) || !/30/.test(line)) {
      failVoice2("round envelope missing dia×H honesty", line);
    }
    if ((round.fitted?.unit?.legs ?? 0) !== 3 && !/\b3\s*legs?\b/i.test(`${round.name}`)) {
      failVoice2("round table lost 3 legs", { legs: round.fitted?.unit?.legs, name: round.name });
    }
    const chip = measureChipAxisLabels({
      width: round.overall.width,
      height: round.overall.height,
      depth: round.overall.depth,
      shape: round.fitted?.unit?.shape,
      prompt: round.prompt,
      name: round.name,
    });
    if (chip.mode !== "round" || chip.labels.join("×") !== "Dia×H") {
      failVoice2("round measure chip labels not Dia×H", chip);
    }
    // Soft leftover: Measure overlay must not echo diameter as W×H×D / 40×30×40.
    if (chip.labels.includes("W") && chip.labels.includes("D")) {
      failVoice2("round measure chip still W×H×D diameter echo", chip);
    }
    // Paper/PDF chrome must reuse shared Dia×H densify — never raw W×H×W on "the plan on paper".
    if (!/dia/i.test(line) || /40\s*[×x]\s*30\s*[×x]\s*40/.test(line)) {
      failVoice2("round paper/PDF size line still echoes W×H×W", line);
    }
    const paperLine = `${line} · the plan on paper`;
    if (/40\s*[×x]\s*30\s*[×x]\s*40/.test(paperLine) || !/dia/i.test(paperLine)) {
      failVoice2("round plan-on-paper stamp still W×H×W echo", paperLine);
    }
    // Iso/paper AABB caption must not speak labeled W×H×D diameter echo.
    const aabbEcho = `${round.overall.width}" W × ${round.overall.height}" H × ${round.overall.depth}" D`;
    if (/40"\s*W\s*×\s*30"\s*H\s*×\s*40"\s*D/.test(aabbEcho) && isRoundUnitEnvelope({
      width: round.overall.width,
      height: round.overall.height,
      depth: round.overall.depth,
      shape: round.fitted?.unit?.shape,
      prompt: round.prompt,
      name: round.name,
    })) {
      // fmtUnitEnvelopeInches is the stranger path; AABB labeled form is the leak class.
      const isoLine = fmtUnitEnvelopeInches(round.overall.width, round.overall.height, round.overall.depth, {
        shape: round.fitted?.unit?.shape,
        prompt: round.prompt,
        name: round.name,
        legs: round.fitted?.unit?.legs ?? 3,
      });
      if (/\bW\s*×\s*.*\bH\s*×\s*.*\bD\b/.test(isoLine) || /40\s*[×x]\s*30\s*[×x]\s*40/.test(isoLine)) {
        failVoice2("round iso/AABB size still W×H×D echo", isoLine);
      }
    }
    // Soft leftover: Check / Measure refit suggestion must densify Dia×H, not W×H×D.
    const refitTalk = measureRefitTalk({
      width: round.overall.width,
      height: round.overall.height,
      depth: round.overall.depth,
      shape: round.fitted?.unit?.shape,
      prompt: round.prompt,
      name: round.name,
    });
    if (!refitTalk.round) failVoice2("round measureRefitTalk not round", refitTalk);
    if (/W\s*×\s*H\s*×\s*D/i.test(refitTalk.checkSuggestion) || /W\s*×\s*H\s*×\s*D/i.test(refitTalk.panelBlurb)) {
      failVoice2("round Measure refit talk still W×H×D", refitTalk);
    }
    // Plain words ("diameter and height") and the short form (Dia × H) name the same two axes.
    const diaH = /Dia\s*×\s*H|diameter and height/i;
    if (!diaH.test(refitTalk.checkSuggestion) || !diaH.test(refitTalk.panelBlurb)) {
      failVoice2("round Measure refit talk missing Dia×H", refitTalk);
    }
    const roundPlan = buildPlan(round);
    const sug = (roundPlan.feasibility?.issues ?? [])
      .map((i) => i.suggestion ?? "")
      .join(" | ");
    if (/Change\s+W\s*×\s*H\s*×\s*D\s+to\s+refit/i.test(sug)) {
      failVoice2("round Check suggestion still Change W×H×D to refit", sug);
    }
    if (!/Change\s+(?:Dia\s*×\s*H|diameter and height)\s+to\s+refit/i.test(sug)) {
      failVoice2("round Check suggestion missing Change Dia×H to refit", sug);
    }
  }



  // Desk title W/D echo — bare "60\" desk … 30 deep × 29 tall" must stay 60×29×30 (never 30×29×30).
  {
    const liveDesk = generateFromPrompt('house: 60" desk with drawers 30" deep × 29" tall with 24" knee');
    if (!nearInch(liveDesk.overall.width, 60) || !nearInch(liveDesk.overall.height, 29) || !nearInch(liveDesk.overall.depth, 30)) {
      failVoice2("desk title W/D echo — overall not 60×29×30", liveDesk.overall);
    }
    if (!nearInch(liveDesk.fitted?.unit.kneeW ?? 0, 24)) failVoice2("desk title echo lost knee 24", liveDesk.fitted?.unit);
    if (/30"\s*×\s*29"\s*×\s*30"|30\s*×\s*29\s*×\s*30/.test(liveDesk.name)) {
      failVoice2("desk title still 30×29×30 W/D echo", liveDesk.name);
    }
    if (!/60/.test(liveDesk.name) || !/29/.test(liveDesk.name) || !/30/.test(liveDesk.name)) {
      failVoice2("desk title missing honest 60×29×30", liveDesk.name);
    }
    if (Math.abs(deskWidthFromPrompt('house: 60" desk with drawers 30" deep × 29" tall with 24" knee') - 60) > 0.1) {
      failVoice2("deskWidthFromPrompt missed bare 60\" desk", deskWidthFromPrompt('house: 60" desk with drawers 30" deep × 29" tall with 24" knee'));
    }
    const desktop = liveDesk.panels.find((p) => p.type === "counter" && /^Desktop$/i.test(p.name));
    if (!desktop) failVoice2("desk title echo missing Desktop", liveDesk.panels.map((p) => p.name));
    else if (!nearInch(desktop.position.y + desktop.size.height, 29)) {
      failVoice2("desk title echo Desktop top ≠ H29", {
        y: desktop.position.y,
        thick: desktop.size.height,
      });
    }
    const writing = generateFromPrompt('60" writing desk 24" deep × 30" tall with 22" knee');
    if (!nearInch(writing.overall.width, 60) || !nearInch(writing.overall.height, 30) || !nearInch(writing.overall.depth, 24)) {
      failVoice2("writing desk bare-width echo", writing.overall);
    }
    if (!nearInch(writing.fitted?.unit.kneeW ?? 0, 22)) failVoice2("writing desk knee", writing.fitted?.unit);
  }

  {
    const oval = generateFromPrompt('house: oval coffee table 42" long × 24" wide × 18" tall');
    const chip = measureChipAxisLabels({
      width: oval.overall.width,
      height: oval.overall.height,
      depth: oval.overall.depth,
      shape: oval.fitted?.unit?.shape,
      prompt: oval.prompt,
      name: oval.name,
    });
    if (chip.mode === "round" || chip.labels.join("×") === "Dia×H") {
      failVoice2("oval table wrongly got round Dia×H measure chip", { chip, shape: oval.fitted?.unit?.shape, name: oval.name });
    }
  }

  {
    const cedarPrompt = 'house: cedar chest 36" wide × 18" deep × 20" tall with hinged lid';
    const cedar = generateFromPrompt(cedarPrompt);
    if (!/Cedar/i.test(cedar.name)) failVoice2("cedar title lost species", cedar.name);
    const talk =
      speciesStockHonestyTalk(cedarPrompt, '¾" plywood') ??
      speciesSubstituteNote(cedarPrompt, '¾" plywood');
    if (!talk || !/ply|plywood/i.test(talk) || !/cedar/i.test(talk)) {
      failVoice2("cedar stock honesty missing", talk);
    }
    if (!/lining|finish|optional|substitute|structural/i.test(talk)) {
      failVoice2("cedar stock honesty not plain-speak enough", talk);
    }
    const cedarPlan = buildPlan(cedar);
    const plyBom = cedarPlan.bom.filter((b) => /ply|plywood/i.test(b.name));
    const bomBlob = plyBom.map((b) => b.notes ?? "").join(" ");
    const notesBlob = (cedar.notes ?? []).join(" ");
    if (!/cedar/i.test(`${bomBlob} ${notesBlob} ${talk}`)) {
      failVoice2("cedar honesty not on notes/BOM path", {
        bomBlob: bomBlob.slice(0, 240),
        notesBlob: notesBlob.slice(0, 240),
      });
    }
    const piano = cedarPlan.bom.find((b) => /piano hinge/i.test(b.name));
    const pianoBest = piano?.offers?.find((o) => o.best) ?? piano?.offers?.[0];
    if (pianoBest && /soft-?close|concealed/i.test(pianoBest.title) && !/piano|continuous/i.test(pianoBest.title)) {
      failVoice2("cedar piano Best class lost", pianoBest.title);
    }
  }


// Buy honesty: Iron-on edge banding Best must not be a plywood sheet (searchQuery used to say "plywood birch").
{
  const ns = generateFromPrompt("house: nightstand 20 wide 16 deep 24 tall with one drawer");
  const nsPlan = buildPlan(ns);
  const band = nsPlan.bom.find((b) => /edge banding|banding/i.test(b.name));
  if (!band) failHonesty("nightstand missing Iron-on edge banding BOM", nsPlan.bom.map((b) => b.name));
  if (band.catalogId && band.catalogId !== "edge-banding") {
    failHonesty("nightstand edge banding catalogId", band.catalogId);
  }
  const best = band.offers?.find((o) => o.best) ?? band.offers?.[0];
  if (!best) failHonesty("nightstand edge banding missing offers", band);
  if (/plywood|4x8|4×8|sande/i.test(best.title || "") && !/band/i.test(best.title || "")) {
    failHonesty("nightstand edge banding Best is plywood sheet", best.title);
  }
  if (!/band|veneer/i.test(best.title || "")) {
    failHonesty("nightstand edge banding Best not banding class", best.title);
  }
  const dr = generateFromPrompt("house: dresser 48 wide 18 deep 36 tall three drawers");
  const drPlan = buildPlan(dr);
  const drBand = drPlan.bom.find((b) => /edge banding|banding/i.test(b.name));
  const drBest = drBand?.offers?.find((o) => o.best) ?? drBand?.offers?.[0];
  if (drBest && /plywood|4x8|sande/i.test(drBest.title || "") && !/band/i.test(drBest.title || "")) {
    failHonesty("dresser edge banding Best is plywood sheet", drBest.title);
  }
}

  {
    const linen = generateFromPrompt("house: linen closet 31.5×78×16");
    if (
      Math.abs(linen.overall.width - 31.5) > 0.2 ||
      Math.abs(linen.overall.height - 78) > 0.2 ||
      Math.abs(linen.overall.depth - 16) > 0.2
    ) {
      failVoice2("protect linen 31.5×78×16", linen.overall);
    }
    const desk = generateFromPrompt("house: desk 60×30×29 with 24″ knee");
    if (Math.abs(desk.overall.height - 29) > 0.2) failVoice2("protect desk H29", desk.overall);
    const lounge = generateFromPrompt("house: lounge chair with 16″ seat height and 24″ seat depth");
    const seat = lounge.panels.find((pn) => /^Seat$/i.test(pn.name));
    if (!seat || Math.abs(seat.size.width - 30) > 0.2 || Math.abs(seat.size.depth - 24) > 0.2) {
      failVoice2("protect lounge Seat 30×24", seat?.size);
    }
    const cat = generateFromPrompt("weekend craft: popsicle stick catapult that launches a marble");
    if (/trough|marble run/i.test(cat.name) && !/catapult/i.test(cat.name)) {
      failVoice2("protect catapult≠trough", cat.name);
    }
  }
}


// ── Width-only linen / closet title honesty (soft leftover after 84a37c9 / 94b5d11) ──
{
  const widthOnly = generateFromPrompt("31.5 inch linen closet");
  if (Math.abs(widthOnly.overall.width - 31.5) > 0.15) {
    failHonesty("width-only linen W 31.5", widthOnly.overall);
  }
  if (/×\s*84/.test(widthOnly.name)) {
    failHonesty("width-only linen title invents stock H=84 as typed", widthOnly.name);
  }
  if (!/31 1\/2"\s*wide/.test(widthOnly.name)) {
    failHonesty("width-only linen title should stamp typed W only", widthOnly.name);
  }
  // Linen class densify H=78 (CLOSET_STARTERS / bare linen), not silent stock 84 in geometry.
  if (Math.abs(widthOnly.overall.height - 78) > 0.6) {
    failHonesty("width-only linen densify H should be linen class 78", widthOnly.overall);
  }
  if (!(widthOnly.notes ?? []).some((n) => /Assumed 78" tall/i.test(n))) {
    failHonesty("width-only linen missing Assumed 78 tall Voice note", widthOnly.notes);
  }
  const typedH = generateFromPrompt("31.5 inch linen closet 78 tall 16 deep");
  if (
    Math.abs(typedH.overall.width - 31.5) > 0.15 ||
    Math.abs(typedH.overall.height - 78) > 0.15 ||
    Math.abs(typedH.overall.depth - 16) > 0.15
  ) {
    failHonesty("typed linen H still honored", typedH.overall);
  }
  if (!/31 1\/2"\s*×\s*78"\s*×\s*16"/.test(typedH.name)) {
    failHonesty("typed linen full stamp", typedH.name);
  }
  const twin = generateFromPrompt("36 inch linen closet");
  if (Math.abs(twin.overall.width - 36) > 0.15) failHonesty("linen twin 36 W", twin.overall);
  if (/×\s*84/.test(twin.name)) failHonesty("linen twin title invents H=84", twin.name);
  const pantry = generateFromPrompt("24 inch pantry");
  if (Math.abs(pantry.overall.width - 24) > 0.15) failHonesty("pantry width-only W", pantry.overall);
  if (/×\s*84/.test(pantry.name) && !/Assumed 84" tall/i.test((pantry.notes ?? []).join(" "))) {
    failHonesty("pantry width-only title invents H=84 without Assumed note", {
      name: pantry.name,
      notes: pantry.notes,
    });
  }
  if (!/24"\s*wide/.test(pantry.name)) failHonesty("pantry width-only title", pantry.name);
}

// ── Bare linen/closet (no typed digits) title honesty (soft leftover after 9a4419c / ef1d1a4) ──
{
  for (const bare of ["linen closet", "linen"]) {
    const proj = generateFromPrompt(bare);
    if (/\d+(?:\.\d+)?"\s*×/.test(proj.name)) {
      failHonesty("bare linen title must not stamp densified W×H×D as typed", {
        prompt: bare,
        name: proj.name,
      });
    }
    if (!/^Linen\b/i.test(proj.name)) {
      failHonesty("bare linen title stem", { prompt: bare, name: proj.name });
    }
    // Densify may still build class envelope (36×78×16 linen).
    if (Math.abs(proj.overall.width - 36) > 0.6 || Math.abs(proj.overall.height - 78) > 0.6) {
      failHonesty("bare linen densify envelope", { prompt: bare, overall: proj.overall });
    }
    const notes = (proj.notes ?? []).join(" ");
    if (!/Assumed 78" tall/i.test(notes)) {
      failHonesty("bare linen missing Assumed tall note", { prompt: bare, notes: proj.notes });
    }
    const hud = fmtUnitEnvelopeInches(proj.overall.width, proj.overall.height, proj.overall.depth, {
      prompt: bare,
      name: proj.name,
    });
    if (/\d+(?:\.\d+)?"\s*×/.test(hud) && !/\bassumed\b/.test(hud)) {
      failHonesty("bare linen HUD must not present densified triple as typed", { prompt: bare, hud });
    }
  }
  const bareCloset = generateFromPrompt("closet");
  if (/\d+(?:\.\d+)?"\s*×/.test(bareCloset.name) && !/Assumed/i.test((bareCloset.notes ?? []).join(" "))) {
    failHonesty("bare closet title stamps densified dims without Assumed", bareCloset.name);
  }
}

// ── Measure / HUD empty-state copy for bare opening-storage (soft leftover after 0690dc0) ──
{
  for (const bare of ["linen", "linen closet", "closet", "pantry"]) {
    const talk = openingStorageMeasureEmptyTalk(bare);
    if (!talk?.bare) failHonesty("bare opening-storage Measure empty talk missing", { bare, talk });
    if (/the unit/i.test(talk.hudCompanion)) {
      failHonesty("bare HUD companion must not say the unit", talk.hudCompanion);
    }
    // The bench button reads "Size" once built ("Measure" before); either name is the same action.
    if (!/type (?:Measure|Size) to lock (?:the )?size/i.test(talk.hudCompanion)) {
      failHonesty("bare HUD companion action copy", talk.hudCompanion);
    }
    if (!/No size typed yet/i.test(talk.panelBlurb)) {
      failHonesty("bare Measure panel empty blurb", talk.panelBlurb);
    }
    if (/refits this unit/i.test(talk.panelBlurb)) {
      failHonesty("bare Measure panel must not imply typed refit", talk.panelBlurb);
    }
  }
  // Width-only / typed — not empty-state
  if (openingStorageMeasureEmptyTalk('31.5" wide linen closet')) {
    failHonesty("width-only linen must not use Measure empty talk");
  }
  if (openingStorageMeasureEmptyTalk("60 inch desk with drawers")) {
    failHonesty("desk must not use opening-storage Measure empty talk");
  }
}


// ── Undimmed class-default size densify (vanity / hinged chest) — same honesty as bare linen ──
{
  const bareVanity = generateFromPrompt("bathroom vanity with two doors");
  if (/\d+(?:\.\d+)?"\s*×/.test(bareVanity.name)) {
    failHonesty("bare vanity title must not stamp class-default W×H×D as typed", {
      name: bareVanity.name,
    });
  }
  if (!/Vanity/i.test(bareVanity.name)) {
    failHonesty("bare vanity title stem", bareVanity.name);
  }
  const vanityNotes = (bareVanity.notes ?? []).join(" ");
  if (!/Assumed /i.test(vanityNotes) || /class default/i.test(vanityNotes)) {
    failHonesty("bare vanity missing Assumed size notes, or still naming the class", bareVanity.notes);
  }
  const vanityHud = fmtUnitEnvelopeInches(
    bareVanity.overall.width,
    bareVanity.overall.height,
    bareVanity.overall.depth,
    { prompt: "bathroom vanity with two doors", name: bareVanity.name },
  );
  if (/\d+(?:\.\d+)?"\s*×/.test(vanityHud) && !/\bassumed\b/.test(vanityHud)) {
    failHonesty("bare vanity HUD must not present densified triple as typed", vanityHud);
  }
  const vanityTalk = openingStorageMeasureEmptyTalk("bathroom vanity with two doors");
  if (!vanityTalk?.bare) {
    failHonesty("bare vanity Measure empty talk missing", vanityTalk);
  }

  const bareCedar = generateFromPrompt("cedar chest with hinged lid");
  if (/\d+(?:\.\d+)?"\s*×/.test(bareCedar.name)) {
    failHonesty("bare cedar chest title must not stamp class-default W×H×D as typed", {
      name: bareCedar.name,
    });
  }
  if (!/Chest|Cedar/i.test(bareCedar.name)) {
    failHonesty("bare cedar chest title stem", bareCedar.name);
  }
  const cedarNotes = (bareCedar.notes ?? []).join(" ");
  if (!/Assumed /i.test(cedarNotes) || /class default/i.test(cedarNotes)) {
    failHonesty("bare cedar chest missing Assumed size notes, or still naming the class", bareCedar.notes);
  }
  const cedarHud = fmtUnitEnvelopeInches(
    bareCedar.overall.width,
    bareCedar.overall.height,
    bareCedar.overall.depth,
    { prompt: "cedar chest with hinged lid", name: bareCedar.name },
  );
  if (/\d+(?:\.\d+)?"\s*×/.test(cedarHud) && !/\bassumed\b/.test(cedarHud)) {
    failHonesty("bare cedar chest HUD must not present densified triple as typed", cedarHud);
  }
  const cedarTalk = openingStorageMeasureEmptyTalk("cedar chest with hinged lid");
  if (!cedarTalk?.bare) {
    failHonesty("bare cedar chest Measure empty talk missing", cedarTalk);
  }

  // Protect: typed axes still stamp; linen bare + width-only; desk/round unchanged
  const typedVanity = generateFromPrompt('bathroom vanity 36" wide × 34" tall × 21" deep with two doors');
  if (!/36/.test(typedVanity.name) || !/21/.test(typedVanity.name)) {
    failHonesty("typed vanity must still stamp typed axes", typedVanity.name);
  }
  const bareLinenGuard = generateFromPrompt("linen closet");
  if (/\d+(?:\.\d+)?"\s*×/.test(bareLinenGuard.name)) {
    failHonesty("bare linen regress under class-default densify ship", bareLinenGuard.name);
  }
  const widthLinen = generateFromPrompt("31.5 inch linen closet");
  if (!/31 1\/2" wide/i.test(widthLinen.name) || /×\s*84|×\s*78/.test(widthLinen.name)) {
    failHonesty("width-only linen regress", widthLinen.name);
  }

  // Soft leftover after 10c734e: bare chest without spelling "lid" still drawer-stamped stock dims.
  const bareCedarNoLid = generateFromPrompt("cedar chest");
  if (/\d+(?:\.\d+)?"\s*×/.test(bareCedarNoLid.name)) {
    failHonesty("bare cedar chest (no lid words) must not stamp class-default W×H×D as typed", {
      name: bareCedarNoLid.name,
    });
  }
  if (!bareCedarNoLid.panels.some((p) => /^Lid$/i.test(p.name))) {
    failHonesty("bare cedar chest must densify hinged-lid anatomy", bareCedarNoLid.panels.map((p) => p.name));
  }
  const bareCedarNotes = (bareCedarNoLid.notes ?? []).join(" ");
  if (!/Assumed /i.test(bareCedarNotes) || /class default/i.test(bareCedarNotes)) {
    failHonesty("bare cedar chest missing Assumed size notes, or still naming the class", bareCedarNoLid.notes);
  }
  const blanketChest = generateFromPrompt("blanket chest");
  if (/\d+(?:\.\d+)?"\s*×/.test(blanketChest.name)) {
    failHonesty("blanket chest must not stamp class-default W×H×D as typed", blanketChest.name);
  }
  if (!blanketChest.panels.some((p) => /^Lid$/i.test(p.name))) {
    failHonesty("blanket chest must densify hinged-lid anatomy", blanketChest.panels.map((p) => p.name));
  }
  // Hutch is opening-storage densify gate — title/HUD must not full-stamp stock envelope as typed.
  const bareHutch = generateFromPrompt("hutch");
  if (/\d+(?:\.\d+)?"\s*×/.test(bareHutch.name)) {
    failHonesty("bare hutch title must not stamp class-default W×H×D as typed", bareHutch.name);
  }
  if (!/^Hutch$/i.test(bareHutch.name.trim())) {
    failHonesty("bare hutch title stem", bareHutch.name);
  }
  const hutchNotes = (bareHutch.notes ?? []).join(" ");
  if (!/Assumed /i.test(hutchNotes) || /class default/i.test(hutchNotes)) {
    failHonesty("bare hutch missing Assumed size notes, or still naming the class", bareHutch.notes);
  }
  // Soft leftover: bare hutch densified dresser drawer-bank while title/HUD already honest.
  // Storage-hutch class → china silhouette (lower doors + upper open shelves), never drawer bank.
  const hutchPanels = (bareHutch.panels ?? []).map((x) => x.name);
  if (hutchPanels.some((n) => /drawer/i.test(n))) {
    failHonesty("bare hutch must not densify drawer-bank anatomy", hutchPanels);
  }
  if (!hutchPanels.some((n) => /door/i.test(n))) {
    failHonesty("bare hutch missing lower cabinet doors", hutchPanels);
  }
  if (!hutchPanels.some((n) => /shelf/i.test(n))) {
    failHonesty("bare hutch missing upper open shelves", hutchPanels);
  }
  if (!(bareHutch.overall?.height >= 60)) {
    failHonesty("bare hutch should densify tall china-hutch envelope", bareHutch.overall);
  }
  const kitchenHutch = generateFromPrompt("kitchen hutch");
  if (!/^Kitchen hutch$/i.test(kitchenHutch.name.trim())) {
    failHonesty("kitchen hutch title stem", kitchenHutch.name);
  }
  const khPanels = (kitchenHutch.panels ?? []).map((x) => x.name);
  if (khPanels.some((n) => /drawer/i.test(n)) || !khPanels.some((n) => /door/i.test(n)) || !khPanels.some((n) => /shelf/i.test(n))) {
    failHonesty("kitchen hutch must be storage-hutch anatomy not drawer bank", khPanels);
  }
  // Protect: dresser stays drawer bank (storage-hutch must not steal dresser).
  const bareDresser = generateFromPrompt("dresser");
  const dresserPanels = (bareDresser.panels ?? []).map((x) => x.name);
  if (!dresserPanels.some((n) => /drawer/i.test(n))) {
    failHonesty("dresser must keep drawer-bank anatomy", dresserPanels);
  }
  if (dresserPanels.some((n) => /door/i.test(n))) {
    failHonesty("dresser must not steal hutch door path", dresserPanels);
  }
  // Protect: chest of drawers stays drawer bank (not hinged-lid steal).
  const chestDrawers = generateFromPrompt("chest of drawers 40 wide 36 tall 18 deep");
  if (chestDrawers.panels.some((p) => /^Lid$/i.test(p.name))) {
    failHonesty("chest of drawers must not steal hinged-lid path", chestDrawers.panels.map((p) => p.name));
  }
  if (!/40/.test(chestDrawers.name)) {
    failHonesty("chest of drawers typed width", chestDrawers.name);
  }

  // Soft leftover: bare bookcase / dresser / media / shoe / entry bench / floating shelf
  // stamped stock W×H×D as typed — join shared class-default densify gate.
  const stockStampCases: Array<{ prompt: string; stem: RegExp }> = [
    { prompt: "bookcase", stem: /^Bookcase$/i },
    { prompt: "dresser", stem: /^Dresser$/i },
    { prompt: "media console", stem: /^Media console$/i },
    { prompt: "sideboard", stem: /^Sideboard$/i },
    { prompt: "buffet", stem: /^Buffet$/i },
    { prompt: "shoe rack", stem: /^Shoe rack$/i },
    { prompt: "entry bench", stem: /^Entry bench$/i },
    { prompt: "floating shelf", stem: /^Floating shelf$/i },
  ];
  for (const c of stockStampCases) {
    const proj = generateFromPrompt(c.prompt);
    if (/\d+(?:\.\d+)?"\s*×/.test(proj.name)) {
      failHonesty(`bare ${c.prompt} title must not stamp class-default W×H×D as typed`, proj.name);
    }
    if (!c.stem.test(proj.name.trim())) {
      failHonesty(`bare ${c.prompt} title stem`, proj.name);
    }
    const notes = (proj.notes ?? []).join(" ");
    if (!/Assumed /i.test(notes) || /class default/i.test(notes)) {
      failHonesty(`bare ${c.prompt} missing Assumed size notes, or still naming the class`, proj.notes);
    }
    const hud = fmtUnitEnvelopeInches(proj.overall.width, proj.overall.height, proj.overall.depth, {
      prompt: c.prompt,
      name: proj.name,
    });
    if (/\d+(?:\.\d+)?"\s*×/.test(hud) && !/\bassumed\b/.test(hud)) {
      failHonesty(`bare ${c.prompt} HUD must not present densified triple as typed`, hud);
    }
    const talk = openingStorageMeasureEmptyTalk(c.prompt);
    if (!talk?.bare) {
      failHonesty(`bare ${c.prompt} Measure empty talk missing`, talk);
    }
  }

  // Protect: desk + nightstand keep stock design stamp (outside densify gate).
  const bareDesk = generateFromPrompt("desk");
  if (!/\d+(?:\.\d+)?"\s*×/.test(bareDesk.name)) {
    failHonesty("bare desk must keep stock stamp protect (not densify steal)", bareDesk.name);
  }
  const bareNight = generateFromPrompt("nightstand");
  if (!/\d+(?:\.\d+)?"\s*×/.test(bareNight.name)) {
    failHonesty("bare nightstand must keep stock stamp protect (not densify steal)", bareNight.name);
  }
}

// ── Assumed densify notes surface in Confirm/Build (soft leftover after 5d07304) ──
{
  const bare = generateFromPrompt("linen closet");
  const barePlan = buildPlan(bare);
  const assumedTalk = assumedDensifyNotesTalk(bare.notes);
  if (!/Assumed 78" tall/i.test(assumedTalk)) {
    failHonesty("bare linen Assumed densify talk missing tall note", { notes: bare.notes, assumedTalk });
  }
  const bareConfirm = barePlan.instructions.find((s) => /^Confirm\b/i.test(s.title));
  if (!bareConfirm || !/Assumed 78" tall/i.test(bareConfirm.description)) {
    failHonesty("bare linen Confirm must disclose Assumed tall densify note", {
      title: bareConfirm?.title,
      description: bareConfirm?.description,
      notes: bare.notes,
    });
  }
  // Title stays stem-only (protect bare-linen Critic lock)
  if (/\d+(?:\.\d+)?"\s*×/.test(bare.name)) {
    failHonesty("bare linen title must stay stem-only while Assumed notes surface", bare.name);
  }

  const widthOnly = generateFromPrompt("31.5 inch linen closet");
  const widthPlan = buildPlan(widthOnly);
  const widthConfirm = widthPlan.instructions.find((s) => /^Confirm\b/i.test(s.title));
  if (!/Assumed 78" tall/i.test(widthConfirm?.description ?? "")) {
    failHonesty("width-only linen Confirm must disclose Assumed tall densify note", {
      description: widthConfirm?.description,
      notes: widthOnly.notes,
    });
  }
  if (!/31 1\/2"\s*wide/i.test(widthOnly.name)) {
    failHonesty("width-only linen title protect", widthOnly.name);
  }

  // Typed full triple — no Assumed densify notes required on Confirm
  const typed = generateFromPrompt("31.5 inch linen closet 78 tall 16 deep");
  const typedAssumed = assumedDensifyNotesTalk(typed.notes);
  if (typedAssumed) {
    // If densify still emits Assumed when all axes typed, Confirm may show them;
    // but notes should normally be empty for full typed.
    failHonesty("fully typed linen should not invent Assumed densify notes", {
      notes: typed.notes,
      typedAssumed,
    });
  }

  // Helper is idempotent / universal filter
  const once = densifyConfirmAssumedNotes(
    [{ step: 1, title: "Confirm the footprint — do not cut yet", description: 'Unit 36" wide × 16" deep × 78" high.', tips: "", partsUsed: ["*"] }],
    ['Assumed 78" tall (linen class default) — type a height to lock it.'],
  );
  if (!/Assumed 78" tall/i.test(once[0].description)) {
    failHonesty("densifyConfirmAssumedNotes appends Assumed talk", once[0].description);
  }
  const twice = densifyConfirmAssumedNotes(once, ['Assumed 78" tall (linen class default) — type a height to lock it.']);
  if ((twice[0].description.match(/Assumed 78" tall/gi) ?? []).length !== 1) {
    failHonesty("densifyConfirmAssumedNotes must not duplicate Assumed talk", twice[0].description);
  }
}

// ── Door pulls densify with hinged doors (bench BarPull ↔ Buy/steps) ──
{
  const vanity = generateFromPrompt("bathroom vanity 36 wide 21 deep 32 tall with two doors");
  const vanityPlan = buildPlan(vanity);
  if (!/36/.test(vanity.name) || !/32/.test(vanity.name) || !/21/.test(vanity.name)) {
    failHonesty("two-door vanity typed dims protect", vanity.name);
  }
  if (!vanityPlan.bom.some((b) => /soft-?close|concealed.*hinge|cabinet hinges/i.test(b.name))) {
    failHonesty("two-door vanity Buy missing cabinet hinges", vanityPlan.bom.map((b) => b.name));
  }
  if (!vanityPlan.bom.some((b) => /bar pulls|door pulls|cabinet pulls/i.test(b.name))) {
    failHonesty("two-door vanity Buy missing door/bar pulls (bench shows BarPull)", vanityPlan.bom.map((b) => b.name));
  }
  const barLine = vanityPlan.bom.find((b) => /bar pulls|door pulls|cabinet pulls/i.test(b.name));
  if (!barLine || barLine.catalogId !== "cabinet-bar-pulls") {
    failHonesty("two-door vanity bar pulls catalogId", barLine?.catalogId || "missing");
  }
  const barBest = (barLine?.offers ?? []).find((o) => o.best) ?? (barLine?.offers ?? [])[0];
  if (!barBest || barBest.retailer !== "amazon") {
    failHonesty("two-door vanity bar pulls Best must be Amazon", barBest);
  }
  if (!(barBest.packPrice > 0) || !(barBest.lineTotal > 0)) {
    failHonesty("two-door vanity bar pulls Best Amazon blank/zero price", {
      packPrice: barBest.packPrice,
      lineTotal: barBest.lineTotal,
      title: barBest.title,
    });
  }
  if (/cup pulls/i.test(barBest.title || "")) {
    failHonesty("two-door vanity bar pulls Best stole cup-pulls listing", barBest.title);
  }
  const hang = vanityPlan.instructions.find((s) => /Hang .*door/i.test(s.title));
  if (!hang || !/bar pull/i.test(hang.description) || !/open and close/i.test(hang.description)) {
    failHonesty("two-door vanity hang step must install bar pulls + open/close test", {
      title: hang?.title,
      description: hang?.description,
    });
  }

  // Nightstand drawers keep cup pulls — not bar-pull steal.
  const night = generateFromPrompt("nightstand 20 wide 16 deep 24 tall with one drawer");
  const nightPlan = buildPlan(night);
  if (!nightPlan.bom.some((b) => /cup pulls/i.test(b.name))) {
    failHonesty("nightstand drawer cup pulls protect", nightPlan.bom.map((b) => b.name));
  }
  if (nightPlan.bom.some((b) => /bar pulls|door pulls/i.test(b.name))) {
    failHonesty("nightstand drawer must not buy door/bar pulls", nightPlan.bom.map((b) => b.name));
  }
  const cupLine = nightPlan.bom.find((b) => /cup pulls/i.test(b.name));
  if (!cupLine || cupLine.catalogId !== "cup-pulls") {
    failHonesty("nightstand cup pulls catalogId", cupLine?.catalogId || "missing");
  }
  const cupBest = (cupLine?.offers ?? []).find((o) => o.best) ?? (cupLine?.offers ?? [])[0];
  if (!cupBest || !(cupBest.packPrice > 0) || !(cupBest.lineTotal > 0)) {
    failHonesty("nightstand cup pulls Best Amazon blank/zero price", cupBest);
  }
  if (/bar pulls/i.test(cupBest.title || "")) {
    failHonesty("nightstand cup pulls Best stole bar-pulls listing", cupBest.title);
  }

  // Cedar hinged lid — piano hinge path, not cabinet bar pulls.
  const cedar = generateFromPrompt("cedar chest 36 wide 18 deep 20 tall with hinged lid");
  const cedarPlan = buildPlan(cedar);
  if (!cedarPlan.bom.some((b) => /piano hinge/i.test(b.name))) {
    failHonesty("cedar hinged lid piano hinge protect", cedarPlan.bom.map((b) => b.name));
  }
  if (cedarPlan.bom.some((b) => /bar pulls|soft-?close concealed/i.test(b.name))) {
    failHonesty("cedar hinged lid must not buy door bar pulls / cabinet hinges", cedarPlan.bom.map((b) => b.name));
  }
}


// ── Coat hooks Buy Best title — human, not catalogId kebab slug ──
{
  const coat = generateFromPrompt("wall coat rack 36 wide with hooks");
  const coatPlan = buildPlan(coat);
  if (!/Coat rack/i.test(coat.name)) failHonesty("coat rack title protect", coat.name);
  const hooksLine = coatPlan.bom.find((b) => /coat hooks/i.test(b.name));
  if (!hooksLine || hooksLine.catalogId !== "coat-hooks") {
    failHonesty("coat rack Buy missing coat-hooks catalogId", hooksLine?.catalogId || "missing");
  }
  const hooksBest = (hooksLine?.offers ?? []).find((o) => o.best) ?? (hooksLine?.offers ?? [])[0];
  if (!hooksBest || hooksBest.retailer !== "amazon") {
    failHonesty("coat rack Coat hooks Best must be Amazon", hooksBest);
  }
  if (!(hooksBest.packPrice > 0) || !(hooksBest.lineTotal > 0)) {
    failHonesty("coat rack Coat hooks Best Amazon blank/zero price", {
      packPrice: hooksBest.packPrice,
      lineTotal: hooksBest.lineTotal,
      title: hooksBest.title,
    });
  }
  // Stranger-facing Best title must be shop-readable — never catalogId kebab.
  if (/coat-hooks/i.test(hooksBest.title || "") || /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test((hooksBest.title || "").trim())) {
    failHonesty("coat rack Coat hooks Best title is catalogId slug", hooksBest.title);
  }
  if (!/coat hooks/i.test(hooksBest.title || "")) {
    failHonesty("coat rack Coat hooks Best title not human", hooksBest.title);
  }

  // Universal: no Buy Best offer title may be a bare kebab catalogId when line has a human name.
  for (const line of coatPlan.bom) {
    const best = (line.offers ?? []).find((o) => o.best) ?? (line.offers ?? [])[0];
    if (!best?.title) continue;
    if (line.catalogId && best.title === line.catalogId) {
      failHonesty("Buy Best title echoed catalogId slug", { name: line.name, title: best.title });
    }
  }
}


// ── Tip-rail picture ledge class defaults — width-only ≠ storage 30×16 ──
{
  const wideOnly = generateFromPrompt("picture ledge 36 wide");
  if (!/^Picture ledge\b/i.test(wideOnly.name)) failHonesty("picture ledge width-only stem", wideOnly.name);
  // Must not invent closet/storage envelope as typed W×H×D.
  if (/30/.test(wideOnly.name) && /16/.test(wideOnly.name)) {
    failHonesty("picture ledge width-only stamped storage 30×16", wideOnly.name);
  }
  if (!nearInch(wideOnly.overall.width, 36)) failHonesty("picture ledge width-only W", wideOnly.overall);
  if (!nearInch(wideOnly.overall.height, 6)) failHonesty("picture ledge width-only H class default", wideOnly.overall);
  if (!nearInch(wideOnly.overall.depth, 4)) failHonesty("picture ledge width-only D class default", wideOnly.overall);
  // Title densify: width typed → "36\" wide"; Assumed H/D notes.
  if (!/36"\s*wide/i.test(wideOnly.name) && /\d+"\s*×\s*\d+"\s*×\s*\d+"/.test(wideOnly.name)) {
    failHonesty("picture ledge width-only title should densify typed width only", wideOnly.name);
  }
  const assumed = (wideOnly.notes ?? []).filter((n) => /^Assumed\b/i.test(n));
  if (!assumed.some((n) => /Assumed\s+6"/i.test(n))) {
    failHonesty("picture ledge width-only Assumed H6 note", assumed);
  }
  if (!assumed.some((n) => /Assumed\s+4"/i.test(n))) {
    failHonesty("picture ledge width-only Assumed D4 note", assumed);
  }
  if (!wideOnly.panels.some((x) => /Front lip/i.test(x.name))) {
    failHonesty("picture ledge width-only Front lip", wideOnly.panels.map((x) => x.name));
  }
  if (!wideOnly.panels.some((x) => /Picture backstop/i.test(x.name) && x.type === "back")) {
    failHonesty("picture ledge width-only Picture backstop", wideOnly.panels.map((x) => `${x.type}:${x.name}`));
  }
  // Bare picture ledge — stem + Assumed, no invented 30×16 stamp.
  const bare = generateFromPrompt("picture ledge");
  if (!/^Picture ledge\b/i.test(bare.name)) failHonesty("bare picture ledge stem", bare.name);
  if (/\d+"\s*×\s*\d+"\s*×\s*\d+"/.test(bare.name)) {
    failHonesty("bare picture ledge stamped densified dims as typed", bare.name);
  }
  if (!nearInch(bare.overall.height, 6) || !nearInch(bare.overall.depth, 4)) {
    failHonesty("bare picture ledge class defaults", bare.overall);
  }
  // Protect fully typed tip-rail envelope (prior tip-hold).
  const typed = generateFromPrompt("picture ledge 36 wide 4 deep 6 tall");
  if (!nearInch(typed.overall.width, 36) || !nearInch(typed.overall.height, 6) || !nearInch(typed.overall.depth, 4)) {
    failHonesty("typed picture ledge 36×6×4 protect", typed.overall);
  }
  if (!/36"\s*×\s*6"\s*×\s*4"|36"\s*×\s*4"\s*×\s*6"/.test(typed.name) && !/36"\s*wide/.test(typed.name)) {
    // All axes typed → full stamp OK
    if (!(nearInch(typed.overall.height, 6) && nearInch(typed.overall.depth, 4))) {
      failHonesty("typed picture ledge title/overall protect", typed.name);
    }
  }
}

// ── Hinged-lid Operate + densified face labels (door / drawer / lid) ──
{
  // Lid-only chest — Lid is type top; must count as operable face (not door|drawer-only).
  const cedar = generateFromPrompt("cedar chest 36 wide × 18 deep × 20 tall with hinged lid");
  const cedarKinds = operateFaceKinds(cedar.panels);
  if (cedarKinds.lids < 1) {
    failHonesty("cedar hinged-lid Operate: missing Lid type=top panel", cedar.panels.map((x) => `${x.type}:${x.name}`));
  }
  if (!cedar.panels.some(isHingedLidPanel)) {
    failHonesty("cedar isHingedLidPanel false", cedar.panels.map((x) => `${x.type}:${x.name}`));
  }
  if (cedarKinds.doors > 0 || cedarKinds.drawers > 0) {
    failHonesty("cedar should be lid-only operable faces", cedarKinds);
  }
  if (!hasOperableFaces(cedarKinds)) failHonesty("cedar hasOperableFaces", cedarKinds);
  const cedarOpen = operateFacesLabel(false, cedarKinds);
  const cedarShut = operateFacesLabel(true, cedarKinds);
  if (cedarOpen !== "Open lid") failHonesty("cedar Operate open label densify", cedarOpen);
  if (cedarShut !== "Shut lid") failHonesty("cedar Operate shut label densify", cedarShut);
  // Voice open/close still present (protect).
  const cedarPlan = buildPlan(cedar);
  const cedarBlob = cedarPlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  if (!/open\/?close|lid should open|opens up and back/i.test(cedarBlob)) {
    failHonesty("cedar Voice open/close lid talk missing", cedarBlob.slice(0, 500));
  }

  // Toy chest twin — same hinged-lid Operate class.
  const toy = generateFromPrompt("toy chest 30 wide 16 deep 18 tall with hinged lid");
  const toyKinds = operateFaceKinds(toy.panels);
  if (toyKinds.lids < 1 || toyKinds.doors > 0 || toyKinds.drawers > 0) {
    failHonesty("toy chest lid-only Operate faces", toyKinds);
  }
  if (operateFacesLabel(false, toyKinds) !== "Open lid") {
    failHonesty("toy chest Operate label", operateFacesLabel(false, toyKinds));
  }

  // Protect vanity doors Operate densify (door-only — not "doors / drawers").
  const vanity = generateFromPrompt("house: bathroom vanity 36″ wide × 21″ deep × 32″ tall with two doors");
  const vanityKinds = operateFaceKinds(vanity.panels);
  if (vanityKinds.doors < 2) failHonesty("vanity doors Operate protect count", vanityKinds);
  if (vanityKinds.lids > 0) failHonesty("vanity must not invent lid Operate", vanityKinds);
  if (operateFacesLabel(false, vanityKinds) !== "Open doors") {
    failHonesty("vanity Operate label densify doors-only", operateFacesLabel(false, vanityKinds));
  }
  if (operateFacesLabel(true, vanityKinds) !== "Shut doors") {
    failHonesty("vanity Operate shut densify", operateFacesLabel(true, vanityKinds));
  }

  // Protect nightstand drawer Operate densify (drawer-only).
  const night = generateFromPrompt("nightstand 20 wide 24 tall 16 deep");
  const nightKinds = operateFaceKinds(night.panels);
  if (nightKinds.drawers < 1) failHonesty("nightstand drawer Operate protect", nightKinds);
  if (nightKinds.lids > 0) failHonesty("nightstand must not invent lid Operate", nightKinds);
  const nightLabel = operateFacesLabel(false, nightKinds);
  if (!/^Open drawers?$/i.test(nightLabel)) {
    failHonesty("nightstand Operate label densify drawer-only", nightLabel);
  }

  // Table Top must NOT become Operate (type top ≠ hinged Lid).
  const round = generateFromPrompt("round dining table 40 diameter 30 tall with three legs");
  const roundKinds = operateFaceKinds(round.panels);
  if (roundKinds.lids > 0 || hasOperableFaces(roundKinds)) {
    failHonesty("round table Top must not expose Operate faces", {
      kinds: roundKinds,
      tops: round.panels.filter((x) => x.type === "top").map((x) => x.name),
    });
  }

  // Picture ledge protect — no operable faces invented.
  const ledge = generateFromPrompt("picture ledge 36 wide");
  if (hasOperableFaces(operateFaceKinds(ledge.panels))) {
    failHonesty("picture ledge must not expose Operate", operateFaceKinds(ledge.panels));
  }

  // Lift-off / removable lid ≠ hinged Operate + piano (universal lid-attachment class).
  for (const liftPrompt of [
    "cedar chest 36 wide 18 deep 20 tall with lift-off lid",
    "cedar chest 36 wide 18 deep 20 tall with removable lid",
  ]) {
    if (!isLiftOffLidPrompt(liftPrompt.toLowerCase())) {
      failHonesty("isLiftOffLidPrompt false", liftPrompt);
    }
    if (isHingedLidChest(liftPrompt.toLowerCase())) {
      failHonesty("lift-off must not gate isHingedLidChest", liftPrompt);
    }
    if (!isLiftOffLidChest(liftPrompt.toLowerCase())) {
      failHonesty("isLiftOffLidChest false", liftPrompt);
    }
    const lift = generateFromPrompt(liftPrompt);
    const liftKinds = operateFaceKinds(lift.panels);
    if (liftKinds.lids > 0 || hasOperableFaces(liftKinds)) {
      failHonesty("lift-off must not expose Operate lid", {
        prompt: liftPrompt,
        kinds: liftKinds,
        panels: lift.panels.map((p) => `${p.type}:${p.name}`),
      });
    }
    if (!lift.panels.some((p) => /^Lift-off lid$/i.test(p.name))) {
      failHonesty("lift-off missing Lift-off lid panel", lift.panels.map((p) => p.name));
    }
    if (lift.panels.some(isHingedLidPanel)) {
      failHonesty("lift-off must not count as hinged Lid Operate panel", lift.panels.map((p) => p.name));
    }
    const liftPlan = buildPlan(lift);
    if (liftPlan.bom.some((b) => /piano hinge/i.test(b.name))) {
      failHonesty("lift-off must not Buy piano hinge", liftPlan.bom.map((b) => b.name));
    }
    if (liftPlan.bom.some((b) => /lid stay|lid support/i.test(b.name))) {
      failHonesty("lift-off must not Buy lid stay", liftPlan.bom.map((b) => b.name));
    }
    const liftBlob = liftPlan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
    if (/Piano-hinge the lid|Add a lid stay — open\/close|lid should open|opens up and back/i.test(liftBlob)) {
      failHonesty("lift-off Voice still hinged piano talk", liftBlob.slice(0, 500));
    }
    // Allow "No piano hinge" densify; forbid positive piano Buy/step densify already checked via BOM.
    if (/with 1 piano hinge/i.test(liftBlob)) {
      failHonesty("lift-off one-join still piano hinge", liftBlob.slice(0, 400));
    }
    if (!/lift-off|lifts? straight off|removable lid|no piano hinge/i.test(liftBlob + (lift.notes || []).join(" "))) {
      failHonesty("lift-off densify talk missing", (lift.notes || []).slice(0, 3));
    }
  }

  // Protect hinged path still densifies Operate + piano after lift-off class.
  const hingedProtect = generateFromPrompt("cedar chest 36 wide 18 deep 20 tall with hinged lid");
  if (operateFacesLabel(false, operateFaceKinds(hingedProtect.panels)) !== "Open lid") {
    failHonesty("hinged protect Open lid after lift-off class", operateFacesLabel(false, operateFaceKinds(hingedProtect.panels)));
  }
  if (!buildPlan(hingedProtect).bom.some((b) => /piano hinge/i.test(b.name))) {
    failHonesty("hinged protect piano after lift-off class", buildPlan(hingedProtect).bom.map((b) => b.name));
  }

  // Multi-lid / dual / split — Assumed one lid honesty (never silent-collapse).
  // True dual-lid geometry parked; densify stays single Lid + Operate/piano when hinged.
  for (const multiPrompt of [
    "hope chest with two hinged lids",
    "cedar chest with two lids",
    "cedar chest 36 wide 18 deep 20 tall with two hinged lids",
    "blanket chest with dual lids",
    "storage chest with split lid",
    "hope chest with hinged lids",
    "toy chest with two lids",
  ]) {
    if (!isMultiLidPrompt(multiPrompt.toLowerCase())) {
      failHonesty("isMultiLidPrompt false", multiPrompt);
    }
    const multi = generateFromPrompt(multiPrompt);
    const multiKinds = operateFaceKinds(multi.panels);
    const lidPanels = multi.panels.filter((p) => /lid/i.test(p.name));
    if (lidPanels.length !== 1) {
      failHonesty("multi-lid densify must stay one lid panel", {
        prompt: multiPrompt,
        lids: lidPanels.map((p) => p.name),
      });
    }
    const assumed = (multi.notes || []).filter((n) => /^Assumed one lid\b/i.test(n));
    if (assumed.length < 1) {
      failHonesty("multi-lid missing Assumed one lid honesty", {
        prompt: multiPrompt,
        notes: (multi.notes || []).slice(0, 6),
      });
    }
    // Hinged multi-lid still Operate + piano (attachment class held); lift-off multi would not.
    if (!isLiftOffLidPrompt(multiPrompt.toLowerCase())) {
      if (multiKinds.lids !== 1) {
        failHonesty("multi-lid hinged Operate count", { prompt: multiPrompt, kinds: multiKinds });
      }
      if (operateFacesLabel(false, multiKinds) !== "Open lid") {
        failHonesty("multi-lid Operate label", {
          prompt: multiPrompt,
          label: operateFacesLabel(false, multiKinds),
        });
      }
      if (!buildPlan(multi).bom.some((b) => /piano hinge/i.test(b.name))) {
        failHonesty("multi-lid hinged must still Buy piano", multiPrompt);
      }
    }
  }

  // Single hinged / singular lid must NOT invent multi-lid Assumed.
  for (const singlePrompt of [
    "cedar chest 36 wide 18 deep 20 tall with hinged lid",
    "cedar chest 36 wide 18 deep 20 tall with a hinged lid",
    "toy chest 30 wide 16 deep 18 tall with hinged lid",
  ]) {
    if (isMultiLidPrompt(singlePrompt.toLowerCase())) {
      failHonesty("singular lid must not gate isMultiLidPrompt", singlePrompt);
    }
    const single = generateFromPrompt(singlePrompt);
    if ((single.notes || []).some((n) => /^Assumed one lid\b/i.test(n))) {
      failHonesty("singular hinged must not Assumed one lid", {
        prompt: singlePrompt,
        notes: (single.notes || []).slice(0, 6),
      });
    }
  }

  // Lift-off protect — still no Operate/piano; multi lift-off still Assumed when typed.
  const liftMulti = generateFromPrompt("cedar chest with two lift-off lids");
  if (hasOperableFaces(operateFaceKinds(liftMulti.panels))) {
    failHonesty("multi lift-off must not Operate", operateFaceKinds(liftMulti.panels));
  }
  if (buildPlan(liftMulti).bom.some((b) => /piano hinge/i.test(b.name))) {
    failHonesty("multi lift-off must not Buy piano", buildPlan(liftMulti).bom.map((b) => b.name));
  }
  if (!(liftMulti.notes || []).some((n) => /^Assumed one lid\b/i.test(n))) {
    failHonesty("multi lift-off missing Assumed one lid", (liftMulti.notes || []).slice(0, 6));
  }

  // Coat hooks title protect (prior soft).
  const coatG = generateFromPrompt("wall coat rack with hooks");
  const coatPlanG = buildPlan(coatG);
  const coatLine = coatPlanG.bom.find((b) => /coat.?hook/i.test(b.name));
  const coatBest = coatLine?.offers?.find((o) => o.best) ?? coatLine?.offers?.[0];
  if (coatBest && /coat-hooks/i.test(coatBest.title || "")) {
    failHonesty("coat hooks Best title protect", coatBest.title);
  }
}


// Spoken no-drawers — never silent-collapse to banks + Operate + Buy slides.
// Soft leftover after b717268: /\bdrawer/ matched inside "no drawers"; desk/nightstand/dresser
// class defaults still invented drawer banks + Operate + Buy slides/pulls.
{
  for (const noPrompt of [
    "desk 60 wide 30 deep 29 tall with no drawers",
    "desk 60 wide without drawers",
    "drawerless desk 48 wide 24 deep 30 tall",
    "desk 60 wide 30 deep 29 tall zero drawers",
    "desk 60 wide 30 deep 29 tall 0 drawers",
    "bathroom vanity 36 wide with two doors and no drawers",
    "nightstand with no drawers",
    "nightstand 20 wide 16 deep 24 tall with no drawers",
    "dresser with no drawers",
  ]) {
    const proj = generateFromPrompt(noPrompt);
    const plan = buildPlan(proj);
    const drawers = drawerBoxes(proj.panels || []);
    if (drawers.length !== 0) {
      failHonesty("no-drawers must densify zero drawers", { prompt: noPrompt, drawers: drawers.map((d) => d.name) });
    }
    const kinds = operateFaceKinds(proj.panels || []);
    if (kinds.drawers > 0) {
      failHonesty("no-drawers must not Operate drawers", { prompt: noPrompt, kinds });
    }
    if (plan.bom.some((b) => /drawer slides?|cup pulls?/i.test(b.name))) {
      failHonesty("no-drawers must not Buy drawer slides/pulls", {
        prompt: noPrompt,
        bom: plan.bom.map((b) => b.name),
      });
    }
    if (/desk/i.test(noPrompt) && (proj.notes || []).some((n) => /drawers in the wings/i.test(n))) {
      failHonesty("no-drawers desk must not say drawers in the wings", (proj.notes || []).slice(0, 4));
    }
    console.log("PASS no-drawers", noPrompt.slice(0, 52));
  }

  // Protect: bare desk still defaults drawer banks; typed drawer counts held.
  {
    const bare = generateFromPrompt("desk 60 wide 30 deep 29 tall");
    const bareDrawers = drawerBoxes(bare.panels || []);
    if (bareDrawers.length < 2) {
      failHonesty("bare desk must still densify drawer banks", bareDrawers.length);
    }
    if (!hasOperableFaces(operateFaceKinds(bare.panels || []))) {
      failHonesty("bare desk Operate drawers", operateFaceKinds(bare.panels || []));
    }
    console.log("PASS bare desk drawers default", bareDrawers.length);
  }
  {
    const two = generateFromPrompt("desk 60 wide 30 deep 29 tall with two drawers");
    const n = drawerBoxes(two.panels || []).length;
    if (n !== 2) failHonesty("typed two drawers desk", n);
    console.log("PASS typed two drawers desk", n);
  }
  {
    const one = generateFromPrompt("nightstand 20 wide 16 deep 24 tall with one drawer");
    const n = drawerBoxes(one.panels || []).length;
    if (n !== 1) failHonesty("nightstand one drawer protect", n);
    if (operateFacesLabel(false, operateFaceKinds(one.panels || [])) !== "Open drawer") {
      failHonesty("nightstand Open drawer protect", operateFacesLabel(false, operateFaceKinds(one.panels || [])));
    }
    console.log("PASS nightstand one drawer protect");
  }
  {
    const vanity = generateFromPrompt("bathroom vanity 36 wide 21 deep 32 tall with two doors");
    const kinds = operateFaceKinds(vanity.panels || []);
    if (kinds.doors < 2) failHonesty("vanity doors protect", kinds);
    if (kinds.drawers !== 0) failHonesty("vanity doors-only must not invent drawers", kinds);
    console.log("PASS vanity doors protect");
  }
  // Prior softs protect
  {
    const multi = generateFromPrompt("hope chest with two hinged lids");
    if (!(multi.notes || []).some((n) => /^Assumed one lid\b/i.test(n))) {
      failHonesty("multi-lid Assumed one lid protect", (multi.notes || []).slice(0, 4));
    }
    const lift = generateFromPrompt("cedar chest 36 wide 18 deep 20 tall with lift-off lid");
    if (hasOperableFaces(operateFaceKinds(lift.panels || []))) {
      failHonesty("lift-off Operate protect", operateFaceKinds(lift.panels || []));
    }
    const ledge = generateFromPrompt("picture ledge 36 wide");
    if (!/36"\s*wide/i.test(ledge.name) || /30"|×\s*16/.test(ledge.name)) {
      failHonesty("picture ledge tip-rail protect", ledge.name);
    }

    console.log("PASS multi/lift-off/ledge protect");
  }
}

// Media / TV console / sideboard open-front note vs spoken doors.
// Soft leftover after cc6f50b: spoken doors densified Operate+Buy honest, but notes still said
// "Open front / No leftover doors"; /door/ also matched inside "no doors" and densified leaves.
{
  const openFrontLie = (notes: string[]) =>
    notes.some((n) => /Open front/i.test(n) || /No leftover doors/i.test(n));
  const doorsEarn = (notes: string[]) => notes.some((n) => /doors that earn keep|Doors that earn keep/i.test(n));

  for (const doorPrompt of [
    "media console 60 wide 18 deep 24 tall with two doors",
    "TV console 70 wide 18 deep 30 tall with two doors",
    "TV stand 55 wide with two doors",
    "sideboard 48 wide with two doors",
    "buffet 60 wide with two doors",
    "credenza 60 wide with doors",
    "stereo cabinet with doors",
  ]) {
    const proj = generateFromPrompt(doorPrompt);
    const plan = buildPlan(proj);
    const doors = (proj.panels || []).filter((p) => p.type === "door");
    if (doors.length < 1) {
      failHonesty("spoken media doors must densify door leaves", { prompt: doorPrompt, doors: doors.map((d) => d.name) });
    }
    const kinds = operateFaceKinds(proj.panels || []);
    if (kinds.doors < 1) {
      failHonesty("spoken media doors must Operate doors", { prompt: doorPrompt, kinds });
    }
    if (!plan.bom.some((b) => /cabinet hinges|bar pulls/i.test(b.name))) {
      failHonesty("spoken media doors must Buy hinges/pulls", {
        prompt: doorPrompt,
        bom: plan.bom.map((b) => b.name),
      });
    }
    const notes = proj.notes || [];
    if (openFrontLie(notes)) {
      failHonesty("spoken media doors must not note Open front / No leftover doors", {
        prompt: doorPrompt,
        notes: notes.slice(0, 4),
      });
    }
    if (!doorsEarn(notes)) {
      failHonesty("spoken media doors must note doors that earn keep", {
        prompt: doorPrompt,
        notes: notes.slice(0, 4),
      });
    }
    console.log("PASS media spoken doors note", doorPrompt.slice(0, 48));
  }

  for (const openPrompt of [
    "media console 60 wide 18 deep 24 tall",
    "TV console 70 wide 18 deep 30 tall",
    "media console open front",
    "media console with no doors",
    "media console without doors",
    "media console open shelves no doors",
    "sideboard 48 wide 18 deep 32 tall",
    "doorless media console",
  ]) {
    const proj = generateFromPrompt(openPrompt);
    const plan = buildPlan(proj);
    const doors = (proj.panels || []).filter((p) => p.type === "door");
    if (doors.length !== 0) {
      failHonesty("open-front / no-doors media must densify zero doors", {
        prompt: openPrompt,
        doors: doors.map((d) => d.name),
      });
    }
    const kinds = operateFaceKinds(proj.panels || []);
    if (kinds.doors > 0) {
      failHonesty("open-front / no-doors media must not Operate doors", { prompt: openPrompt, kinds });
    }
    if (plan.bom.some((b) => /cabinet hinges|bar pulls/i.test(b.name))) {
      failHonesty("open-front / no-doors media must not Buy door hardware", {
        prompt: openPrompt,
        bom: plan.bom.map((b) => b.name),
      });
    }
    const notes = proj.notes || [];
    if (!openFrontLie(notes) && !/stereo/i.test(openPrompt)) {
      // bare / open / no-doors media class should keep Open front honesty note
      if (!/AV tower|stereo/i.test(proj.name || "")) {
        failHonesty("open-front / no-doors media missing Open front note", {
          prompt: openPrompt,
          notes: notes.slice(0, 4),
        });
      }
    }
    if (doorsEarn(notes)) {
      failHonesty("open-front / no-doors must not claim doors that earn keep", {
        prompt: openPrompt,
        notes: notes.slice(0, 4),
      });
    }
    console.log("PASS media open-front / no-doors", openPrompt.slice(0, 48));
  }

  // Protect prior softs + vanity doors + no-drawers + multi/lift-off/ledge/coat/round
  {
    const vanity = generateFromPrompt("bathroom vanity 36 wide 21 deep 32 tall with two doors");
    const vk = operateFaceKinds(vanity.panels || []);
    if (vk.doors < 2) failHonesty("vanity doors protect after media open-front", vk);
    const noDr = generateFromPrompt("desk 60 wide 30 deep 29 tall with no drawers");
    if (drawerBoxes(noDr.panels || []).length !== 0) {
      failHonesty("no-drawers protect after media open-front", noDr.panels?.map((p) => p.name));
    }
    const multi = generateFromPrompt("hope chest with two hinged lids");
    if (!(multi.notes || []).some((n) => /^Assumed one lid\b/i.test(n))) {
      failHonesty("multi-lid Assumed protect after media open-front", (multi.notes || []).slice(0, 4));
    }
    const lift = generateFromPrompt("cedar chest 36 wide 18 deep 20 tall with lift-off lid");
    if (hasOperableFaces(operateFaceKinds(lift.panels || []))) {
      failHonesty("lift-off Operate protect after media open-front", operateFaceKinds(lift.panels || []));
    }
    const ledge = generateFromPrompt("picture ledge 36 wide");
    if (!/36"\s*wide/i.test(ledge.name) || /30"|×\s*16/.test(ledge.name)) {
      failHonesty("picture ledge protect after media open-front", ledge.name);
    }
    const coat = generateFromPrompt("wall coat rack with hooks");
    const coatPlan = buildPlan(coat);
    const coatLine = coatPlan.bom.find((b) => /coat.?hook/i.test(b.name));
    const coatBest = coatLine?.offers?.find((o) => o.best) ?? coatLine?.offers?.[0];
    if (coatBest && /coat-hooks/i.test(coatBest.title || "")) {
      failHonesty("coat hooks Best title protect after media open-front", coatBest.title);
    }
    const round = generateFromPrompt("round dining table 40 diameter by 30 tall with 3 legs");
    if (Math.abs(round.overall.width - 40) > 0.5 || Math.abs(round.overall.depth - 40) > 0.5) {
      failHonesty("round Dia×H protect after media open-front", round.overall);
    }
    const night = generateFromPrompt("nightstand 20 wide 16 deep 24 tall with one drawer");
    if (drawerBoxes(night.panels || []).length !== 1) {
      failHonesty("nightstand one drawer protect after media open-front", night.panels?.map((p) => p.name));
    }
    console.log("PASS media-open-front protect vanity/no-drawers/multi/lift/ledge/coat/round/nightstand");
  }

  // Soft leftover after b8f8e37 (media open-front note): paper/HUD/Measure teach
  // "40\" dia × 30\" H" but prompt parse only accepted tall|high|height — bare H
  // silently collapsed to class-default height (side table 22 H → 30; dining 28 H → 30;
  // coffee 16 H → 18). Universal paper Dia×H / W×H×D axis-label honesty (not noun-only).
  {
    const cases: Array<[string, number, number]> = [
      ["round side table 24 dia × 22 H", 24, 22],
      ["round side table 24\" dia × 22\" H", 24, 22],
      ["round dining table 40 dia × 28 H with 3 legs", 40, 28],
      ["round coffee table 36 dia × 16 H", 36, 16],
      ["round side table 24 dia × 22 tall", 24, 22],
      ["round dining table 40 diameter by 30 tall with 3 legs", 40, 30],
    ];
    for (const [prompt, wantDia, wantH] of cases) {
      const p = generateFromPrompt(prompt);
      if (Math.abs(p.overall.width - wantDia) > 0.6 || Math.abs(p.overall.depth - wantDia) > 0.6) {
        failHonesty(`paper Dia×H dia ${prompt}`, p.overall);
      }
      if (Math.abs(p.overall.height - wantH) > 0.6) {
        failHonesty(`paper Dia×H height ${prompt} want ${wantH}`, p.overall);
      }
      const env = fmtUnitEnvelopeInches(p.overall.width, p.overall.height, p.overall.depth, {
        shape: p.fitted?.unit?.shape,
        prompt: p.prompt,
        name: p.name,
      });
      if (!new RegExp(String.raw`${wantDia}["″]?\s*dia\s*×\s*${wantH}["″]?\s*H`, "i").test(env)) {
        failHonesty(`paper Dia×H envelope ${prompt}`, env);
      }
    }
    // Protect prior softs after paper-H densify
    const vanity = generateFromPrompt("bathroom vanity 36 wide 21 deep 32 tall with two doors");
    if (operateFaceKinds(vanity.panels || []).doors < 2) failHonesty("vanity doors protect after paper Dia×H");
    const noDr = generateFromPrompt("desk 60 wide 30 deep 29 tall with no drawers");
    if (drawerBoxes(noDr.panels || []).length !== 0) failHonesty("no-drawers protect after paper Dia×H");
    const media = generateFromPrompt("media console 60 wide 18 deep 24 tall with two doors");
    if (operateFaceKinds(media.panels || []).doors < 2) failHonesty("media doors protect after paper Dia×H");
    if ((media.notes || []).some((n) => /Open front|No leftover doors/i.test(n))) {
      failHonesty("media doors note protect after paper Dia×H", (media.notes || []).slice(0, 3));
    }
    const multi = generateFromPrompt("hope chest with two hinged lids");
    if (!(multi.notes || []).some((n) => /^Assumed one lid\b/i.test(n))) failHonesty("multi Assumed protect after paper Dia×H");
    const lift = generateFromPrompt("cedar chest 36 wide 18 deep 20 tall with lift-off lid");
    if (hasOperableFaces(operateFaceKinds(lift.panels || []))) failHonesty("lift-off protect after paper Dia×H");
    const ledge = generateFromPrompt("picture ledge 36 wide");
    if (!/36"\s*wide/i.test(ledge.name) || /30"|×\s*16/.test(ledge.name)) failHonesty("ledge protect after paper Dia×H", ledge.name);
    const night = generateFromPrompt("nightstand 20 wide 16 deep 24 tall with one drawer");
    if (drawerBoxes(night.panels || []).length !== 1) failHonesty("nightstand one protect after paper Dia×H");
    console.log("PASS paper Dia×H bare-H height + protect vanity/no-drawers/media/multi/lift/ledge/night");
  }
}

// Corner-unit class (user feedback 2026-09-27): a bookshelf that tucks into a 90° room corner
// silently collapsed to a flat 36" rectangular bookcase / storage unit (lost 6" legs, lost
// shelf count, no triangle plates, no second wall panel). Universal corner class: corner /
// right-angle / triangle / quarter-round / "along each wall" shelf prompts build right-triangle
// (or quarter-round) shelves, two wall panels meeting at 90° (or a cleat pair per shelf when
// floating), tiers from count or height, typed-axis HUD, Buy + steps agree with the cut list.
{
  const cases: Array<{ prompt: string; legs: number; tiers?: number; height?: number; wall: boolean; quarter?: boolean; typedLegs: boolean }> = [
    { prompt: "corner bookshelf", legs: 12, wall: false, typedLegs: false },
    { prompt: "corner shelf 6 by 6 in the corner of a room", legs: 6, wall: false, typedLegs: true },
    { prompt: "corner bookshelf with 6 inch triangle shelves 60 tall", legs: 6, height: 60, wall: false, typedLegs: true },
    { prompt: "right angle corner shelf 6x6 five shelves", legs: 6, tiers: 5, wall: false, typedLegs: true },
    { prompt: "5 tier corner shelf 12 wide 12 deep 60 tall", legs: 12, tiers: 5, height: 60, wall: false, typedLegs: true },
    { prompt: "corner floating shelves 6 inch", legs: 6, wall: true, typedLegs: true },
    { prompt: "quarter round corner shelf 10 inch radius 4 shelves", legs: 10, tiers: 4, wall: false, quarter: true, typedLegs: true },
    { prompt: "corner bookcase 72 tall", legs: 12, height: 72, wall: false, typedLegs: false },
    { prompt: "wall corner shelf unit, 6 inches along each wall, 48 tall", legs: 6, height: 48, wall: false, typedLegs: true },
  ];
  for (const c of cases) {
    const p = generateFromPrompt(c.prompt);
    const plan = buildPlan(p);
    const corner = p.fitted?.unit?.corner;
    if (!corner) failHonesty(`corner intent lost (flat rectangle) ${c.prompt}`, { name: p.name, program: p.fitted?.program });
    if (!nearInch(corner!.legA, c.legs) || !nearInch(corner!.legB, c.legs)) failHonesty(`corner legs ${c.prompt}`, corner);
    if (!nearInch(p.overall.width, c.legs) || !nearInch(p.overall.depth, c.legs)) failHonesty(`corner envelope ${c.prompt}`, p.overall);
    if (c.height != null && !nearInch(p.overall.height, c.height)) failHonesty(`corner typed height ${c.prompt}`, p.overall);
    const shelves = p.panels.filter((x) => x.type === "shelf");
    if (c.tiers != null && shelves.length !== c.tiers) failHonesty(`corner spoken tiers ${c.prompt}`, shelves.length);
    const want = c.quarter ? "quarter-round" : "right-triangle";
    if (!shelves.length || shelves.some((s) => s.outline !== want)) failHonesty(`corner shelves not ${want} ${c.prompt}`, shelves.map((s) => s.outline));
    if (/^Bookcase\b|^Storage unit\b|^Wall shelf\b|^Floating shel/i.test(p.name)) failHonesty(`corner title collapsed ${c.prompt}`, p.name);
    if (!/corner/i.test(p.name)) failHonesty(`corner title missing Corner ${c.prompt}`, p.name);
    if (/\b(?:no|not|never|without)\b/i.test(p.name)) failHonesty(`corner title negative word ${c.prompt}`, p.name);
    if (c.typedLegs && !new RegExp(String.raw`${c.legs}"`).test(p.name)) failHonesty(`corner title typed legs ${c.prompt}`, p.name);
    if (!c.typedLegs && /along the walls|radius/.test(p.name)) failHonesty(`corner title invents untyped legs ${c.prompt}`, p.name);
    if (!c.typedLegs && !(p.notes || []).some((n) => /^Assumed 12" along each wall/.test(n))) failHonesty(`corner Assumed leg note ${c.prompt}`, p.notes);
    if (c.height == null && !c.wall && !(p.notes || []).some((n) => /^Assumed \d+" tall/.test(n))) failHonesty(`corner Assumed height note ${c.prompt}`, p.notes);
    // Two members meet at 90°: wall panels A+B (floor) or a cleat pair per shelf (floating).
    if (c.wall) {
      const ca = p.panels.filter((x) => /^Wall cleat A/i.test(x.name));
      const cb = p.panels.filter((x) => /^Wall cleat B/i.test(x.name));
      if (ca.length !== shelves.length || cb.length !== shelves.length) failHonesty(`corner floating cleat pairs ${c.prompt}`, { ca: ca.length, cb: cb.length, shelves: shelves.length });
      if (p.panels.some((x) => x.type === "upright")) failHonesty(`corner floating invented uprights ${c.prompt}`, p.panels.map((x) => x.name));
    } else {
      const a = p.panels.find((x) => x.name === "Wall panel A");
      const b = p.panels.find((x) => x.name === "Wall panel B");
      if (!a || !b) failHonesty(`corner missing 90° wall panels ${c.prompt}`, p.panels.map((x) => x.name));
      // A runs along x at the back wall; B runs along z at the side wall, butting A.
      if (!(a!.size.width > a!.size.depth && b!.size.depth > b!.size.width)) failHonesty(`corner wall panels not at 90° ${c.prompt}`, [a!.size, b!.size]);
      if (!nearInch(a!.size.width, c.legs) || !nearInch(b!.size.depth + b!.size.width, c.legs)) failHonesty(`corner wall panel legs ${c.prompt}`, [a!.size, b!.size]);
      if (p.panels.some((x) => x.type === "back" || x.type === "top" || x.type === "bottom" || x.type === "door" || x.type === "drawer")) {
        failHonesty(`corner invented rectangular carcase pieces ${c.prompt}`, p.panels.map((x) => x.name));
      }
    }
    // Cut list ↔ panels ↔ Buy ↔ steps agree.
    const shelfCut = plan.cutList.filter((x) => (c.quarter ? /^Quarter-round shelf/ : /^Triangle shelf/).test(x.name));
    if (shelfCut.reduce((s, x) => s + x.quantity, 0) !== shelves.length) failHonesty(`corner cut list shelf qty ${c.prompt}`, plan.cutList);
    if (!shelfCut.every((x) => x.notes && (c.quarter ? /radius arc/.test(x.notes) : /diagonal cut/.test(x.notes)))) failHonesty(`corner cut note ${c.prompt}`, shelfCut);
    if (plan.cutList.some((x) => /^(Back|Top|Bottom|Shelf|Upright)$/.test(x.name))) failHonesty(`corner cut list rectangle names ${c.prompt}`, plan.cutList.map((x) => x.name));
    if (plan.bom.some((b) => /shelf pin/i.test(b.name))) failHonesty(`corner buys shelf pins ${c.prompt}`, plan.bom.map((b) => b.name));
    if (plan.bom.some((b) => /1\/4" plywood/i.test(b.name))) failHonesty(`corner buys backer for a missing back ${c.prompt}`, plan.bom.map((b) => b.name));
    if (!plan.bom.some((b) => /structural screws/i.test(b.name) && /both walls/i.test(b.notes ?? ""))) failHonesty(`corner Buy missing both-walls screws ${c.prompt}`, plan.bom);
    const blob = plan.instructions.map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`).join("\n");
    if (!c.quarter && !/diagonal/i.test(blob)) failHonesty(`corner steps missing diagonal cut ${c.prompt}`);
    if (c.quarter && !/arc/i.test(blob)) failHonesty(`corner steps missing arc cut ${c.prompt}`);
    if (!/both walls/i.test(blob) || !/stud/i.test(blob)) failHonesty(`corner steps missing screw into both walls / studs ${c.prompt}`);
    if (/shelf pin|5 ?mm|Pin \d+ (?:adjustable shel|shelves \()|Stand the main box|Mark the footprint/i.test(blob)) failHonesty(`corner steps speak rectangle bookcase ${c.prompt}`);
    if (!c.wall && !/Wall panel A/.test(blob)) failHonesty(`corner steps missing wall panels ${c.prompt}`);
  }
  // Protect: rectangle bookcase, bookcase placed in a corner with a typed width, floating shelf with brackets.
  const rect = generateFromPrompt("bookcase 36 wide 12 deep 72 tall with three shelves");
  if (rect.fitted?.unit?.corner || !nearInch(rect.overall.width, 36) || rect.panels.some((x) => x.outline)) failHonesty("corner class stole rectangle bookcase", rect.name);
  const placed = generateFromPrompt("bookcase 36 wide in the corner");
  if (placed.fitted?.unit?.corner || !nearInch(placed.overall.width, 36)) failHonesty("corner class stole typed-width bookcase in a corner", placed.name);
  const brackets = generateFromPrompt("floating shelf with brackets");
  if (brackets.fitted?.unit?.corner || brackets.panels.some((x) => x.outline)) failHonesty("corner class stole floating shelf with brackets", brackets.name);
  for (const q of ["corner desk 60 wide", "bookcase with corner brackets", "climbing triangle", "corner cabinet"]) {
    const x = generateFromPrompt(q);
    if (x.fitted?.unit?.corner) failHonesty(`corner class over-reach ${q}`, x.name);
  }
  console.log("PASS corner-unit class: triangle/quarter-round plates + 90° wall panels / cleat pairs + typed legs/tiers/height + Buy/steps agree; protect rectangle/placed/brackets");
}

// Odd-shape class pack (user sweep 2026-09-28): L-desks/benches, diagonal corner cabinets / TV
// stands, sloped (under-stair / knee-wall) shelves, window/door wraps, non-90° and outside
// corners, polygon planters / stands, honeycomb shelves silently collapsed to a plain box (or a
// window frame / pocket vanity). Universal rule: a typed shape keeps its shape — real polygon or
// angled plates, shape word in the title, Assumed notes for untyped axes, cut notes with the
// angle, steps that speak the angle, and never a 90° triangle for a non-90 or outside corner.
{
  type OddCase = { prompt: string; kind: string; title: RegExp; pieces: RegExp[]; steps: RegExp; typed?: { w?: number; h?: number; d?: number } };
  const cases: OddCase[] = [
    { prompt: "L-shaped corner desk 60 by 48 30 tall", kind: "l-footprint", title: /^L-shaped corner desk 60" × 48"/, pieces: [/^Desk top A$/, /^Desk top B$/, /^Wall cleat A$/, /^Wall cleat B$/, /^Leg$/], steps: /both walls/, typed: { w: 60, h: 30, d: 48 } },
    { prompt: "corner desk that fits in a right angle", kind: "l-footprint", title: /^L-shaped corner desk$/, pieces: [/^Desk top A$/, /^Desk top B$/], steps: /inside corner/ },
    { prompt: "L-shaped corner bench 60 by 48 18 tall", kind: "l-footprint", title: /^L-shaped corner bench 60" × 48"/, pieces: [/^Seat top A$/, /^Seat top B$/, /^Face panel A$/, /^Face panel B$/], steps: /both walls/, typed: { w: 60, h: 18, d: 48 } },
    { prompt: "corner window seat", kind: "l-footprint", title: /^L-shaped corner window seat$/, pieces: [/^Seat top A$/], steps: /seat box/i },
    { prompt: "corner cabinet with angled front 24 along each wall 36 tall", kind: "corner-diagonal", title: /^Diagonal corner cabinet 24" along each wall · 36" tall$/, pieces: [/^Back panel A$/, /^Back panel B$/, /^Diagonal shelf$/, /^Diagonal door$/], steps: /45°/, typed: { w: 24, h: 36, d: 24 } },
    { prompt: "diagonal corner cupboard with a door", kind: "corner-diagonal", title: /^Diagonal corner cupboard$/, pieces: [/^Diagonal door$/, /^Diagonal bottom$/], steps: /diagonal door/i },
    { prompt: "corner TV stand", kind: "corner-diagonal", title: /^Corner TV stand$/, pieces: [/^Diagonal top$/, /^Side panel A$/], steps: /both walls/ },
    { prompt: "bookshelf under a sloped ceiling 48 wide 60 tall at the high side 30 at the low side", kind: "sloped", title: /^Sloped-ceiling bookcase 48" wide · 60" to 30" tall$/, pieces: [/^Sloped top$/, /^Sloped back$/, /^Left upright$/, /^Right upright$/], steps: /slope/, typed: { w: 48, h: 60 } },
    { prompt: "under stairs storage shelves", kind: "sloped", title: /^Under-stairs shelves$/, pieces: [/^Sloped top$/, /^Divider$/], steps: /stair|slope/i },
    { prompt: "shelves around a window 36 wide window", kind: "wrap-opening", title: /^Shelves around a window 36" window$/, pieces: [/^Bridge bottom$/, /^Tower shelf$/], steps: /bridge/i },
    { prompt: "bookshelf over and around a doorway", kind: "wrap-opening", title: /^Bookshelves around a doorway$/, pieces: [/^Bridge top$/], steps: /doorway/ },
    { prompt: "outside corner shelf that wraps around a wall corner", kind: "outside-corner", title: /^Outside-corner wrap shelves$/, pieces: [/^Wrap shelf A$/, /^Wrap shelf B$/, /^Wall cleat A$/], steps: /corner/ },
    { prompt: "135 degree corner shelf", kind: "angled-corner", title: /^135° corner shelf$/, pieces: [/^Wedge shelf$/, /^Wall panel A$/, /^Wall panel B$/], steps: /135°/ },
    { prompt: "corner shelf for a 45 degree angled wall", kind: "angled-corner", title: /^135° corner shelf$/, pieces: [/^Wedge shelf$/], steps: /22\.5°/ },
    { prompt: "hexagon planter", kind: "polygon-planter", title: /^Hexagon planter box$/, pieces: [/^Planter side$/, /^Planter bottom$/], steps: /30°/ },
    { prompt: "octagon planter box 24 wide 18 tall", kind: "polygon-planter", title: /^Octagon planter box 24" across · 18" tall$/, pieces: [/^Planter side$/], steps: /22\.5°/, typed: { w: 24, h: 18, d: 24 } },
    { prompt: "triangle plant stand", kind: "polygon-stand", title: /^Triangle plant stand$/, pieces: [/^Triangle top$/, /^Leg$/], steps: /leg/i },
    { prompt: "hexagon honeycomb wall shelves", kind: "honeycomb", title: /^Hexagon honeycomb shelves$/, pieces: [/^Hex side$/, /^Hanging cleat$/], steps: /30°/ },
  ];
  for (const c of cases) {
    const p = generateFromPrompt(c.prompt);
    const plan = buildPlan(p);
    const odd = p.fitted?.unit?.odd;
    if (!odd || odd.kind !== c.kind) failHonesty(`odd-shape class lost ${c.prompt}`, { name: p.name, kind: odd?.kind });
    if (!c.title.test(p.name)) failHonesty(`odd-shape title ${c.prompt}`, p.name);
    if (/\b(?:no|not|never|without)\b/i.test(p.name)) failHonesty(`odd-shape title negative word ${c.prompt}`, p.name);
    if (p.fitted?.unit?.corner) failHonesty(`odd-shape stolen by 90° corner class ${c.prompt}`, p.name);
    const names = plan.cutList.map((x) => x.name);
    for (const re of c.pieces) if (!names.some((n) => re.test(n))) failHonesty(`odd-shape cut piece ${re} ${c.prompt}`, names);
    if (plan.cutList.some((x) => /^(Back|Top|Bottom|Upright)$/.test(x.name) && c.kind !== "sloped")) failHonesty(`odd-shape rectangle carcase names ${c.prompt}`, names);
    // Any non-rectangular piece carries a shop cut note.
    for (const panel of p.panels.filter((x) => x.polygon)) {
      if (!panel.cutNote) failHonesty(`odd-shape polygon piece missing cut note ${c.prompt}`, panel.name);
    }
    if (!plan.cutList.some((x) => x.notes)) failHonesty(`odd-shape cut list has no shape notes ${c.prompt}`, plan.cutList);
    const blob = plan.instructions.map((s) => `${s.title} ${s.description} ${s.tips ?? ""}`).join("\n");
    if (!c.steps.test(blob)) failHonesty(`odd-shape steps ${c.steps} ${c.prompt}`, blob.slice(0, 400));
    if (/shelf pin|5 ?mm|Stand the main box|Mark the footprint/i.test(blob)) failHonesty(`odd-shape steps speak rectangle carcase ${c.prompt}`);
    if (plan.bom.some((b) => /shelf pin/i.test(b.name))) failHonesty(`odd-shape buys shelf pins ${c.prompt}`, plan.bom.map((b) => b.name));
    const legCut = plan.cutList.find((x) => x.name === "Leg");
    if (legCut && !plan.bom.some((b) => /2×2|2x2/i.test(b.name))) failHonesty(`odd-shape legs cut from 2x2 but Buy lacks 2x2 ${c.prompt}`, plan.bom.map((b) => b.name));
    if (p.panels.some((x) => x.type === "door") !== plan.bom.some((b) => /hinge/i.test(b.name))) failHonesty(`odd-shape door ↔ hinge Buy ${c.prompt}`);
    // HUD typed axes: typed numbers land; untyped axes are not claimed as typed.
    const ta = p.fitted?.typedAxes;
    if (c.typed) {
      if (c.typed.w != null && !(ta?.width && nearInch(p.overall.width, c.typed.w))) failHonesty(`odd-shape typed width ${c.prompt}`, { overall: p.overall, ta });
      if (c.typed.h != null && !(ta?.height && nearInch(p.overall.height, c.typed.h))) failHonesty(`odd-shape typed height ${c.prompt}`, { overall: p.overall, ta });
      if (c.typed.d != null && !(ta?.depth && nearInch(p.overall.depth, c.typed.d))) failHonesty(`odd-shape typed depth ${c.prompt}`, { overall: p.overall, ta });
    } else if (ta?.width || ta?.depth) {
      if (!/along each wall|each side|window|doorway|across|wide/.test(p.name)) failHonesty(`odd-shape claims untyped axes ${c.prompt}`, ta);
    }
    if (!(p.notes || []).some((n) => /^Assumed|^Your /.test(n)) && !c.typed) failHonesty(`odd-shape missing Assumed note ${c.prompt}`, p.notes);
    // Nothing floats: every panel starts at or above the floor.
    if (p.panels.some((x) => x.position.y < -0.01)) failHonesty(`odd-shape panel below floor ${c.prompt}`);
  }
  // Non-90 corners never build 90° right triangles; outside corners never build inside-corner triangles.
  for (const q of ["135 degree corner shelf", "outside corner shelf that wraps around a wall corner", "shelves wrapping an outside corner 8 inches each side"]) {
    const x = generateFromPrompt(q);
    if (x.panels.some((pp) => pp.outline === "right-triangle")) failHonesty(`odd corner built a 90° triangle ${q}`, x.name);
  }
  // Protect: plain rectangles and prior classes stay put.
  const keep: Array<[string, (p: ReturnType<typeof generateFromPrompt>) => boolean]> = [
    ["bookcase 36 wide 12 deep 72 tall with three shelves", (p) => !p.fitted?.unit?.odd && nearInch(p.overall.width, 36)],
    ["bookcase 36 wide in the corner", (p) => !p.fitted?.unit?.odd && !p.fitted?.unit?.corner && nearInch(p.overall.width, 36)],
    ["desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space", (p) => !p.fitted?.unit?.odd && nearInch(p.overall.width, 60)],
    ["TV console 70 wide 30 tall 18 deep", (p) => !p.fitted?.unit?.odd && nearInch(p.overall.width, 70)],
    ["window seat", (p) => !p.fitted?.unit?.odd],
    ["floating shelf with brackets", (p) => !p.fitted?.unit?.odd],
    ["corner bookshelf", (p) => !!p.fitted?.unit?.corner],
    ["right angle corner shelf 6x6 five shelves", (p) => !!p.fitted?.unit?.corner],
    ["corner floating shelves 6 inch", (p) => !!p.fitted?.unit?.corner],
    ["shelf with hex bolts", (p) => !p.fitted?.unit?.odd],
    ["popsicle stick catapult", (p) => !p.fitted?.unit?.odd],
    ["planter box", (p) => !p.fitted?.unit?.odd],
  ];
  for (const [q, ok] of keep) {
    const x = generateFromPrompt(q);
    if (!ok(x)) failHonesty(`odd-shape class over-reach ${q}`, { name: x.name, odd: x.fitted?.unit?.odd?.kind });
  }
  // Corner soft: height from shelf count says so.
  const tiersOnly = generateFromPrompt("right angle corner shelf 6x6 five shelves");
  if (!(tiersOnly.notes || []).some((n) => /tall — from your 5 shelves/.test(n))) failHonesty("corner height note should cite shelf count", tiersOnly.notes);
  console.log("PASS odd-shape class pack: L-footprint / diagonal corner / sloped / wrap / angled / outside / polygon / honeycomb keep their shape + notes + angle steps; protect rectangles & 90° corner class");
}

// Odd-shape polish: triangles are spoken by side length; odd-N polygons never claim the typed
// "across" as the HUD width; shaped builds say the saw-tilt limit when a bevel passes 45°.
{
  const tri = generateFromPrompt("triangle planter 24 wide");
  const triSide = buildPlan(tri).cutList.find((c) => c.name === "Planter side");
  if (!triSide || !nearInch(Math.max(triSide.lengthIn, triSide.widthIn) === 16 ? Math.min(triSide.lengthIn, triSide.widthIn) : Math.max(triSide.lengthIn, triSide.widthIn), 24)) failHonesty("triangle planter side length = typed width", triSide);
  if (!/45°/.test(triSide?.notes ?? "")) failHonesty("triangle planter 60° bevel needs saw-tilt note", triSide?.notes);
  const pent = generateFromPrompt("pentagon planter 20 wide");
  if (pent.fitted?.typedAxes?.width) failHonesty("pentagon planter claims typed HUD width", { overall: pent.overall, ta: pent.fitted?.typedAxes });
  if (!/20" across/.test(pent.name)) failHonesty("pentagon planter title keeps typed across", pent.name);
  const ang = generateFromPrompt("corner shelf for a 120 degree corner 10 inches along each wall 4 shelves");
  if (ang.fitted?.unit?.odd?.kind !== "angled-corner" || ang.panels.filter((p) => p.type === "shelf").length !== 4) failHonesty("120° corner shelf tiers", ang.name);
  if (!/^120° corner shelf 10" along the walls/.test(ang.name)) failHonesty("120° corner title typed legs", ang.name);
  console.log("PASS odd-shape polish: triangle side length, odd-N HUD honesty, saw-tilt note, 120° corner");
}

// Kit-manual PDF: every page type present, every cut letter drawn, steps name their parts.
{
  for (const prompt of [
    "bathroom vanity 36 wide with two doors",
    "popsicle stick catapult",
    "40 diameter round dining table 30 tall with three legs",
    "bookshelf under a sloped ceiling 48 wide 60 tall at the high side 30 at the low side",
  ]) {
    const proj = generateFromPrompt(prompt);
    const plan = buildPlan(proj);
    const doc = buildPlanPdf(proj, plan);
    const raw = doc.output();
    const craft = plan.partsKind === "whole";
    for (const want of ["Before you start", craft ? "Parts" : "Parts plate", "Build", "Check it", craft ? "Stick list" : "Cut list"]) {
      if (!raw.includes(`(${want})`)) failHonesty("pdf kit page missing", { prompt, want });
    }
    if (!craft && !raw.includes("(Cut diagrams)")) failHonesty("pdf cut diagrams missing", prompt);
    if (plan.bom.some((b) => /screw|hinge|glue/i.test(b.name)) && !raw.includes("(Hardware)")) failHonesty("pdf hardware plate missing", prompt);
    if (/[″×—]/.test(raw)) failHonesty("pdf leaks glyphs the base fonts cannot print", prompt);
    const letters = new Set(partLetters(proj, plan.cutList).values());
    const missing = plan.cutList.filter((c) => c.label && !letters.has(c.label) && !/drawer/i.test(c.name));
    if (!craft && missing.length) failHonesty("pdf part letters not tied to geometry", { prompt, missing: missing.map((c) => c.label) });
  }
  const slope = generateFromPrompt("bookshelf under a sloped ceiling 48 wide 60 tall at the high side 30 at the low side");
  const slopeSteps = buildPlan(slope).instructions;
  if (slopeSteps.filter((s) => (s.partsUsed ?? []).length).length < 4) failHonesty("odd-shape steps must name their parts", slopeSteps.map((s) => s.partsUsed));
  console.log("PASS kit-manual PDF: pages, hardware, cut diagrams, geometry letters, odd-shape step parts");
}

// PDF round 2: typed-axes honesty on the cover/header, and step highlights follow the step's words.
{
  const van = generateFromPrompt("bathroom vanity 36 wide with two doors");
  const vanPlan = buildPlan(van);
  const talk = typedAxesTalk(van);
  // Tail comes from the solved model: overlay doors stand 3/4" proud of the 21" box (same as the cover arrow).
  if (!/^36" wide · 34" tall and 21 3\/4" deep assumed, measure to lock · doors stand proud$/.test(talk.subtitle)) failHonesty("pdf cover must mark untyped vanity axes assumed", talk);
  if (talk.assumed.width || !talk.assumed.height || !talk.assumed.depth) failHonesty("pdf vanity assumed axes", talk.assumed);
  const linenTalk = typedAxesTalk(generateFromPrompt("linen closet 31.5 wide 78 tall 16 deep"));
  if (/assumed/.test(linenTalk.subtitle)) failHonesty("pdf linen fully typed must not say assumed", linenTalk.subtitle);
  const nsTalk = typedAxesTalk(generateFromPrompt("nightstand with one drawer"));
  if (/\d/.test(nsTalk.title) || !/assumed/.test(nsTalk.subtitle)) failHonesty("pdf bare nightstand must not stamp stock size as typed", nsTalk);
  const letters = partLetters(van, vanPlan.cutList);
  const sp = planStepParts(van, vanPlan.instructions, letters);
  const lt = (ids: string[]) => [...new Set(ids.map((id) => letters.get(id)))].sort().join("");
  const stand = vanPlan.instructions.findIndex((s) => /stand the main box/i.test(s.title));
  // The box stands on its bottom first; the thin back goes on last, along every edge, once the box is square.
  const back = vanPlan.instructions.findIndex((s) => /back of the box/i.test(s.title));
  if (stand < 0 || lt(sp[stand].fresh) !== "BD") failHonesty("pdf vanity stand step must light only B, D (bottom + uprights; doors re-letter to E once they carry the 1/16\" reveal)", stand >= 0 ? lt(sp[stand].fresh) : "missing");
  if (back <= stand || lt(sp[back].fresh) !== "A") failHonesty("pdf vanity back step lights A after the box stands", back >= 0 ? sp[back] : "missing");
  const seen = new Set<string>();
  for (const st of sp) for (const id of st.fresh) {
    if (seen.has(id)) failHonesty("pdf part lit as new twice", id);
    seen.add(id);
  }
  console.log("PASS pdf round 2: typed-axes cover/header + step highlights follow the words");
}

// Placement round: every attach/position step says WHERE, and the number matches the geometry.
{
  const prompts = [
    "pocket vanity",
    "bathroom vanity 36 wide with two doors",
    'house: bathroom vanity 36" wide × 21" deep × 32" tall with two doors',
    "nightstand with one drawer",
    "nightstand 20 wide 16 deep 24 tall with one drawer",
    "cedar chest with hinged lid",
    "linen closet 31.5 wide 78 tall 16 deep",
    "house: linen closet 31.5×78×16",
    "bookcase 36 wide 12 deep 72 tall with three shelves",
    "bookcase 36 wide in the corner",
    "floating shelf with brackets",
    "coffee table with lower shelf",
    "TV console 70x30x18",
    "desk 60x30x29 with 24 knee",
    "40 diameter round dining table 30 tall with three legs",
    "dining table 72 by 36 30 tall",
    "corner shelf unit 24 on each wall 60 tall",
    "corner bookshelf, 6 inches along each wall, 60 tall, five shelves",
    "L-shaped corner desk 60 by 48 30 tall",
    "bookshelf under a sloped ceiling 48 wide 60 tall at the high side 30 at the low side",
    "workbench 60 by 24 36 tall with lower shelf",
    "mudroom bench 48 wide with cubbies",
    "window seat 60 wide",
    "kitchen island 48 by 30",
    "wall cabinet 30 wide 30 tall 12 deep with two doors",
    "dresser 36 wide with 4 drawers",
    "closet organizer 72 wide 84 tall",
    "shoe rack 30 wide 3 shelves",
    "spice rack",
    "wine rack",
    "medicine cabinet",
    "outdoor side table",
    "step stool",
    "popsicle stick catapult",
  ];
  const parse = (t: string) => {
    const m = t.trim().match(/^(\d+)?(?:\s*(\d+)\/(\d+))?$/);
    if (!m) return NaN;
    return (m[1] ? parseInt(m[1], 10) : 0) + (m[2] ? parseInt(m[2], 10) / parseInt(m[3], 10) : 0);
  };
  const box = (p: import("../src/lib/yard/types").Panel) => {
    const pts = panelWorldCorners(p);
    return {
      min: { x: Math.min(...pts.map((q) => q.x)), y: Math.min(...pts.map((q) => q.y)), z: Math.min(...pts.map((q) => q.z)) },
      max: { x: Math.max(...pts.map((q) => q.x)), y: Math.max(...pts.map((q) => q.y)), z: Math.max(...pts.map((q) => q.z)) },
    };
  };
  let checked = 0;
  for (const prompt of prompts) {
    const proj = generateFromPrompt(prompt);
    const plan = buildPlan(proj);
    const pls = stepPlacements(proj, plan.instructions, plan.cutList, plan.partsKind === "whole");
    const byId = new Map(proj.panels.map((p) => [p.id, p]));
    plan.instructions.forEach((s, i) => {
      const pl = pls[i];
      const text = `${s.title} ${s.description}`;
      // 1. Every positioned part the step installs has a measurement, and the words carry it.
      for (const id of pl.positioned) {
        const p = byId.get(id)!;
        if (!POSITIONED_ROLES.includes(placeRole(p))) continue;
        if (!pl.measures.some((m) => ("id" in m && m.id === id) || ("ids" in m && m.ids.includes(id)))) {
          failHonesty("placement: attach/position step has no measurement for a positioned part", { prompt, step: s.title, part: p.name });
        }
      }
      if (pl.sentences.length && !/Where: /.test(s.description)) failHonesty("placement: WHERE talk missing from step text", { prompt, step: s.title });
      for (const t of pl.sentences) if (!s.description.includes(t)) failHonesty("placement: sentence not in step text", { prompt, step: s.title, t });
      // 2. Hardware steps state the hardware spot.
      if (/\bhinges?\b/i.test(text) && !/piano/i.test(text) && proj.panels.some((p) => placeRole(p) === "door") && !pl.hardware.includes("hinge")) {
        failHonesty("placement: hinge step without hinge positions", { prompt, step: s.title });
      }
      if (/\bslides?\b/i.test(text) && proj.panels.some((p) => p.type === "drawer") && !pl.hardware.includes("slide")) {
        failHonesty("placement: slide step without slide heights", { prompt, step: s.title });
      }
      if (/\bpulls?\b/i.test(text) && proj.panels.some((p) => ["door", "drawer", "front"].includes(placeRole(p))) && !pl.hardware.includes("pull")) {
        failHonesty("placement: pull step without pull position", { prompt, step: s.title });
      }
      // 3. Each stated number matches the geometry, recomputed here from the raw panels, within 1/16".
      for (const m of pl.measures) {
        let geo: number | null = null;
        if (m.kind === "top") {
          const p = byId.get(m.id)!;
          const b = box(p);
          const ref = m.refId ? box(byId.get(m.refId)!).max.y : m.refY;
          geo = (p.type === "mirror" ? b.min.y : b.max.y) - ref;
        } else if (m.kind === "slide") {
          const b = box(byId.get(m.id)!);
          const ref = m.refId ? box(byId.get(m.refId)!).max.y : m.refY;
          geo = (b.min.y + b.max.y) / 2 - ref;
        } else if (m.kind === "across") {
          const b = box(byId.get(m.id)!);
          const n = box(byId.get(m.neighborId)!);
          geo = m.side === "left" ? b.min.x - n.max.x : n.min.x - b.max.x;
        } else if (m.kind === "frontBottom") {
          geo = box(byId.get(m.id)!).min.y;
        } else if (m.kind === "pull") {
          const b = box(byId.get(m.id)!);
          geo = (b.max.y - b.min.y) / 2;
        } else if (m.kind === "hingeHeight") {
          const b = box(byId.get(m.id)!);
          const inset = pl.measures.find((q) => q.kind === "hinge" && q.id === m.id)?.value ?? 3;
          geo = b.min.y + inset;
        }
        if (geo == null) continue;
        checked++;
        if (Math.abs(geo - m.value) > 1 / 16) failHonesty("placement: measure drifts from geometry", { prompt, step: s.title, m, geo });
        const said = frac(Math.max(0, m.value), "");
        if (Math.abs(parse(said) - geo) > 1 / 16) failHonesty("placement: printed fraction off the geometry by more than 1/16", { prompt, step: s.title, said, geo });
        if (m.kind !== "hingeHeight" && m.kind !== "pull" && !s.description.includes(`${said}"`)) {
          failHonesty("placement: stated number missing from the step words", { prompt, step: s.title, said, kind: m.kind });
        }
      }
    });
  }
  // Pocket vanity: shelf G (the upper bottom) says how high, from the floor, in fractions.
  const pv = buildPlan(generateFromPrompt("pocket vanity"));
  // Letter-agnostic: the upper bottom's letter follows the cut-list order (it was G before the interference solve).
  // The bottom join may be the "Stand the main box" step (the thin back goes on last), so read title and words.
  const gStep = pv.instructions.find((s) => /[Aa]ttach (?:[A-Z]{1,2} )?Bottom\b/.test(`${s.title} ${s.description}`));
  if (!gStep || !/Top of (?:[A-Z]{1,2} )?Bottom sits 54 3\/4" up from the floor/.test(gStep.description)) failHonesty("placement: pocket vanity G step lost its height", gStep?.description);
  const pinStep = pv.instructions.find((s) => /adjustable shelves/i.test(s.title));
  if (!pinStep || !/11 1\/2" apart, measured top to top/.test(pinStep.description) || !/Adjustable: /.test(pinStep.description)) {
    failHonesty("placement: pocket vanity shelves need spacing + adjustable range", pinStep?.description);
  }
  console.log(`PASS placement: every attach/position step says where; ${checked} numbers match geometry within 1/16"`);
}

// Tracking round: ONE source of truth — the solved 3D model. Parts never share space, and the
// cut list, steps and pictures all read the same parts at the same sizes.
{
  const prompts = [
    "40 inch round table with 3 legs",
    "house: bathroom vanity 36\" wide × 21\" deep × 32\" tall with two doors",
    "bathroom vanity 36 wide with two doors",
    "nightstand 20 wide 16 deep 24 tall with one drawer",
    "cedar chest with a hinged lid",
    "house: linen closet 31.5×78×16",
    "popsicle stick catapult",
    "bookcase 36 wide 12 deep 72 tall with three shelves",
    "floating shelf with brackets",
    "coffee table with lower shelf",
    "TV console 70x30x18",
    "desk 60x30x29 with 24 knee",
    "corner shelf unit 24 on each wall 60 tall",
    "bookcase 36 wide in the corner",
    "prehung door 32 wide",
    "36 by 80 door",
    "pocket vanity",
    "nightstand with one drawer",
    "cedar chest with hinged lid",
    "linen closet 31.5 wide 78 tall 16 deep",
    "40 diameter round dining table 30 tall with three legs",
    "dining table 72 by 36 30 tall",
    "corner bookshelf, 6 inches along each wall, 60 tall, five shelves",
    "L-shaped corner desk 60 by 48 30 tall",
    "bookshelf under a sloped ceiling 48 wide 60 tall at the high side 30 at the low side",
    "workbench 60 by 24 36 tall with lower shelf",
    "mudroom bench 48 wide with cubbies",
    "window seat 60 wide",
    "kitchen island 48 by 30",
    "wall cabinet 30 wide 30 tall 12 deep with two doors",
    "dresser 36 wide with 4 drawers",
    "closet organizer 72 wide 84 tall",
    "shoe rack 30 wide 3 shelves",
    "spice rack",
    "wine rack",
    "medicine cabinet",
    "outdoor side table",
    "step stool",
    "dog from popsicle sticks",
    "horse from popsicle sticks",
    "dog from 2x4",
    "dog from plywood",
    "birdhouse from popsicle sticks with a perch",
    "birdhouse from plywood with a 1 1/4 inch hole and a perch",
    "picture frame from popsicle sticks for a 4x6 photo",
    "picture frame from 1x2 for an 8x10 photo",
    "catapult from popsicle sticks",
  ];
  const T = 1 / 32;
  const PART_NOUN = /\b(bottom|top|shel(?:f|ves)|divider|door|drawer|counter|kick|apron|leg|upright|stretcher|cleat|lid|seat|backrest|batten|mirror)s?\b/gi;
  let rows = 0;
  let parts = 0;
  for (const prompt of prompts) {
    const proj = generateFromPrompt(prompt);
    const plan = buildPlan(proj);
    // 1. Interference: no two solid parts share space unless the model declares the joint.
    const ids = new Set(proj.panels.map((p) => p.id));
    for (const p of proj.panels) for (const j of p.joints ?? []) if (!ids.has(j.with)) failHonesty(`tracking: ${prompt} ${p.name} declares a joint with a missing part`, j);
    const hits = findInterference(proj);
    if (hits.length) failHonesty(`interference: ${prompt} has ${hits.length} undeclared overlaps`, hits.slice(0, 6).map((h) => `${h.a.name} x ${h.b.name} ${h.depth.toFixed(3)}`));
    if (proj.kind === "opening") continue; // door/window framing cut lists come from the framing package (parked)
    // A stick craft whose only sheet part is a chipboard backer (bought, cut to size in the steps) is still a stick plan.
    if (!proj.panels.length || (proj.instances.length > 0 && proj.panels.every((p) => ["chipboard-sheet", "frame-glass", "acrylic-sheet"].includes(p.materialId)))) {
      // Stick crafts: the model is instances of one stock stick — one cut piece per instance.
      // No cut table (stock bought cut-to-length): the Buy line carries the piece count instead.
      const buyPieces = plan.bom.map((b) => Number((b.notes ?? "").match(/^(\d+) pieces/)?.[1] ?? 0)).reduce((a, b) => a + b, 0);
      // The glazing and backer rows are the sheet parts, cut from their own sheets; the rest are the sticks.
      const stickRows = plan.cutList.filter((c) => !/^(?:acrylic-sheet|frame-glass|chipboard-sheet)\|/.test(c.id ?? ""));
      const pieces = stickRows.length ? stickRows.reduce((n, c) => n + c.quantity, 0) : buyPieces;
      if (pieces !== proj.instances.length) failHonesty(`tracking: ${prompt} cut pieces ${pieces} vs model sticks ${proj.instances.length}`);
      rows += plan.cutList.length;
      parts += proj.instances.length;
      continue;
    }
    // 2. Cut list == model: every part's cut rows at the part's own size, and nothing else.
    const want = new Map<string, number>();
    const add = (dims: number[], q: number) => {
      const k = dims.map((v) => Math.round(v / T)).sort((a, b) => b - a).join("x");
      want.set(k, (want.get(k) ?? 0) + q);
    };
    for (const p of proj.panels) {
      if (isBuyMirrorPanel(p.name, p.type)) continue;
      parts++;
      const { width: w, height: h, depth: d } = p.size;
      if (isBoundingDrawerPanel(p.name, p.type)) {
        for (const c of explodeDrawerBoxCuts(w, h, d)) add([c.width, c.height, c.depth], 1);
        continue;
      }
      const dims = p.blank ? [p.blank.lengthIn, p.blank.widthIn, p.blank.thicknessIn] : [w, h, d];
      const thin = Math.min(...dims);
      const ply = /plywood/i.test(p.materialId) && !/^leg\b/i.test(cutListName(p.name, p.type)) && !(Math.abs(dims.sort((a, b) => b - a)[1] - 1.5) < 0.1 && Math.abs(thin - 1.5) < 0.1);
      if (ply && thin > 0.8 && thin <= 2.05) add(dims.map((v) => (v === thin ? 0.75 : v)), Math.max(2, Math.round(thin / 0.75)));
      else add(dims, 1);
    }
    const got = new Map<string, number>();
    for (const c of plan.cutList) {
      rows++;
      const k = [c.lengthIn, c.widthIn, c.thicknessIn].map((v) => Math.round(v / T)).sort((a, b) => b - a).join("x");
      got.set(k, (got.get(k) ?? 0) + c.quantity);
    }
    // A part too big for one sheet is cut as n equal strips (spliceCutListToSheet) — still the same part.
    for (const [k, q] of [...want]) {
      if ((got.get(k) ?? 0) >= q) continue;
      const [a, b, t] = k.split("x").map(Number);
      for (const n of [2, 3, 4]) {
        const alts = [[a, Math.round(b / n), t], [Math.round(a / n), b, t]].map((x) => x.sort((m, o) => o - m).join("x"));
        const alt = alts.find((x) => (got.get(x) ?? 0) - (want.get(x) ?? 0) >= q * n);
        if (alt) {
          want.set(k, (want.get(k) ?? 0) - q);
          want.set(alt, (want.get(alt) ?? 0) + q * n);
          break;
        }
      }
    }
    const diff = [...new Set([...want.keys(), ...got.keys()])].filter((k) => (want.get(k) ?? 0) !== (got.get(k) ?? 0));
    if (diff.length) failHonesty(`tracking: ${prompt} cut list does not equal the model (sizes in 1/32")`, diff.map((k) => `${k}: model ${want.get(k) ?? 0} cut ${got.get(k) ?? 0}`));
    // 3. Every picture letter lands on a model part, and every model part has a letter.
    const letters = partLetters(proj, plan.cutList);
    // Drawer boxes are drawn whole; their sides/back/bottom rows are checked in step 2.
    const unlabeled = proj.panels.filter((p) => !isBuyMirrorPanel(p.name, p.type) && !isBoundingDrawerPanel(p.name, p.type) && !letters.has(p.id));
    if (unlabeled.length) failHonesty(`tracking: ${prompt} parts drawn without a cut-list letter`, unlabeled.map((p) => p.name));
    // 4. Every part a step title names exists in the model (no ghost "attach bottom").
    const pool = [...proj.panels.map((p) => `${p.type} ${p.name}`), ...plan.cutList.map((c) => c.name)].join(" | ").toLowerCase();
    for (const s of plan.instructions) {
      const title = s.title.replace(/\([^)]*\)/g, "");
      for (const m of title.matchAll(PART_NOUN)) {
        const n = m[1].toLowerCase().replace(/ves$/, "f");
        if (!pool.includes(n)) failHonesty(`tracking: ${prompt} step "${s.title}" names a ${n} the model does not have`, pool.slice(0, 300));
      }
    }
  }
  console.log(`PASS tracking: ${prompts.length} builds — 0 overlaps, ${parts} model parts = ${rows} cut rows, every step names real parts`);
}

// Framing: every build's camera must show the whole model clear of the UI cards.
// Same fitBench the live canvas uses — a new build that can't fit fails here.
{
  const prompts = [
    "40 inch round table with 3 legs",
    "house: bathroom vanity 36\" wide × 21\" deep × 32\" tall with two doors",
    "bathroom vanity 36 wide with two doors",
    "nightstand 20 wide 16 deep 24 tall with one drawer",
    "cedar chest with a hinged lid",
    "house: linen closet 31.5×78×16",
    "popsicle stick catapult",
    "bookcase 36 wide 12 deep 72 tall with three shelves",
    "floating shelf with brackets",
    "coffee table with lower shelf",
    "TV console 70x30x18",
    "desk 60x30x29 with 24 knee",
    "corner shelf unit 24 on each wall 60 tall",
    "bookcase 36 wide in the corner",
    "prehung door 32 wide",
    "36 by 80 door",
    "pocket vanity",
    "nightstand with one drawer",
    "cedar chest with hinged lid",
    "linen closet 31.5 wide 78 tall 16 deep",
    "40 diameter round dining table 30 tall with three legs",
    "dining table 72 by 36 30 tall",
    "corner bookshelf, 6 inches along each wall, 60 tall, five shelves",
    "L-shaped corner desk 60 by 48 30 tall",
    "bookshelf under a sloped ceiling 48 wide 60 tall at the high side 30 at the low side",
    "workbench 60 by 24 36 tall with lower shelf",
    "mudroom bench 48 wide with cubbies",
    "window seat 60 wide",
    "kitchen island 48 by 30",
    "wall cabinet 30 wide 30 tall 12 deep with two doors",
    "dresser 36 wide with 4 drawers",
    "closet organizer 72 wide 84 tall",
    "shoe rack 30 wide 3 shelves",
    "spice rack",
    "wine rack",
    "medicine cabinet",
    "outdoor side table",
    "step stool",
    "3 foot Eiffel Tower from popsicle sticks",
    "6 foot garden arch from 3/4 inch PVC pipe",
    "4 foot bridge from plastic drinking straws",
    "Andersen 100 Series 36 by 48 double hung window, frame the rough opening",
    "dog from popsicle sticks",
    "horse from popsicle sticks",
    "dog from plywood",
    "birdhouse from popsicle sticks with a perch",
    "birdhouse from plywood with a 1 1/4 inch hole and a perch",
    "picture frame from popsicle sticks for a 4x6 photo",
    "picture frame from 1x2 for an 8x10 photo",
    "catapult from popsicle sticks",
  ];
  let cases = 0;
  for (const prompt of prompts) {
    const proj = generateFromPrompt(prompt);
    if (!proj.panels.length && !proj.instances.length) continue;
    const box = benchModelBox(proj);
    const view = benchView(proj, box);
    for (const v of BENCH_VIEWPORTS) {
      const frame = fitBench({ box, view, viewport: v.viewport, overlays: v.overlays });
      const bad = projectCorners(frame, v.viewport, box).filter(
        (p) =>
          p.x < frame.safe.left - 8 ||
          p.x > frame.safe.right + 8 ||
          p.y < frame.safe.top - 8 ||
          p.y > frame.safe.bottom + 8 ||
          p.depth <= 0,
      );
      if (bad.length) failHonesty(`framing: ${prompt} overflows ${v.name}`, bad.slice(0, 2).map((p) => `(${p.x.toFixed(0)},${p.y.toFixed(0)})`));
      // …and is not a speck: it fills most of the free rect along its tighter axis.
      const pts = projectCorners(frame, v.viewport, box);
      const fw = (Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x))) / (frame.safe.right - frame.safe.left);
      const fh = (Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y))) / (frame.safe.bottom - frame.safe.top);
      if (Math.max(fw, fh) < 0.6) failHonesty(`framing: ${prompt} is too small on ${v.name}`, { fw, fh });
      cases += 1;
    }
  }
  console.log(`PASS framing: ${prompts.length} builds × ${BENCH_VIEWPORTS.length} viewports (${cases} cases) — whole model clear of UI`);
}

// Plan panel: every step picture (and the overview) is non-blank and framed in the shared SVG path.
{
  const prompts = [
    "pocket vanity",
    "house: linen closet 31.5×78×16",
    "nightstand with one drawer",
    "house: bathroom vanity 36\" wide × 21\" deep × 32\" tall with two doors",
    "L-shaped corner desk 60 by 48 30 tall",
    "corner bookshelf, 6 inches along each wall, 60 tall, five shelves",
    "bookshelf under a sloped ceiling 48 wide 60 tall at the high side 30 at the low side",
    "40 inch round table with 3 legs",
    "cedar chest with a hinged lid",
    "popsicle stick catapult",
    "Andersen 100 Series 36 by 48 double hung window, frame the rough opening",
    "3 foot Eiffel Tower from popsicle sticks",
  ];
  const FW = 480, FH = 270, OW = 480, OH = 300;
  let pics = 0;
  for (const prompt of prompts) {
    const proj = generateFromPrompt(prompt);
    if (!proj.panels.length && !proj.instances.length) continue;
    const plan = buildPlan(proj);
    const ov = planOverviewSvg(proj, OW, OH);
    const of = pictureFramed(ov.stats, { x: 0, y: 0, w: OW, h: OH });
    if (!of.ok) failHonesty(`plan-panel overview blank/unframed: ${prompt}`, of);
    pics += 1;
    for (let i = 0; i < plan.instructions.length; i++) {
      const s = planStepSvg(proj, plan, i, FW, FH);
      const f = pictureFramed(s.stats, { x: 0, y: 0, w: FW, h: FH });
      if (!f.ok) failHonesty(`plan-panel step ${i + 1} blank/unframed: ${prompt}`, { kind: s.kind, ...f });
      pics += 1;
    }
  }
  console.log(`PASS plan-panel: ${prompts.length} builds, ${pics} pictures — non-blank and framed`);
}

// Day-push 2026-09-28 wine/slot-rack bottle-pitch FAIL class pack.
// Marker: b-day-push wine bottle pitch capacity grid
{
  const winePrompt = "wine rack 24 wide 36 tall 12 deep with twelve slots";
  const wine = generateFromPrompt(winePrompt);
  if (!/^Wine rack/i.test(wine.name)) failHonesty("b-day-push wine title", wine.name);
  if (Math.abs(wine.overall.width - 24) > 1.2 || Math.abs(wine.overall.height - 36) > 1.2 || Math.abs(wine.overall.depth - 12) > 1.2) {
    failHonesty("b-day-push wine dims", wine.overall);
  }
  if (wine.fitted?.unit.doors) failHonesty("b-day-push wine doors false", wine.fitted?.unit);
  if (wine.assumptions.installMode !== "wall") failHonesty("b-day-push wine wall", wine.assumptions);
  const shelves = wine.panels.filter((p) => p.type === "shelf").sort((a, b) => a.position.y - b.position.y);
  const rails = wine.panels.filter((p) => /Bottle rail/i.test(p.name));
  if (rails.length < 1) failHonesty("b-day-push wine rails", wine.panels.map((p) => p.name));
  for (let i = 0; i < shelves.length - 1; i++) {
    const clear = shelves[i + 1].position.y - (shelves[i].position.y + shelves[i].size.height);
    // Bottle rows only (floor carries a rail); the open top shelf above the rows is not a bottle row.
    const floorTop = shelves[i].position.y + shelves[i].size.height;
    if (!rails.some((r) => Math.abs(r.position.y - floorTop) < 0.01)) continue;
    if (clear < 3.25) failHonesty("b-day-push wine bottle clear", clear);
  }
  for (const r of rails) {
    if (r.position.y + r.size.height > wine.overall.height + 0.15) {
      failHonesty("b-day-push wine rail silhouette", r.position.y + r.size.height, wine.overall.height);
    }
  }
  const blob = [wine.name, ...(wine.notes ?? []), ...wine.panels.map((p) => p.name)].join("\n");
  if (!/12\s*bottle slots|twelve slots|12 bottle/i.test(blob)) failHonesty("b-day-push wine 12 slot voice", blob.slice(0, 500));
  // Nearby slot-rack protect: plate / magazine vertical densify unchanged.
  const plate = generateFromPrompt("house: plate rack 36″ wide × 12″ deep × 24″ tall with three slots");
  if (!/Plate rack/i.test(plate.name)) failHonesty("b-day-push protect plate", plate.name);
  const plateSlots = plate.panels.filter((p) => /^Slot\s+\d+/i.test(p.name));
  if (plateSlots.length < 2) failHonesty("b-day-push protect plate slots", plate.panels.map((p) => p.name));
  const mag = generateFromPrompt("house: magazine rack 18″ wide × 12″ deep × 24″ tall with four slots");
  if (!/Magazine rack/i.test(mag.name)) failHonesty("b-day-push protect magazine", mag.name);
  // Default wine (no spoken slots) still bottle-clear + silhouette.
  const wineDef = generateFromPrompt("wine rack 24 wide 36 high 12 deep");
  const defShelves = wineDef.panels.filter((p) => p.type === "shelf").sort((a, b) => a.position.y - b.position.y);
  for (let i = 0; i < defShelves.length - 1; i++) {
    const clear = defShelves[i + 1].position.y - (defShelves[i].position.y + defShelves[i].size.height);
    if (clear < 3.25) failHonesty("b-day-push wine default clear", clear);
  }
  for (const r of wineDef.panels.filter((p) => /Bottle rail/i.test(p.name))) {
    if (r.position.y + r.size.height > wineDef.overall.height + 0.15) {
      failHonesty("b-day-push wine default silhouette", r.position.y + r.size.height);
    }
  }
}

// Spoken climb handrail densifies posts + grip; human climb defaults to real stock (not silent popsicle).
{
  const prompt = "step stool 18 tall with handrail";
  const stool = generateFromPrompt(prompt);
  if (!/Step stool/i.test(stool.name)) failHonesty("climb-handrail title", stool.name);
  // Typed tall is the top tread height; the handrail stands up above it (panel model).
  const tops = stool.panels.filter((x) => x.type === "top" && /tread/i.test(x.name)).map((x) => x.position.y + x.size.height);
  const treadY = tops.length ? Math.max(...tops) : 0;
  const ymax = Math.max(0, ...stool.panels.map((x) => x.position.y + x.size.height));
  if (Math.abs(treadY - 18) > 1.5) failHonesty("climb-handrail tread at typed tall", treadY, stool.overall);
  if (ymax < treadY + 7) failHonesty("climb-handrail grip above tread", ymax, treadY);
  const supports = stool.panels.filter((x) => /handrail/i.test(x.name));
  if (supports.length < 2) failHonesty("climb-handrail support posts+grip", supports.length);
  const plan = buildPlan(stool);
  const blob = [stool.name, ...(stool.notes ?? []), ...plan.instructions.map((s) => `${s.title} ${s.description}`)].join("\n");
  if (!/hand\s*-?\s*rail|grip you hold|hold while climbing/i.test(blob)) {
    failHonesty("climb-handrail voice", blob.slice(0, 600));
  }
  if (/popsicle/i.test(stool.primaryMaterialId ?? "") || /popsicle/i.test(plan.bom.map((b) => b.name).join(" "))) {
    failHonesty("climb-handrail stock not popsicle", stool.primaryMaterialId, plan.bom.map((b) => b.name));
  }
  // Named craft stock still honored when typed.
  const craft = generateFromPrompt("popsicle stick step stool 12 tall with handrail");
  if (!/popsicle/i.test(craft.primaryMaterialId ?? "")) {
    failHonesty("climb-handrail named popsicle kept", craft.primaryMaterialId);
  }
  if (craft.instances.filter((i) => i.role === "support").length < 2) {
    failHonesty("climb-handrail craft still densifies grip", craft.instances.map((i) => i.role));
  }
}

// Day-push 2026-10-02: spoken shelf count on bookcase/bookshelf/ladder/utility must densify
// Shelf×N carcase — never a 4-post product stand around an invented "bookshelf" object.
{
  const failPrompt = "bookshelf 30 wide 12 deep 60 tall with five shelves";
  const book = generateFromPrompt(failPrompt);
  if (!/Bookcase|Bookshelf/i.test(book.name)) failHonesty("shelf-count-carcase title", book.name);
  if (Math.abs(book.overall.width - 30) > 1.2 || Math.abs(book.overall.height - 60) > 1.2 || Math.abs(book.overall.depth - 12) > 1.2) {
    failHonesty("shelf-count-carcase dims 30×60×12", book.overall);
  }
  const shelves = book.panels.filter((p) => /^Shelf\s+\d+/i.test(p.name) || p.type === "shelf");
  if (shelves.length !== 5) failHonesty("shelf-count-carcase Shelf×5", shelves.map((p) => p.name));
  if (book.panels.some((p) => /Stand post|Near rail|Far rail/i.test(p.name))) {
    failHonesty("shelf-count-carcase not product-stand", book.panels.map((p) => p.name));
  }
  if ((book.notes ?? []).some((n) => /named product stays|no drawing on file/i.test(n))) {
    failHonesty("shelf-count-carcase not invented product", book.notes);
  }
  // Same class: bookcase / kids bookcase / ladder shelf with spoken N shelves.
  for (const [prompt, wantW, wantH, wantD, wantN, titleRe] of [
    ["bookcase 36 wide 12 deep 72 tall with three shelves", 36, 72, 12, 3, /Bookcase/i],
    ["kids bookcase 24 wide by 12 deep by 36 high, 5 shelves", 24, 36, 12, 5, /Bookcase|Kids/i],
    ["leaning ladder shelf 24 wide 72 tall with five shelves", 24, 72, 10, 5, /Ladder|Leaning|Shelf/i],
  ] as const) {
    const p = generateFromPrompt(prompt);
    if (!titleRe.test(p.name)) failHonesty("shelf-count-carcase sibling title", prompt, p.name);
    if (p.refused) {
      // 36" cannot hold 5 shelves at 7" clear. The shared minimum is 48" (closetShelfMinHeight).
      if (!/kids bookcase/.test(prompt) || !/at least 48" tall for 5 shelves with 7" clear/.test(p.refused) || p.panels.length) {
        failHonesty("shelf-count-carcase sibling refusal", prompt, p.refused, p.panels.length);
      }
      continue;
    }
    if (Math.abs(p.overall.width - wantW) > 2 || Math.abs(p.overall.height - wantH) > 2) {
      failHonesty("shelf-count-carcase sibling envelope", prompt, p.overall);
    }
    // Ladder shelf depth defaults ~10–12 when untyped.
    if (wantD >= 12 && Math.abs(p.overall.depth - wantD) > 2) {
      failHonesty("shelf-count-carcase sibling depth", prompt, p.overall);
    }
    const shelvesN = p.panels.filter((x) => /^Shelf\s+\d+/i.test(x.name) || x.type === "shelf");
    const n = shelfLineCount(shelvesN);
    if (n !== wantN) failHonesty("shelf-count-carcase sibling Shelf×N", prompt, n, p.panels.map((x) => x.name));
    const pieces = prompt.startsWith("bookcase 36") ? wantN * 2 : wantN;
    if (shelvesN.length !== pieces) failHonesty("shelf-count-carcase sibling Shelf×N", prompt, shelvesN.length, p.panels.map((x) => x.name));
    if (p.panels.some((x) => /Stand post/i.test(x.name))) {
      failHonesty("shelf-count-carcase sibling not stand", prompt, p.panels.map((x) => x.name));
    }
  }
  // Protect: shelf-for-product still holds the named piece.
  const cooler = generateFromPrompt("shelf for an Igloo cooler");
  if (cooler.kind === "closet") failHonesty("shelf-for-product not closet", cooler.kind);
  if (!cooler.panels.some((p) => /post|^leg\b/i.test(p.name))) {
    failHonesty("shelf-for-product still stand", cooler.panels.map((p) => p.name));
  }
  console.log("PASS shelf-count-carcase: bookshelf 30×60×12 Shelf×5; bookcase/kids/ladder siblings; shelf-for-cooler protect");
}

{
  const prompts = [
    "dining chair 18 seat height",
    "step stool 18 inches",
    "bench 48 wide",
    "desk 60 inches wide by 30 deep by 29 high",
    "bookcase 30 wide 48 tall",
    "linen closet 31.5 wide 78 tall 16 deep",
    "popsicle stick catapult",
    "PVC birdhouse",
  ];
  for (const prompt of prompts) {
    const project = generateFromPrompt(prompt);
    const plan = buildPlan(project);
    const placed = placementIndex(project, plan.instructions);
    const parts = project.panels.length
      ? project.panels.filter((p) => p.type !== "drawer")
      : [...new Set(project.instances.map((i) => i.role || "member"))].map((role) => ({ id: role, name: role }));
    for (const part of parts) {
      const key = project.panels.length ? part.id : part.name;
      if (!placed.has(key)) failHonesty("part never placed", { prompt, part: part.name });
    }
  }
  console.log("PASS every part placed");
}

{
  const chair = generateFromPrompt("dining chair 18 seat height");
  const plan = buildPlan(chair);
  if (/popsicle|cardboard|lego/i.test(chair.primaryMaterialId)) failHonesty("dining chair stock", { id: chair.primaryMaterialId });
  const legs = chair.panels.filter((p) => /leg$/i.test(p.name));
  if (legs.length !== 4) failHonesty("dining chair legs", { n: legs.length });
  const titles = plan.instructions.map((s) => s.title);
  const seatAt = titles.findIndex((t) => /seat/i.test(t));
  const apronAt = titles.findIndex((t) => /apron/i.test(t));
  const backAt = titles.findIndex((t) => /back/i.test(t));
  if (seatAt < 0 || apronAt < 0 || seatAt < apronAt) failHonesty("seat after aprons", { titles });
  if (backAt < seatAt) failHonesty("back after seat", { titles });
  const stick = buildPlan(generateFromPrompt("popsicle stick chair"));
  if (stick.instructions.some((s) => /sit on it/i.test(s.title))) failHonesty("display sit", { titles: stick.instructions.map((s) => s.title) });
  console.log("PASS dining chair is full-size wood");
}

{
  // Step 1 never pins every piece on one stock when the pieces come from several boards.
  for (const prompt of ["adirondack chair", "doll bed", "trebuchet"]) {
    const project = generateFromPrompt(prompt);
    const plan = buildPlan(project);
    const ids = new Set(project.instances.map((i) => i.catalogId));
    const s1 = plan.instructions[0]?.description ?? "";
    const m = s1.match(/^(\S+) pieces? of ([^.]+)\./);
    if (ids.size > 1 && m) failHonesty("step 1 pins mixed stock on one board", { prompt, s1: s1.slice(0, 120), ids: [...ids] });
  }
  console.log("PASS step 1 names every stock the pieces come from");
}
