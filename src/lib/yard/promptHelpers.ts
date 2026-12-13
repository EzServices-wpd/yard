import { UNIT_SIZES } from "./unitSizes";
import { lumberNominalRe, stockSizeSource, stockSizeToken } from "./stockToken";
import { stockScope } from "./partBoundStock";
import { checkParts } from "./partCeiling";
import { createId } from "@/lib/utils";
import { getCatalogItem } from "./catalog";
import { pricedBoardId } from "./pricedStock";
import { namedLumberDetectPhrases, promptNamesNamedLumber, bodyStockClauses, dropNegatedSpeciesSheets, speciesBesideSheet } from "./namedLumberSpecies";
import { stripHeldPurpose } from "./heldObjects";
import { toPrimitive } from "./geometry";
import { typedExtents } from "./honesty";
import { withoutCountGrid } from "./countGrid";
import { withHome } from "./assembly";
import { detectForm, hasPublishedProportions } from "./form";
import { classifyAnatomy } from "./anatomy";
import { figureIdentityLabel, isHamperHold, isMonitorHold, isFloorLampHold, isUmbrellaHold, isLauncherRamp, launcherRampLengthIn, detectWeekendMech, mediaHoldTipDeg, wantsMediaTipHold, wantsPotHold, potHoldDiameterIn, potHoldHeightIn, basketEnvelopeWhd, monitorEnvelopeIn, monitorRiseIn, lampEnvelopeIn, lampHeightIn, marbleDiameterIn, climbRiseRun, climbStepCount, isClimbStepStool, isClimbTriangle } from "./weekendFamily";
import type { CatalogItem, StructureKind, YardInstance, YardProject } from "./types";

export function parseSize(lower: string): { height: number; width: number; depth: number } {
  let height = 24;
  let width = 24;
  let depth = 24;

  const isBridge = /bridge|span|viaduct|overpass|trestle(?!\s+(?:table|bench|desk))|golden gate|brooklyn/.test(lower);
  const isArch = /arch|arbor|arbour|pergola|gateway|portal/.test(lower);
  const dimText = stripLumberStock(lower).replace(/[″″]/g, '"').replace(/[–—]/g, "-");

  const ftTall = dimText.match(/(\d+(?:\.\d+)?)\s*-?\s*(?:ft|foot|feet)\s*(?:tall|high|height|tower)\b/);
  const inTall = dimText.match(/(\d+(?:\.\d+)?)\s*-?\s*(?:in|inch|inches)\s*(?:tall|high)\b/);
  // Apostrophe feet: 6' and 6'8". Not 6'' (inches). Lumber is already stripped.
  const ftInPair = dimText.match(/(\d+(?:\.\d+)?)\s*'\s*(\d{1,2})(?!\d)/);
  const ftMark = ftInPair ? null : dimText.match(/(\d+(?:\.\d+)?)\s*'(?!')/);
  const ftAny = dimText.match(/(\d+(?:\.\d+)?)\s*-?\s*(?:ft|foot|feet)\b/);
  const inAny = dimText.match(/(\d+(?:\.\d+)?)\s*-?\s*(?:in|inch|inches)\b/);
  const feetInches = ftInPair
    ? parseFloat(ftInPair[1]) * 12 + parseFloat(ftInPair[2])
    : ftMark
      ? parseFloat(ftMark[1]) * 12
      : ftAny
        ? parseFloat(ftAny[1]) * 12
        : null;

  const feetArePlan = /(?:ft|foot|feet)\s*(?:wide|width|deep|depth|long|length)\b/.test(dimText);
  if (ftTall) height = parseFloat(ftTall[1]) * 12;
  else if (inTall) height = parseFloat(inTall[1]);
  else if (feetInches != null && isBridge) width = feetInches;
  else if (inAny && isBridge && !/wide|width|deep|depth/.test(dimText)) width = parseFloat(inAny[1]);
  else if (feetInches != null && !feetArePlan) height = feetInches;
  else if (inAny) {
    const after = dimText.slice((inAny.index ?? 0) + inAny[0].length, (inAny.index ?? 0) + inAny[0].length + 18);
    // "60 inches wide" is width, not a 60" tall frame.
    if (!/^\s*(?:wide|width|deep|depth|long|length)\b/.test(after)) height = parseFloat(inAny[1]);
  }

  const pair = withoutCountGrid(dimText).match(
    /(\d+(?:\.\d+)?)\s*(?:x|by|×)\s*(\d+(?:\.\d+)?)(?:\s*(?:x|by|×)\s*(\d+(?:\.\d+)?))?/,
  );
  if (pair && !isLumberPair(parseFloat(pair[1]), parseFloat(pair[2]), pair[3] ? parseFloat(pair[3]) : undefined)) {
    width = parseFloat(pair[1]);
    height = parseFloat(pair[2]);
    if (pair[3]) depth = parseFloat(pair[3]);
  }

  const ftW = dimText.match(/(\d+(?:\.\d+)?)\s*(?:ft|foot|feet)\s*(?:wide|width|long|span)\b/);
  const inW = dimText.match(/(\d+(?:\.\d+)?)\s*(?:in|inch|inches)\s*(?:wide|width)\b/);
  if (ftW) width = parseFloat(ftW[1]) * 12;
  else if (inW) width = parseFloat(inW[1]);

  const ftD = dimText.match(/(\d+(?:\.\d+)?)\s*(?:ft|foot|feet)\s*(?:deep|depth)\b/);
  const inD = dimText.match(/(\d+(?:\.\d+)?)\s*(?:in|inch|inches)\s*(?:deep|depth)\b/);
  if (ftD) depth = parseFloat(ftD[1]) * 12;
  else if (inD) depth = parseFloat(inD[1]);

  const bareD = dimText.match(/(\d+(?:\.\d+)?)\s*["″']?\s*(?:deep|depth)\b/);
  const bareH = dimText.match(/(\d+(?:\.\d+)?)\s*["″']?\s*(?:tall|high|height)\b/);
  const bareW = dimText.match(/(\d+(?:\.\d+)?)\s*["″']?\s*(?:wide|width)\b/);
  if (bareD && !ftD && !inD) depth = parseFloat(bareD[1]) * ( /ft|foot|feet/.test(bareD[0]) ? 12 : 1);
  if (bareH && !ftTall && !inTall) height = parseFloat(bareH[1]) * ( /ft|foot|feet/.test(bareH[0]) ? 12 : 1);
  if (bareW && !ftW && !inW) width = parseFloat(bareW[1]) * ( /ft|foot|feet/.test(bareW[0]) ? 12 : 1);

  if (isArch && width === 24 && height === 24) {
    width = 48;
    height = 84;
    depth = 16;
  } else if (isArch && feetArePlan && height === 24) {
    // "4 feet wide" is the span, not a 4-foot-tall arch.
    height = 84;
    if (depth === 24) depth = 16;
  }
  if (isBridge && width === 24 && height === 24) {
    width = 96;
    height = 24;
    depth = 18;
  }

  // A sandbox / cold frame pair is the footprint, not a tower.
  if (/sandbox|cold\s*frame/.test(lower) && !/(?:tall|high|height)\b/.test(dimText)) {
    const box = dimText.match(
      /(\d+(?:\.\d+)?)\s*(ft|foot|feet|in|inch|inches)?\s*(?:x|by|×)\s*(\d+(?:\.\d+)?)\s*(ft|foot|feet|in|inch|inches)?/,
    );
    if (box) {
      const feetish = (u?: string) => !!u && /^f/.test(u);
      const mul = (n: string, u?: string, other?: string) =>
        parseFloat(n) * (feetish(u) || (!u && feetish(other)) ? 12 : 1);
      width = mul(box[1], box[2], box[4]);
      depth = mul(box[3], box[4], box[2]);
      height = /cold/.test(lower) ? 12 : 16;
    }
  }

  // Soft-launch / marble trough: typed run length is the envelope long axis.
  if (isLauncherRamp(lower)) {
    const rampLen = launcherRampLengthIn(lower);
    const marbleDia = marbleDiameterIn(lower);
    if (rampLen != null) {
      const long = Math.max(rampLen, 8);
      // Channel clear must leave the typed marble free — short axis ≥ marble + guides.
      const short = Math.max(3, marbleDia != null ? marbleDia * 4 + 1.5 : 0, Math.min(long * 0.55, 10));
      const rise = Math.max(2, Math.min(long * 0.45, 12));
      // Prefer depth as the run when width still defaulted.
      if (width === 24 && depth === 24 && height === 24) {
        depth = long;
        width = short;
        height = rise;
      } else {
        // Keep typed axes; force the longest horizontal to the run length.
        if (depth >= width) depth = long;
        else width = long;
        // "24 inch ramp" is the run, not the height.
        if (Math.abs(height - rampLen) < 0.05 && !/(?:tall|high)\b/.test(dimText)) height = rise;
      }
    }
  }


  // Media-hold tip stand: typed device/sheet/card/laptop size binds the envelope (e.g. 11" tablet, 13" open laptop, 4×6 card).
  if (detectWeekendMech(lower) === "media-hold" && wantsMediaTipHold(lower)) {
    const cardPair =
      dimText.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:card|print|photo|sheet)\b/) ||
      dimText.match(/\b(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\b(?=[^\n]{0,24}(?:print|photo|card|sheet|ledge))/);
    const tallM = dimText.match(/(\d+(?:\.\d+)?)\s*"?\s*(?:tall|high)\b/);
    const wideM = dimText.match(/(\d+(?:\.\d+)?)\s*"?\s*(?:wide|width)\b/);
    const device =
      dimText.match(/(\d+(?:\.\d+)?)\s*"?\s*(?:tablet|ipad|device|phone|laptop|sheet|print|photo|card)(?!\s*(?:°|deg))/) ||
      dimText.match(/(?:tablet|ipad|device|phone|laptop|sheet|print|photo|card)[^\d]{0,12}(\d+(?:\.\d+)?)(?!\d)(?!\s*(?:°|deg))/) ||
      dimText.match(/open\s+(\d+(?:\.\d+)?)\s*"?\s*laptop/);
    // Phone / lean: honor labeled tall × wide (e.g. 6" tall × 3" wide at 20° tip).
    if (tallM && wideM && /phone|charging\s*lean|(?:phone|tablet).{0,24}lean|lean.{0,24}phone/.test(dimText)) {
      const tip = mediaHoldTipDeg(lower) ?? 15;
      const rad = (tip * Math.PI) / 180;
      height = parseFloat(tallM[1]);
      width = parseFloat(wideM[1]);
      depth = Math.max(3, height * Math.sin(rad) + 1.5);
    } else if (cardPair) {
      const a = parseFloat(cardPair[1]);
      const b = parseFloat(cardPair[2]);
      // Recipe / photo cards read W×H of the face (4×6 → 6 wide × 4 tall landscape face).
      width = Math.max(a, b);
      height = Math.min(a, b);
      const tip = mediaHoldTipDeg(lower) ?? 15;
      const rad = (tip * Math.PI) / 180;
      depth = Math.max(3, height * Math.sin(rad) + 2);
    } else if (device) {
      const span = Math.max(parseFloat(device[1]), 4);
      const tip = mediaHoldTipDeg(lower) ?? 15;
      const rad = (tip * Math.PI) / 180;
      // Open laptop is landscape envelope; phones/tablets stay portrait unless marked landscape.
      if (/landscape|open\s+laptop|laptop/.test(dimText)) {
        width = span;
        height = Math.max(4, Math.min(span * 0.65, span));
      } else {
        height = span;
        width = Math.max(4, Math.min(span * 0.75, span));
      }
      depth = Math.max(3, span * Math.sin(rad) + 2);
    } else if (width === 24 && height === 24) {
      // No inch size — a phone / book, not a 24″ cube. A tip angle alone is not a size.
      const tip = mediaHoldTipDeg(lower) ?? 15;
      const rad = (tip * Math.PI) / 180;
      if (/phone/.test(dimText)) {
        height = 6;
        width = 3;
      } else if (/tablet|ipad|\bdevice\b/.test(dimText)) {
        height = 10;
        width = 7;
      } else if (/cookbook|recipe\s+book|open\s+book|\beasel\b|\bbook\b/.test(dimText)) {
        width = 12;
        height = 9;
      } else {
        height = 8;
        width = 6;
      }
      depth = Math.max(3, height * Math.sin(rad) + 1.5);
    }
    // Face already sized (16×20 art board). A leftover 24″ depth is the cube, not the lean.
    if (depth === 24 && (width !== 24 || height !== 24)) {
      const tip = mediaHoldTipDeg(lower) ?? 15;
      const rad = (tip * Math.PI) / 180;
      depth = Math.max(3, height * Math.sin(rad) + 1.5);
    }
  }

  // A typed axis is the finished outside on that axis. A held object's usual size
  // may fill only an axis that was not typed — never replace wide / tall / deep.
  const typedW = !!bareW;
  const typedH = !!bareH;
  const typedD = !!bareD;
  if (detectWeekendMech(lower) === "pot-hold" || wantsPotHold(lower)) {
    if (isMonitorHold(lower)) {
      const env = monitorEnvelopeIn(lower);
      const rise = monitorRiseIn(lower);
      if (env != null) {
        if (!typedW) width = env + 0.4;
        if (!typedD) depth = Math.max(8, Math.min(14, env * 0.45));
      } else if (rise != null && depth === 24 && !typedD) {
        // Rise-only riser: class-width deck, not a 24″ cube and not the rise stolen as width.
        depth = 10;
      }
      if (rise != null && !typedH) height = rise;
      else if (env != null && !typedH) height = Math.max(4, Math.min(8, env * 0.2));
    } else if (isFloorLampHold(lower)) {
      const env = lampEnvelopeIn(lower) ?? potHoldDiameterIn(lower);
      const h = lampHeightIn(lower);
      if (env != null) {
        const span = Math.max(env + 1.5, env, 6);
        if (!typedW) width = span;
        if (!typedD) depth = span;
      }
      if (h != null && !typedH) height = h;
    } else if (isUmbrellaHold(lower)) {
      const dia = potHoldDiameterIn(lower);
      const uh = potHoldHeightIn(lower);
      if (dia != null) {
        if (!typedW) width = dia;
        if (!typedD) depth = dia;
      } else if (!typedW && !typedD && width === 24 && depth === 24) {
        width = 10;
        depth = 10;
      }
      if (uh != null && !typedH) height = uh;
      else if (!typedH && (height === 24 || (dia != null && Math.abs(height - dia) < 0.2))) height = 22;
    } else {
    const basket = isHamperHold(lower) ? basketEnvelopeWhd(lower) : null;
    if (basket) {
      // Stand clears ~1" around the upright basket envelope.
      if (!typedW) width = basket.w + 2;
      if (!typedD) depth = basket.d + 2;
      if (!typedH) height = Math.max(basket.h + 2, basket.h, 14);
    } else {
      const dia = potHoldDiameterIn(lower);
      const potH = potHoldHeightIn(lower);
      if (dia != null || potH != null) {
        // A typed height is the stand, not the pot's diameter. Only a spoken diameter sizes the plan.
        const span = dia != null ? Math.max(dia + 1.5, dia, 4) : null;
        const figurine = /\bfigurines?\b/.test(lower);
        if (!typedW && span != null) width = span;
        if (!typedD) {
          if (span != null) depth = span;
          else if (typedW) depth = width;
          else if (depth === 24) depth = Math.max(width, 8);
        }
        if (!typedH) {
          if (potH != null) height = Math.max(potH + 1.25, potH);
          else if (figurine) height = Math.max(potH ?? dia ?? 4, (span ?? width) * 0.85);
          else height = Math.max(18, span ?? width);
        }
      }
    }
    }
  }

  // Climb / step stool: typed rise × run binds total envelope (steps × each tread).
  // Natural "7 inch rise 9 inch run" must not leave height stuck on the first inch token.
  if (detectWeekendMech(lower) === "climb") {
    const rr = climbRiseRun(lower);
    const steps = Math.max(1, climbStepCount(lower) || 1);
    if (rr != null) {
      height = rr.rise * steps;
      depth = rr.run * steps;
      if (width === 24) width = Math.max(12, Math.min(18, rr.run + 6));
    }
  }

  if (/(?:picture|photo|poster|art)\s*frame/.test(dimText) && depth === 24) depth = 1.5;
  if (/\btrellis\b/.test(lower) && depth === 24) depth = 2;
  // 4×6 / 5×7 / 8×10 on a photo frame is the mat, not lumber and not a 24″ cube.
  if (/(?:picture|photo)\s*frame|\bframe\b/.test(lower) && /photo|picture|print/.test(lower)) {
    const print = lower.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/);
    if (print) {
      const a = parseFloat(print[1]);
      const b = parseFloat(print[2]);
      const known =
        (a === 4 && b === 6) ||
        (a === 5 && b === 7) ||
        (a === 8 && b === 10) ||
        (a === 6 && b === 4) ||
        (a === 7 && b === 5) ||
        (a === 10 && b === 8);
      if (known) {
        width = Math.min(a, b) + 2;
        height = Math.max(a, b) + 2;
        depth = 0.5;
      }
    }
  }

  // A typed length is the finished long axis of every build, not only a bed or a doll.
  // Untyped axes stay in proportion and must not outgrow that length (a 24" cube default is a lie).
  const longM = dimText.match(/(\d+(?:\.\d+)?)\s*(?:ft|foot|feet|in|inch|inches|["″])?\s*long\b/);
  if (longM) {
    const raw = parseFloat(longM[1]);
    const feet = /(?:ft|foot|feet)\s*long\b/.test(dimText);
    const L = feet ? raw * 12 : raw;
    if (Number.isFinite(L) && L > 0) {
      const widthTyped = /(?:wide|width)\b/.test(dimText);
      const heightTyped = /(?:tall|high|height)\b/.test(dimText);
      const depthTyped = /(?:deep|depth)\b/.test(dimText);
      // Length fills the long axis that was not already typed (60 wide × 80 long stays 60 × 80).
      if (!widthTyped) width = L;
      else if (!depthTyped) depth = L;
      else if (!heightTyped) height = L;
      // Only the cube default is a lie. A shorter untyped axis (a bed's 24" rise) stays.
      // A typed length is the long axis only. An untyped axis still on the cube default
      // is not a copy of that length, even when the length itself is 24.
      const cubeCopy = (n: number) => Math.abs(n - 24) < 0.01 && Math.abs(L - 24) < 0.01;
      if (!heightTyped && (height > L || cubeCopy(height))) height = Math.max(2, Math.round(L * 0.45 * 16) / 16);
      if (!depthTyped && !widthTyped && (depth > L || cubeCopy(depth))) depth = Math.max(1.5, Math.round(L * 0.35 * 16) / 16);
    }
  }

  // A typed width is the finished outside of every build.
  // The 24" cube default must not outgrow that width. A shorter untyped axis stays.
  // An axis already set off the cube (a walk-through rise, a thin frame) stays too.
  // A typed length is not the cube. Shrinking an untyped axis must not erase it.
  const lengthSaid = /(\d+(?:\.\d+)?)\s*(?:ft|foot|feet|in|inch|inches|["″])?\s*long\b/.test(dimText);
  const widthTyped = !!(bareW || ftW || inW);
  if (widthTyped) {
    const W = ftW ? parseFloat(ftW[1]) * 12 : inW ? parseFloat(inW[1]) : parseFloat(bareW![1]) * (/ft|foot|feet/.test(bareW![0]) ? 12 : 1);
    const heightTyped = !!(bareH || ftTall || inTall);
    const depthTyped = !!(bareD || ftD || inD);
    if (Number.isFinite(W) && W > 0 && W < 24) {
      if (!heightTyped && !lengthSaid && Math.abs(height - 24) < 0.01) height = Math.max(2, Math.round(W * 16) / 16);
      if (!depthTyped && !lengthSaid && Math.abs(depth - 24) < 0.01) depth = Math.max(1.5, Math.round(W * 16) / 16);
    }
  }

  return { height, width, depth };
}

export function stripLumberStock(s: string): string {
  // Only eat lumber nominals (2x4, 2x4x8). Do not delete 36x48 windows / 60x30 desks.
  // Protect photo/print/card sizes (4x6 card, 5x7 print) — those are media envelopes, not lumber.
  const held: string[] = [];
  const masked = s.replace(
    /(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:card|print|photo|sheet)\b/gi,
    (m) => {
      const key = `__CARDSIZE${held.length}__`;
      held.push(m);
      return key;
    },
  );
  const stripped = masked.replace(lumberNominalRe("gi"), " ");
  return stripped.replace(/__CARDSIZE(\d+)__/g, (_, i) => held[Number(i)] ?? " ");
}

function isLumberPair(a: number, b: number, c?: number): boolean {
  const dims = [a, b, ...(c != null ? [c] : [])].sort((x, y) => x - y);
  if (dims.length === 2) {
    return (dims[0] <= 4 && dims[1] <= 12) || (dims[0] <= 2 && dims[1] <= 8);
  }
  return dims[0] <= 4 && dims[1] <= 12;
}

export function hasExplicitSize(prompt: string): boolean {
  const lower = prompt.toLowerCase();
  const dim = stripLumberStock(withoutCountGrid(lower));
  if (/\d+(?:\.\d+)?\s*-?\s*(?:ft|foot|feet|in|inch|inches)\s*(?:tall|high|wide|deep|long|span)/.test(lower)) return true;
  if (/\d+(?:\.\d+)?\s*-\s*(?:ft|foot|feet)\b/.test(lower)) return true;
  // Bare labeled dims — same cues parseSize already honors ("24 wide", "72 high", "16 deep", "60" wide").
  if (/\d+(?:\.\d+)?\s*["″']?\s*(?:wide|width|tall|high|height|deep|depth|long|length)\b/.test(dim)) return true;
  // Bare "6 foot ladder" / "3 foot tower" / "2 foot catapult" count as typed size.
  if (/\d+(?:\.\d+)?\s*-?\s*(?:ft|foot|feet|in|inch|inches)\b/.test(dim)) return true;
  if (/\d+(?:\.\d+)?\s*'(?!')/.test(dim)) return true;
  if (/\d+(?:\.\d+)?\s*["″]?\s*(?:popsicle\s+)?(?:ramp|run|trough)\b/.test(dim)) return true;
  if (/\d+(?:\.\d+)?\s*(?:in|inch|inches|["″])?\s*(?:pot|planter)\b/.test(dim)) return true;
  if (/(?:pot|planter)[^\d]{0,16}\d+(?:\.\d+)?\s*(?:in|inch|inches|["″])?\s*diameter/.test(dim)) return true;
  if (/\d+(?:\.\d+)?\s*(?:in|inch|inches|["″])?\s*diameter/.test(dim)) return true;
  if (/\d+(?:\.\d+)?\s*["″]?\s*(?:tall|high)\b/.test(dim) && /(?:pot|planter|stand)/.test(dim)) return true;
  if (/\d+(?:\.\d+)?\s*["″]?\s*(?:laptop|tablet|phone|device)\b/.test(dim)) return true;
  if (/open\s+\d+(?:\.\d+)?\s*["″]?\s*laptop/.test(dim)) return true;
  if (/\d+\s*°|\d+\s*deg(?:rees)?|\d+\s*tip/.test(dim) && /lean|stand|hold|laptop|easel/.test(dim)) return true;
  if (/\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?\s*(?:card|print|photo|sheet)\b/.test(dim)) return true;
  if (/[⅝⅜⅞¼½¾]|\d+\s*\/\s*\d+\s*["″]?\s*marble/.test(dim)) return true;
  if (/\d+(?:\.\d+)?\s*(?:x|by|×)\s*\d+/.test(dim)) return true;
  const pair = dim.match(/(\d+(?:\.\d+)?)\s*(?:x|by|×)\s*(\d+(?:\.\d+)?)/);
  if (pair && !isLumberPair(parseFloat(pair[1]), parseFloat(pair[2]))) return true;
  return false;
}

export function defaultSizeFor(
  kind: StructureKind,
  size: { height: number; width: number; depth: number },
  prompt: string,
): { height: number; width: number; depth: number } {
  const lower = prompt.toLowerCase();
  // Untyped climbing triangle / Pikler is a kid-scale A-frame, not an 8′ ladder.
  // A triangle that also names treads or rise×run stays a step stool (batch-31).
  if (isClimbTriangle(prompt) && climbStepCount(prompt) < 1 && climbRiseRun(lower) == null) {
    const dim = stripLumberStock(lower);
    const ftLen = dim.match(/(\d+(?:\.\d+)?)\s*(?:ft|foot|feet)\b/);
    const ftMark = dim.match(/(\d+(?:\.\d+)?)\s*'(?!')/);
    const heightWord =
      /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches)\s*(?:tall|high|height)\b/.test(dim) ||
      /\d+(?:\.\d+)?\s*["″']?\s*(?:tall|high|height)\b/.test(dim);
    const bareIn = dim.match(/(\d+(?:\.\d+)?)\s*(?:in|inch|inches)\b/);
    const heightTyped = !!(ftLen || ftMark || heightWord || bareIn);
    const widthTyped =
      /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches)\s*(?:wide|width)\b/.test(dim) ||
      /\d+(?:\.\d+)?\s*["″']?\s*(?:wide|width)\b/.test(dim);
    const depthTyped =
      /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches)\s*(?:deep|depth)\b/.test(dim) ||
      /\d+(?:\.\d+)?\s*["″']?\s*(?:deep|depth)\b/.test(dim);
    const H = heightTyped ? size.height : 36;
    return {
      width: widthTyped ? size.width : 22,
      height: H,
      depth: depthTyped ? size.depth : Math.round(Math.max(22, H * 0.9)),
    };
  }
  const explicit = hasExplicitSize(prompt);
  if (/\bslingshot\b/.test(lower) && !explicit) return { width: 5, height: 8, depth: 2 };
  const ftLen = stripLumberStock(lower).match(/(\d+(?:\.\d+)?)\s*(?:ft|foot|feet)\b/);
  const isTable = /table|desk|workbench|picnic/.test(lower);
  if (explicit && isTable && ftLen && !/tall|high|height/.test(lower)) {
    const span = parseFloat(ftLen[1]) * 12;
    return { width: span, height: 30, depth: Math.max(size.depth, 24) };
  }
  const ladderLike = kind === "ladder" || (kind === "frame" && /\bladder\b/.test(lower));
  if (explicit && ladderLike && ftLen && !/wide|deep/.test(lower)) {
    return { width: 18, depth: 6, height: parseFloat(ftLen[1]) * 12 };
  }
  // Ladder / towel ladder: honor typed W×H; keep lean depth ~6 when depth was not typed
  // (parseSize defaults depth to 24, which is a fat lie for an open ladder).
  // Inch marks between number and label ("60″ tall", "18″ wide") must count as typed —
  // otherwise height silently falls back to 96″ and rung densify invents 8 rails.
  if (explicit && ladderLike) {
    const dim = stripLumberStock(lower);
    const widthTyped =
      /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches)\s*(?:wide|width)\b/.test(dim) ||
      /\d+(?:\.\d+)?\s*["″']?\s*(?:wide|width)\b/.test(dim);
    const depthTyped =
      /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches)\s*(?:deep|depth)\b/.test(dim) ||
      /\d+(?:\.\d+)?\s*["″']?\s*(?:deep|depth)\b/.test(dim);
    const heightTyped =
      /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches)\s*(?:tall|high|height)\b/.test(dim) ||
      /\d+(?:\.\d+)?\s*["″']?\s*(?:tall|high|height)\b/.test(dim) ||
      /\d+(?:\.\d+)?\s*(?:x|by|×)\s*\d+/.test(dim) ||
      !!ftLen;
    return {
      width: widthTyped ? size.width : 18,
      height: heightTyped ? size.height : 96,
      depth: depthTyped ? size.depth : 6,
    };
  }
  if (explicit && /adirondack|lounge|rocking|\bchair\b|\bottoman\b|\bpouf\b|footstool/.test(lower)) {
    const seatM = lower.match(/(\d+(?:\.\d+)?)\s*["″']?\s*seat\s*height|seat\s*height[^\d]{0,12}(\d+(?:\.\d+)?)/);
    const seatD = lower.match(/(\d+(?:\.\d+)?)\s*["″']?\s*seat\s*depth|seat\s*depth[^\d]{0,12}(\d+(?:\.\d+)?)/);
    if (seatM || seatD || /\bottoman\b|\bpouf\b|footstool/.test(lower)) {
      const seat = seatM ? parseFloat(seatM[1] || seatM[2]) : NaN;
      const depthSeat = seatD ? parseFloat(seatD[1] || seatD[2]) : NaN;
      if (/\bottoman\b|\bpouf\b|footstool/.test(lower)) {
        return {
          width: size.width,
          depth: size.depth === 24 && size.width !== 24 ? size.width : size.depth,
          height: size.height,
        };
      }
      if (/lounge/.test(lower)) {
        return {
          width: size.width !== 24 ? size.width : 30,
          depth: Number.isFinite(depthSeat) ? depthSeat : size.depth !== 24 ? size.depth : 24,
          height: Number.isFinite(seat) ? seat : size.height,
        };
      }
      if (/rocking/.test(lower)) {
        return {
          width: size.width !== 24 ? size.width : 26,
          depth: size.depth !== 24 ? size.depth : 32,
          height: Number.isFinite(seat) ? seat : size.height,
        };
      }
      if (Number.isFinite(seat) && seat > 0) {
        return {
          width: size.width !== 24 ? size.width : 22,
          depth: Number.isFinite(depthSeat) ? depthSeat : size.depth !== 24 ? size.depth : 34,
          height: Math.max(size.height, seat + 16, 32),
        };
      }
    }
  }
  if (explicit && /porch\s*swing|swing\s*frame/.test(lower)) return size;
  if (explicit) return size;
  if (kind === "furniture" || /chair|stool/.test(lower)) {
    if (/adirondack/.test(lower)) return { width: 22, depth: 34, height: 36 };
    if (/chair|stool/.test(lower)) return { width: 18, depth: 16, height: 36 };
    if (/picnic/.test(lower)) return { width: 72, depth: 28, height: 30 };
    if (isTable) return { width: 48, depth: 24, height: 30 };
    if (/planter|garden box|raised/.test(lower)) return { width: 36, depth: 12, height: 12 };
    if (/\bbed\b/.test(lower)) return { width: 80, depth: 54, height: 18 };
    return { width: 36, depth: 18, height: 30 };
  }
  if (ladderLike) return { width: 18, depth: 6, height: 96 };
  if (/birdhouse/.test(lower)) return { width: 8, depth: 8, height: 12 };
  if (kind === "castle") return { width: 24, depth: 24, height: 20 };
  if (kind === "house") return { width: 24, depth: 18, height: 22 };
  if (kind === "arch" && /walk/.test(lower)) return { width: 42, depth: 16, height: 72 };
  if (/ramp/.test(lower)) return { width: 72, depth: 24, height: 24 };
  if (kind === "figure" && /robot/.test(lower)) return { width: 12, depth: 10, height: 24 };
  return size;
}

export function detectStructure(lower: string): StructureKind {
  const hit = classifyAnatomy(lower);
  if (hit.anatomy === "opening") return "opening";
  if (hit.anatomy === "fitted") return "closet";
  return detectForm(lower, parseSize(lower)).kind;
}

/** True when the prompt names a catalog stock for the whole build. A board named only on a part is not that. */
export function hasExplicitStock(prompt: string): boolean {
  const item = detectMaterial(prompt);
  if (isWireStock(item)) return false;
  if ((item.category === "lumber" && item.formFactor === "board") || item.category === "sheet_goods" || item.formFactor === "sheet") {
    if (stockScope(prompt, item.id) !== "build") return false;
  }
  return true;
}

const HOME_CHIP_CLAUSE = /\s+from\s+(?:3\/4(?:\s+inch)?\s+plywood|popsicle sticks|1\/2 inch dowel|3\/4 inch PVC|2x4)\b/gi;

/**
 * A home class chip fills a sentence that names no stock.
 * A sentence that already names a stock keeps that stock —
 * the chip must not append a second clause that would win.
 * Switching chips replaces the previous class clause.
 */
export function promptWithHomeStock(prompt: string, append: string | null | undefined): string {
  const q = prompt.trim();
  if (!q) return "";
  if (!append) return q;
  // A trailing class clause is the chip's own words. A stock named in the body wins.
  const stripped = q.replace(HOME_CHIP_CLAUSE, " ").replace(/\s+/g, " ").trim();
  if (hasExplicitStock(stripped)) return stripped;
  return `${stripped} ${append}`.replace(/\s+/g, " ").trim();
}

/** Keep a piece the user already picked, unless this sentence names a different one. */
export function materialUnlessNamed(currentId: string | undefined, prompt: string): string | undefined {
  if (!currentId || currentId === "wire-frame") return undefined;
  const named = detectMaterial(prompt);
  if (!isWireStock(named) && named.id !== currentId) return undefined;
  return currentId;
}

export function isWireStock(item: CatalogItem | undefined | null): boolean {
  return !!item && (item.id === "wire-frame" || !!item.tags?.includes("wire"));
}

/**
 * Weekend / craft stock bind phrases that must run BEFORE named lumber.
 * Spoken craft nouns accept singular OR plural (same class as straw `\bstraws?\b`).
 * Bamboo skewer/sticks win over bare bamboo → lumber-1x4-8 from the named lumber pack.
 */
export function weekendCraftStockPhrases(): [RegExp, string][] {
  return [
    [/\bpallet\b|reclaimed pallet/, "pallet-board"],
    [/\blegos?\b/, "lego-2x4"],
    [/jumbo (craft|popsicle)|jumbo stick|(?:lattice|tower).{0,24}jumbo|jumbo.{0,24}(?:lattice|tower)/, "popsicle-jumbo"],
    [/mini (craft|popsicle)|mini stick/, "popsicle-mini"],
    [/giant (craft|popsicle)|giant stick/, "popsicle-giant"],
    [/popsicle|craft sticks?/, "popsicle-standard"],
    [/(?:picture|photo)\s*frame.{0,40}\bbamboo\b|\bbamboo\b.{0,40}(?:picture|photo)\s*frame|\bbamboo\b.{0,40}\bframe\b.{0,40}(?:photo|picture|print|\b\d+(?:\.\d+)?\s*(?:x|×|by)\s*\d+)/, "bamboo-skewer-12"],
    // Plural-safe: "bamboo skewers" must not fall through to bare bamboo lumber.
    [/\bskewers?\b|bamboo sticks?|kebab sticks?/, "bamboo-skewer-12"],
    [/bamboo poles?/, "bamboo-pole-6"],
  ];
}

/** Size / tube / sheet stock after named lumber (also plural-safe for dowel/straw/toothpick). */
export function weekendSizedStockPhrases(): [RegExp, string][] {
  const phrases: [RegExp, string][] = [
    [/toothpicks?/, "toothpick"],
    [/drinking straw|plastic straw|\bstraws?\b/, "straw-plastic"],
    [/pvc|schedule.?40|sch.?40/, "pvc-3-4-sch40"],
    [stockSizeToken(String.raw`2\s*[x×]\s*12\s*[x×]\s*10|2x12x10|2\s*[x×]\s*12.{0,12}10\s*(?:ft|foot|feet)`), "lumber-2x12-10"],
    [stockSizeToken(String.raw`2\s*[x×]\s*12|2x12`), "lumber-2x12-8"],
    [stockSizeToken(String.raw`2\s*[x×]\s*10\s*[x×]\s*10|2x10x10|2\s*[x×]\s*10.{0,12}10\s*(?:ft|foot|feet)`), "lumber-2x10-10"],
    [stockSizeToken(String.raw`2\s*[x×]\s*10|2x10`), "lumber-2x10-8"],
    [stockSizeToken(String.raw`2\s*[x×]\s*8|2x8`), "lumber-2x8-8"],
    [stockSizeToken(String.raw`2\s*[x×]\s*6|2x6`), "lumber-2x6-8"],
    [stockSizeToken(String.raw`1\s*[x×]\s*12`, "", "word"), "lumber-1x12-8"],
    [stockSizeToken(String.raw`1\s*[x×]\s*10`, "", "word"), "lumber-1x10-8"],
    [stockSizeToken(String.raw`1\s*[x×]\s*3`, "", "word"), "lumber-1x3-8"],
    [stockSizeToken(String.raw`1\s*[x×]\s*2`, "", "word"), "lumber-1x2-8"],
    [stockSizeToken(String.raw`1\s*[x×]\s*8|1x8`), "lumber-1x8-8"],
    [stockSizeToken(String.raw`1\s*[x×]\s*6|1x6`), "lumber-1x6-8"],
    [stockSizeToken(String.raw`1\s*[x×]\s*4|1x4`), "lumber-1x4-8"],
    [stockSizeToken(String.raw`4\s*[x×]\s*4|4x4`), "lumber-4x4-8"],
    [stockSizeToken(String.raw`2\s*[x×]\s*4|2x4`), "lumber-2x4-8"],
    [stockSizeToken(String.raw`2\s*[x×]\s*2|2x2`), "lumber-2x2-8"],
    [/\bcloset rods?\b|\bcloset poles?\b/, "closet-rod"],
    // Curated single-item sizes: every dowel diameter, paper clips, cotton swabs, washers, beads.
    ...UNIT_SIZES.filter((u) => u.key.startsWith("dowel-") || ["paper-clip", "cotton-swab", "washer-8", "pony-bead"].includes(u.key)).map((u) => [u.match, u.catalogId] as [RegExp, string]),
    [new RegExp(`(?:${stockSizeSource(String.raw`1\s*/\s*2`)}|half(?:\\s|-)?inch)\\s*(?:"|in(?:ch(?:es)?)?\\.?)?\\s*(?:hardwood\\s+)?dowels?`), "dowel-1-2-36"],
    [new RegExp(`${stockSizeSource(String.raw`1\s*1\s*/\s*4|1-1/4|1\s*1/4`)}\\s*(?:inch|")?\\s*dowels?`), "dowel-1-1-4-36"],
    [new RegExp(`thick dowel|${stockSizeSource(String.raw`1\s*(?:inch|")`)}\\s*dowel`), "dowel-1-36"],
    [/bamboo poles?/, "bamboo-pole-6"],
    [/\bdowels?\b/, "dowel-1-4-36"],
    [new RegExp(`${stockSizeSource(String.raw`1\s*/\s*4`)}.{0,24}${stockSizeSource(String.raw`4\s*[x×]\s*10`)}|quarter(?:\\s|-)?inch ${stockSizeSource(String.raw`4\s*[x×]\s*10`)}|tall backer plywood|ten foot backer`), "plywood-1-4-4x10"],
    [new RegExp(`${stockSizeSource(String.raw`3\s*/\s*4`)}.{0,24}${stockSizeSource(String.raw`4\s*[x×]\s*10`)}|${stockSizeSource(String.raw`4\s*[x×]\s*10`)} plywood|ten foot plywood`), "plywood-3-4-4x10"],
    [new RegExp(`${stockSizeSource(String.raw`1\s*/\s*4`)}.{0,20}plywood|quarter(?:\\s|-)?inch plywood|backer plywood|thin backer`), "plywood-1-4-4x8"],
    [new RegExp(`${stockSizeSource(String.raw`1\s*/\s*2`)}.{0,16}plywood|half(?:\\s|-)?inch plywood|header spacer`), "plywood-1-2-4x8"],
    [/plywood|sheet goods/, "plywood-3-4-4x8"],
    [/paper.?towel/, "paper-towel-roll"],
    [/\bchipboard\b|cardboard\s+(?:card|model|craft)/, "chipboard-sheet"],
    [/\bcardboard\b(?!\s*(?:tubes?|rolls?|cores?))|\bcorrugated\b/, "cardboard-corrugated-sheet"],
  ];
  // An unpriced length of a board yields to the nearest priced length of that same section.
  return phrases.map(([re, id]) => [re, id.startsWith("lumber-") ? pricedBoardId(id) : id]);
}

/** Spoken craft-stock test for follow-on / explicit-stock paths (plural-safe). */
const SPOKEN_CRAFT_STOCK = new RegExp(
  `paper\\s*-?\\s*clips?|paperclips?|cotton\\s*swabs?|q-?\\s*tips?|pony\\s*beads?|popsicle|craft sticks?|${stockSizeSource(String.raw`1\s*[x×]\s*[2346]|2\s*[x×]\s*[46]`)}|pvc|cardboard|plywood|straws?|toothpicks?|dowels?|\\bskewers?\\b|bamboo sticks?|kebab sticks?|legos?`,
);

export function spokenWeekendCraftStock(lower: string): boolean {
  return SPOKEN_CRAFT_STOCK.test(lower);
}

/**
 * Species against a sheet-form word is that sheet, not the species' default 1×4.
 * Thickness phrases already in the catalog pick the sheet ("1/2 oak plywood" → 1/2").
 * A bare "ply" or "sheet" with no thickness phrase is the 3/4" 4×8.
 */
function speciesSheetCatalogId(text: string): string | null {
  if (!speciesBesideSheet(text)) return null;
  for (const [re, id] of weekendSizedStockPhrases()) {
    if (id.startsWith("plywood-") && re.test(text)) return id;
  }
  return "plywood-3-4-4x8";
}

function detectMaterialPhrases(text: string): CatalogItem {
  const lower = text.toLowerCase();
  // "no birch plywood" still says plywood, and it does not say birch.
  const heard = dropNegatedSpeciesSheets(lower);
  const phrases: [RegExp, string][] = [
    ...weekendCraftStockPhrases(),
    // "pine 2x4" / "oak 1x3" is that stick, not the species default 1×4.
    ...weekendSizedStockPhrases().filter(([, id]) => id.startsWith("lumber-")),
  ];
  for (const [re, id] of phrases) {
    if (re.test(lower)) {
      const item = getCatalogItem(id);
      if (item) return item;
    }
  }
  // Form word wins over the species default. Species stays on the prompt and narrows
  // inside the sheet (thickness), or the stated substitute when that species has no sheet row.
  const sheetId = speciesSheetCatalogId(heard);
  if (sheetId) {
    const item = getCatalogItem(sheetId);
    if (item) return item;
  }
  for (const [re, id] of namedLumberDetectPhrases()) {
    if (re.test(heard)) {
      const item = getCatalogItem(id);
      if (item) return item;
    }
  }
  for (const [re, id] of weekendSizedStockPhrases().filter(([, catalogId]) => !catalogId.startsWith("lumber-"))) {
    if (re.test(lower)) {
      const item = getCatalogItem(id);
      if (item) return item;
    }
  }
  // Unnamed stock is a wire placeholder — never silent popsicle.
  const wire = getCatalogItem("wire-frame");
  if (wire) return wire;
  return {
    id: "wire-frame",
    name: "Wire frame (pick a stock)",
    category: "other",
    formFactor: "dowel",
    dims: { length: 48, diameter: 0.06 },
    tags: ["wire", "placeholder", "choose-stock"],
    preferredJoins: ["none"],
    canCut: true,
    color: "#a8a296",
    searchQuery: "",
  };
}

/**
 * The stock a sentence names. The last real stock clause wins
 * ("from popsicle sticks from 3/4 plywood" is plywood, "pine desk from oak" is oak).
 * A species against a sheet form ("oak plywood", "maple ply") is that sheet, not the species' 1×4.
 * A prompt with no stock clause keeps first-match ("pine 2x4", "jumbo stick tower").
 */
/** A join word is the joint, not the stock. "Dowel-jointed" is not a dowel. */
export function stripJoinWords(prompt: string): string {
  return prompt
    .replace(/\bdowel[-\s]?joint(?:ed)?\b/gi, " ")
    .replace(/\bbiscuit[-\s]?join(?:ed)?\b/gi, " ")
    .replace(/\bpocket[-\s]?holes?\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "wardrobe with a closet rod" / "armoire no closet rod": a closet rod typed as a part (with / and / plus) or ruled out (no / without / skipping) is about the host's rod, never the stock the whole host is built from. */
function stripHangingRod(prompt: string): string {
  const rod = /\b(with|and|plus|no|without|w\/o|minus|skip(?:ping)?|omit(?:ting)?|exclud(?:e|ing)|avoid(?:ing)?)\s+(?:(?:a|an|one|two|the|\d+)\s+)?closet\s+(?:rods?|poles?)\b/gi;
  return prompt.replace(rod, "$1 rod");
}

export function detectMaterial(prompt: string): CatalogItem {
  // Contents are not stock. A from / in / out of clause, or a leading material word, still is.
  // A count grid ("2 x 4 drawers") is not a 2×4.
  const stockPrompt = stripJoinWords(stripHeldPurpose(withoutCountGrid(stripHangingRod(prompt))));
  const clauses = bodyStockClauses(stockPrompt);
  for (let i = clauses.length - 1; i >= 0; i--) {
    const item = detectMaterialPhrases(clauses[i].tail);
    if (!isWireStock(item)) return item;
  }
  return preferCardboardSheet(detectMaterialPhrases(stockPrompt), stockPrompt);
}

/** A large cardboard build is corrugated. A small craft with no class form is chipboard. A named sheet stays that sheet. */
function preferCardboardSheet(item: CatalogItem, prompt: string): CatalogItem {
  const lower = prompt.toLowerCase();
  if (/\bcorrugated\b/.test(lower) || /\bchipboard\b/.test(lower)) return item;
  if (item.id !== "cardboard-corrugated-sheet" && item.id !== "chipboard-sheet") return item;
  // A class form already chose this sheet. Size must not swap it for a craft card.
  const classForm = /robot|drum|suitcase|mailbox|house|fort|castle|playhouse|garage|doghouse|shed|rack|cabinet|shaft|tower|figure|bird|cat\b|shelf|bench/.test(lower);
  const nums = [...lower.matchAll(/(\d+(?:\.\d+)?)/g)].map((m) => parseFloat(m[1]));
  const feet = /\d+(?:\.\d+)?\s*(?:feet|foot|ft)\b/.test(lower);
  const large = classForm || feet || /fits inside/.test(lower) || nums.some((n) => n >= 24);
  const small = !large && /\b(?:card|model|craft|miniature|diorama)\b/.test(lower);
  if (large) return getCatalogItem("cardboard-corrugated-sheet") ?? item;
  if (small) return getCatalogItem("chipboard-sheet") ?? item;
  return item;
}

/** Drop earlier stock clauses and append one "from {phrase}" so the next generate agrees with the pick. */
export function promptNamingStock(prompt: string, phrase: string): string {
  const clauses = bodyStockClauses(prompt);
  let t = prompt;
  for (let i = clauses.length - 1; i >= 0; i--) {
    const c = clauses[i];
    t = `${t.slice(0, c.start)} ${t.slice(c.end)}`;
  }
  t = t.replace(/\s+/g, " ").replace(/\s+([,.;])/g, "$1").trim();
  const spoken = phrase.replace(/^\s*from\s+/i, "").trim();
  if (!spoken) return t;
  return `${t} from ${spoken}`.replace(/\s+/g, " ").trim();
}

/** A phrase detectMaterial binds back to this catalog row. Species rows stay a size, not a guessed wood. */
export function speakCatalogStock(item: CatalogItem): string {
  const candidates = [...(item.aliases ?? []), item.name.replace(/×/g, "x").replace(/"/g, " ")];
  for (const raw of candidates) {
    const phrase = raw.replace(/×/g, "x").trim();
    if (phrase.length < 2) continue;
    if (detectMaterial(`build from ${phrase}`).id === item.id) return phrase;
  }
  return (item.aliases?.[0] ?? item.name).replace(/×/g, "x");
}

export function toProject(
  prompt: string,
  item: CatalogItem,
  kind: StructureKind,
  instances: YardInstance[],
  notes: string[],
  historic = false,
  extra: Pick<YardProject, "supportOffer" | "buildStats" | "joinMethod"> & { name?: string } = {},
): YardProject {
  const list = instances;
  // Over the part ceiling the build is refused (partCeiling.ts), never cut short.
  const pts = () => list.flatMap((i) => (i.to && i.from ? [i.from, i.to] : [i.position]));
  const span = (k: "x" | "y" | "z") => { let lo = Infinity, hi = -Infinity; for (const q of pts()) { lo = Math.min(lo, q[k]); hi = Math.max(hi, q[k]); } return hi - lo; };
  checkParts(list.length, () => Math.max(0, ...pts().map((q) => q.y)), () => ({ width: span("x"), height: span("y"), depth: span("z") }));
  if (list.length > 1500) {
    notes = [...notes, `${list.length} pieces. Orbit may hitch on a phone — that is expected, not a cap.`];
  }
  const xs: number[] = [];
  const ys: number[] = [];
  const zs: number[] = [];
  for (const i of list) {
    if (i.from && i.to) {
      xs.push(i.from.x, i.to.x);
      ys.push(i.from.y, i.to.y);
      zs.push(i.from.z, i.to.z);
    } else {
      xs.push(i.position.x);
      ys.push(i.position.y);
      zs.push(i.position.z);
    }
  }
  const prim = toPrimitive(item);
  const stockW = prim.width || 1;
  const pad = Math.max(0.5, stockW * 0.55);
  const spanX = Math.max(...xs, 0) - Math.min(...xs, 0) || 0;
  const spanY = Math.max(...ys, 0) - Math.min(...ys, 0) || 0;
  const spanZ = Math.max(...zs, 0) - Math.min(...zs, 0) || 0;
  // The 8" floor keeps a small wire from collapsing; a landmark with published proportions keeps its own
  // (a 12" Arc de Triomphe is 5 1/4" deep, not 8").
  const solid = spanX >= 1 && spanY >= 1 && spanZ >= 1 && hasPublishedProportions(prompt);
  let width = solid ? spanX + pad * 2 : Math.max(8, spanX + pad * 2);
  let height = solid ? spanY + pad : Math.max(8, spanY + pad);
  let depth = solid ? spanZ + pad * 2 : Math.max(8, spanZ + pad * 2);
  // Weekend frame / ladder with typed N-foot: honor typed height when the wire
  // already lands on it (skip stock-face pad that pushed ladders to ~74" / catapults short).
  // Leave Eiffel / lattice / arch / bridge pad math alone — freeze chips.
  const mediaClass =
    detectWeekendMech(prompt) === "media-hold" &&
    wantsMediaTipHold(prompt) &&
    (parseSize(prompt.toLowerCase()).width !== 24 || parseSize(prompt.toLowerCase()).height !== 24);
  if ((kind === "frame" || kind === "ladder") && (hasExplicitSize(prompt) || mediaClass)) {
    const typed = parseSize(prompt.toLowerCase());
    const typedH = typed.height;
    const typedW = typed.width;
    const mech = detectWeekendMech(prompt);
    // Pot-hold / media-hold: honor typed envelope (pot dia×tall / open laptop+tip), not min-8 pad inflate.
    if (mech === "pot-hold" || mech === "media-hold" || (mech === "launcher" && isLauncherRamp(prompt)) || /porch\s*swing|swing\s*frame/.test(prompt.toLowerCase())) {
      width = typed.width;
      height = typed.height;
      // Swing frame depth soft — keep densified depth when not typed deep.
      const depthTyped = /\d+(?:\.\d+)?\s*["″']?\s*(?:deep|depth)\b/.test(stripLumberStock(prompt.toLowerCase()));
      if (depthTyped || mech === "pot-hold" || mech === "media-hold" || (mech === "launcher" && isLauncherRamp(prompt))) depth = typed.depth;
    } else if (typedH && Math.abs(spanY - typedH) <= 1.25) {
      height = typedH;
    } else if (kind === "frame" || kind === "ladder") {
      // Thinner face pad only on frames — 2x4 width was the ladder inflate.
      const padH = Math.max(0.35, Math.min(stockW, prim.height || stockW) * 0.55);
      height = Math.max(8, spanY + padH);
      if (typedH && Math.abs(spanY - typedH) <= 1.25) height = typedH;
    }
    // Typed width: same pad-skip as height (24" towel ladder was HUD 25" from pad*2).
    // Open ladder with untyped depth: keep lean ~6, not Math.max(8, …) inflate.
    // Inch marks ("18″ wide") count as typed — force envelope for ladders (stock-face pad
    // otherwise publishes ~22×96 from a typed 18×60 towel ladder).
    if (mech !== "pot-hold" && mech !== "media-hold") {
      const dim = stripLumberStock(prompt.toLowerCase());
      const widthTyped =
        /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches)\s*(?:wide|width)\b/.test(dim) ||
        /\d+(?:\.\d+)?\s*["″']?\s*(?:wide|width)\b/.test(dim);
      const depthTyped =
        /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches)\s*(?:deep|depth)\b/.test(dim) ||
        /\d+(?:\.\d+)?\s*["″']?\s*(?:deep|depth)\b/.test(dim);
      const heightTyped =
        /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches)\s*(?:tall|high|height)\b/.test(dim) ||
        /\d+(?:\.\d+)?\s*["″']?\s*(?:tall|high|height)\b/.test(dim) ||
        /\d+(?:\.\d+)?\s*(?:x|by|×)\s*\d+/.test(dim);
      if (kind === "ladder" && widthTyped && typedW) {
        width = typedW;
      } else if (widthTyped && typedW && Math.abs(spanX - typedW) <= 1.25) {
        width = typedW;
      } else if (kind === "ladder" && !widthTyped && spanX >= 10) {
        // Rung cut is the rail span. Stock-face pad was publishing 22″ for an 18″ rung.
        width = Math.round(spanX * 10) / 10;
      }
      if (kind === "ladder" && heightTyped && typedH && !isClimbTriangle(prompt)) {
        height = typedH;
      }
      // Step-stool run is the depth. Open ladders stay a lean ~6–8″.
      const stepRun = isClimbStepStool(prompt) && climbRiseRun(prompt) != null;
      const climbTri = isClimbTriangle(prompt) && !isClimbStepStool(prompt);
      if (stepRun) {
        height = typed.height;
        depth = typed.depth;
      } else if (climbTri) {
        if (heightTyped && typedH) height = typedH;
      } else if (kind === "ladder" && !depthTyped && spanZ < 1.25) {
        depth = 6;
      } else if (kind === "ladder" && !depthTyped) {
        // Lean depth soft even when stock faces slightly thicken Z.
        depth = Math.min(depth, 8);
        if (depth < 4) depth = 6;
      }
    }
  }
  if (/\bslingshot\b/.test(prompt.toLowerCase()) && !hasExplicitSize(prompt)) {
    width = Math.max(spanX, 4);
    height = Math.max(spanY, 6);
    depth = Math.max(spanZ, 1.5);
  }
  const thin =
    /(?:picture|photo|poster|art)\s*frame/.test(prompt.toLowerCase()) || /\btrellis\b/.test(prompt.toLowerCase());
  if (thin && (kind === "frame" || kind === "figure")) {
    const typed = parseSize(prompt.toLowerCase());
    if (typed.width > 0 && typed.width !== 24) width = typed.width;
    if (typed.height > 0 && typed.height !== 24) height = typed.height;
    depth = typed.depth;
  }
  // parseSize already bound a typed length onto the axis that was not already typed.
  const longBit = prompt.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(?:ft|foot|feet|in|inch|inches|["″])?\s*long\b/);
  if (longBit && !/(?:wide|width)\b/.test(prompt.toLowerCase())) {
    const raw = parseFloat(longBit[1]);
    const feet = /(?:ft|foot|feet)\s*long\b/.test(prompt.toLowerCase());
    const L = feet ? raw * 12 : raw;
    if (Number.isFinite(L) && L > 0) width = L;
  }
  // A typed height is the finished top. Overhanging members and stock-face pad
  // scale inside that height; they must not publish a taller envelope.
  const heightWord = /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches|["″])?\s*(?:tall|high|height)\b/.test(prompt.toLowerCase());
  if (heightWord && list.length) {
    const typedH = parseSize(prompt.toLowerCase()).height;
    const top = Math.max(...list.map((i) => (i.to && i.from ? Math.max(i.from.y, i.to.y) : i.position.y)), 0);
    if (typedH > 0 && top > typedH + 1 / 16) {
      const k = typedH / top;
      for (const i of list) {
        i.position = { ...i.position, y: i.position.y * k };
        if (i.from && i.to) {
          i.from = { ...i.from, y: i.from.y * k };
          i.to = { ...i.to, y: i.to.y * k };
          if (i.cutLength != null) {
            i.cutLength = Math.hypot(i.to.x - i.from.x, i.to.y - i.from.y, i.to.z - i.from.z);
          }
        }
      }
    }
    if (typedH > 0) height = typedH;
  }
  if (kind === "eiffel") {
    const publishedBase = height * (125 / 324);
    width = Math.max(width, publishedBase);
    depth = Math.max(depth, publishedBase);
  }
  // A typed width is the finished outside. Stock-face pad must not publish a wider
  // envelope, and an untyped cube axis must not outgrow that width.
  const widthWord = /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches|["″])?\s*(?:wide|width)\b/.test(prompt.toLowerCase());
  if (widthWord) {
    const typed = parseSize(prompt.toLowerCase());
    // One axis reader for every stick build: "30 long 4 wide" is 30 along the width (the long axis), 4 deep.
    const ext = typedExtents(prompt);
    const typedW = ext?.labeled?.width && Number.isFinite(ext.width) ? (ext.width as number) : typed.width;
    if (typedW > 0 && typedW < 24) {
      width = typedW;
      const heightWordNow = /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches|["″])?\s*(?:tall|high|height)\b/.test(prompt.toLowerCase());
      const depthWordNow = /\d+(?:\.\d+)?\s*(?:ft|foot|feet|in|inch|inches|["″])?\s*(?:deep|depth)\b/.test(prompt.toLowerCase());
      if (!heightWordNow && height > typedW) height = typed.height;
      if (!depthWordNow && depth > typedW) depth = typed.depth;
    }
  }
  const names: Partial<Record<StructureKind, string>> = {
    eiffel: "Eiffel Tower",
    lattice: "Lattice tower",
    arch: "Garden arch",
    bridge: "Warren bridge",
    figure: "Figure",
    frame: "Frame",
    closet: "Fitted unit",
    furniture: "Furniture",
    ladder: "Ladder",
    table: "Table",
  };
  // Figure prompts keep Dog / Dinosaur / Animal — never naked "Figure" when the noun is known.
  const figLabel = kind === "figure" ? figureIdentityLabel(prompt) : null;
  const name =
    kind === "figure"
      ? figLabel ?? extra.name ?? names.figure ?? "Figure"
      : extra.name ?? names[kind] ?? `${item.name} ${kind}`;
  return {
    id: createId("proj"),
    name,
    prompt,
    kind,
    overall: {
      width: Math.round(width * 10) / 10,
      height: Math.round(height * 10) / 10,
      depth: Math.round(depth * 10) / 10,
    },
    instances: withHome(list),
    panels: [],
    primaryMaterialId: item.id,
    joinMethod: extra.joinMethod,
    notes,
    historic,
    supportOffer: extra.supportOffer,
    buildStats: extra.buildStats,
    assumptions: {
      load: "medium",
      units: "inches",
      installMode: "freestanding",
      wallType: "wood_stud",
    },
  };
}

const OBJECT_WORD =
  /\b(eiffel|pyramid|taj|giraffe|robot|castle|arch|bridge|chair|desk|vanity|closet|ladder|table|birdhouse|window|stool|bench|tower)\b/;

const THEN_SUFFIX = /\. Then:[\s\S]*$/;

function samePromptText(a: string, b: string): boolean {
  const norm = (t: string) => t.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.\s]+$/, "");
  return norm(a) === norm(b);
}

/**
 * A typed prompt that is empty or repeats what is already on the bench (with or without its
 * ". Then: …" refinement, or by the bench's own name when the prompt was remapped to a primitive
 * like "table 48 wide …") is a rebuild, not a refinement — it must never grow ". Then:".
 */
export function isRepeatPrompt(prompt: string, currentPrompt: string, currentName?: string): boolean {
  if (!prompt.trim()) return true;
  const base = currentPrompt.replace(THEN_SUFFIX, "");
  return (
    samePromptText(prompt, base) ||
    samePromptText(prompt, currentPrompt) ||
    (!!currentName?.trim() && samePromptText(prompt, currentName))
  );
}

/** The prompt a refinement builds from: base + ". Then: " + the new words, unless it is a repeat. */
export function refinedPrompt(currentPrompt: string, prompt: string): string {
  const base = currentPrompt.replace(THEN_SUFFIX, "");
  if (!prompt.trim()) return currentPrompt;
  if (isRepeatPrompt(prompt, currentPrompt)) return base.trim() ? base : prompt;
  return `${base}. Then: ${prompt}`;
}

/** Size, stock, and join filler — not the build's subject noun. */
const SUBJECT_STOP =
  /^(?:the|a|an|and|or|of|in|on|to|for|with|from|only|each|by|at|into|onto|over|under|using|made|build|builds|building|make|makes|making|add|adds|adding|cut|cuts|cutting|don'?t|inches?|inch|feet|foot|ft|wide|width|tall|high|height|deep|depth|long|length|taller|shorter|wider|deeper|narrower|bigger|smaller|more|less|sticks?|stick|plywood|popsicle|craft|dowel|lumber|pine|oak|cedar|pvc|cardboard|sheet|board|bamboo|balsa|basswood|skewers?|straws?|pipe|pipes|2x4|2x6|1x2|1x3|1x4|1x6|1x8|4x4|then)$/;

/** Subject nouns in a prompt (sizes, stock words, and ". Then:" refinements stripped). */
export function subjectWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(THEN_SUFFIX, " ")
    .replace(/\d+(?:\.\d+)?/g, " ")
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !SUBJECT_STOP.test(w));
}

/**
 * True when two prompts name the same build — sizes and stock clauses ignored.
 * Used so a new subject without typed stock does not inherit the bench's stock.
 */
export function sameBuildSubject(a: string, b: string): boolean {
  const wa = subjectWords(a);
  const wb = subjectWords(b);
  if (!wa.length || !wb.length) return false;
  if (wa[wa.length - 1] === wb[wb.length - 1]) return true;
  const setB = new Set(wb);
  const shared = wa.filter((w) => setB.has(w)).length;
  return shared > 0 && shared >= Math.min(wa.length, wb.length);
}

const FOLLOW_START =
  /^(make |add |remove |taller|shorter|wider|narrower|from |cut the |cut each |don'?t cut|without |with \d|more |less |bigger|smaller|whole sticks|glue only)/i;

export function looksLikeFollowOn(prompt: string, currentPrompt: string): boolean {
  const p = prompt.trim();
  if (!currentPrompt.trim() || p.length > 160) return false;
  const lower = p.toLowerCase();
  const current = currentPrompt.toLowerCase();
  const named = lower.match(OBJECT_WORD);
  if (named && !current.includes(named[0]) && !FOLLOW_START.test(lower)) {
    return false;
  }
  if (FOLLOW_START.test(p)) return true;
  // Short size/stock-only edits ("24 wide", "plywood") refine the same build.
  // A typed subject ("lemonade stand") is a new prompt, not ". Then:".
  if (p.length < 56 && !OBJECT_WORD.test(lower) && subjectWords(lower).length === 0) return true;
  return false;
}

export function followOnNamesStock(prompt: string): boolean {
  const lower = prompt.toLowerCase();
  if (spokenWeekendCraftStock(lower)) {
    return true;
  }
  return promptNamesNamedLumber(lower);
}

export function applyFollowOnSize(
  box: { width: number; height: number; depth: number },
  prompt: string,
): { width: number; height: number; depth: number } {
  const lower = prompt.toLowerCase();
  const take = (re: RegExp) => {
    const m = lower.match(re);
    if (!m) return null;
    const n = parseFloat(m[1]);
    return /ft|foot/.test(m[0]) ? n * 12 : n;
  };
  let { width, height, depth } = box;
  const taller = take(/(\d+(?:\.\d+)?)\s*(?:in|inch|inches|ft|foot|feet)?\s*(?:taller|higher)/);
  if (taller) height += taller;
  else if (/taller|higher/.test(lower)) height *= 1.18;
  const shorter = take(/(\d+(?:\.\d+)?)\s*(?:in|inch|inches|ft|foot|feet)?\s*shorter/);
  if (shorter) height = Math.max(8, height - shorter);
  else if (/\bshorter\b/.test(lower)) height *= 0.85;
  const wider = take(/(\d+(?:\.\d+)?)\s*(?:in|inch|inches|ft|foot|feet)?\s*wider/);
  if (wider) width += wider;
  else if (/\bwider\b/.test(lower)) width *= 1.18;
  const deeper = take(/(\d+(?:\.\d+)?)\s*(?:in|inch|inches)?\s*deeper/);
  if (deeper) depth += deeper;
  return { width, height, depth };
}
