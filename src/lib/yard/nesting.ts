/**
 * MaxRects Best Short Side Fit (BSSF) sheet nest for Yard house ply.
 * Ported from BuildHQ 0.5. All dimensions in inches.
 * House ply only — crafts stay whole-pack / do not cut.
 *
 * Thin backs (thickness < 1/2") are intentionally excluded from 3/4" sheets.
 * Buy 1/4" backer as a separate sheet; do not nest it with structural ply.
 */

import type { CutLine } from "./types";

export interface NestPart {
  id: string;
  name: string;
  /** Letter from cut list (A, B, C…) when present */
  label?: string;
  width: number;
  height: number;
  material: string;
  /** If true, part may be rotated 90° */
  allowRotate: boolean;
}

export interface PlacedPart {
  id: string;
  name: string;
  label?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotated: boolean;
  material: string;
  /** The 3D model part ids this sheet piece is cut for (same ids as CutLine.partIds and data-part). */
  partIds?: string[];
  /** A kick strip turned 90° across its grain to fit an earlier sheet's offcut instead of opening a sheet (I51). */
  crossGrain?: boolean;
}

export interface NestSheet {
  index: number;
  width: number;
  height: number;
  material: string;
  parts: PlacedPart[];
  usedArea: number;
  utilization: number; // 0–1
}

export interface NestResult {
  sheets: NestSheet[];
  unplaced: NestPart[];
  totalSheets: number;
  averageUtilization: number;
}

interface FreeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const DEFAULT_SHEET = { width: 96, height: 48 }; // 4x8 ft plywood (long side first)
const SHEET_10 = { width: 120, height: 48 }; // 4x10 ft plywood
const KERF = 0.125; // 1/8" blade kerf
/** Structural sheet goods only. Thin backs (< 1/2") buy separately. */
const MIN_NEST_THICKNESS = 0.5;


function fits(rect: FreeRect, w: number, h: number) {
  return w <= rect.width + 1e-6 && h <= rect.height + 1e-6;
}

function scoreBSSF(rect: FreeRect, w: number, h: number): number {
  const leftoverW = rect.width - w;
  const leftoverH = rect.height - h;
  return Math.min(leftoverW, leftoverH);
}
/** Best long side fit. */
function scoreBLSF(rect: FreeRect, w: number, h: number): number {
  return Math.max(rect.width - w, rect.height - h);
}
/** Best area fit. */
function scoreBAF(rect: FreeRect, w: number, h: number): number {
  return rect.width * rect.height - w * h;
}
type Scorer = (rect: FreeRect, w: number, h: number) => number;
type PartOrder = (a: NestPart, b: NestPart) => number;
const SCORERS: Scorer[] = [scoreBSSF, scoreBLSF, scoreBAF];
const ORDERS: PartOrder[] = [
  (a, b) => b.width * b.height - a.width * a.height,
  (a, b) => Math.max(b.width, b.height) - Math.max(a.width, a.height) || b.width * b.height - a.width * a.height,
  (a, b) => Math.min(b.width, b.height) - Math.min(a.width, a.height) || Math.max(b.width, b.height) - Math.max(a.width, a.height),
  (a, b) => b.width + b.height - (a.width + a.height),
];

function splitFreeRect(rect: FreeRect, x: number, y: number, w: number, h: number): FreeRect[] {
  const result: FreeRect[] = [];
  // Right remnant
  if (rect.width - (x - rect.x + w) > 0.05) {
    result.push({
      x: x + w,
      y: rect.y,
      width: rect.width - (x - rect.x + w),
      height: rect.height,
    });
  }
  // Top remnant
  if (rect.height - (y - rect.y + h) > 0.05) {
    result.push({
      x: rect.x,
      y: y + h,
      width: w + (x - rect.x),
      height: rect.height - (y - rect.y + h),
    });
  }
  return result;
}

function pruneFreeList(list: FreeRect[]): FreeRect[] {
  const out: FreeRect[] = [];
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    let contained = false;
    for (let j = 0; j < list.length; j++) {
      if (i === j) continue;
      const b = list[j];
      if (
        a.x >= b.x - 1e-6 &&
        a.y >= b.y - 1e-6 &&
        a.x + a.width <= b.x + b.width + 1e-6 &&
        a.y + a.height <= b.y + b.height + 1e-6
      ) {
        contained = true;
        break;
      }
    }
    if (!contained && a.width > 0.05 && a.height > 0.05) out.push(a);
  }
  return out;
}

function packSheet(
  parts: NestPart[],
  sheetW: number,
  sheetH: number,
  order: PartOrder = ORDERS[0],
  score: Scorer = scoreBSSF,
): { placed: PlacedPart[]; remaining: NestPart[] } {
  let free: FreeRect[] = [{ x: 0, y: 0, width: sheetW, height: sheetH }];
  const placed: PlacedPart[] = [];
  const remaining: NestPart[] = [];

  // Largest first (by the chosen order)
  const sorted = [...parts].sort(order);

  for (const part of sorted) {
    const candidates = [
      { w: part.width, h: part.height, rotated: false },
    ];
    if (part.allowRotate && Math.abs(part.width - part.height) > 0.01) {
      candidates.push({ w: part.height, h: part.width, rotated: true });
    }

    let best: {
      rectIdx: number;
      score: number;
      w: number;
      h: number;
      rotated: boolean;
    } | null = null;

    for (const cand of candidates) {
      // Part must fit the free rect plus one kerf; the kerf is waived only against the factory sheet edge.
      // (A 120" face on a 120" 4×10 is one factory-edge rip — kerf must not reject it.) A free rect's
      // right or top edge is often an inner cut line, so filling it exactly would leave no saw gap.
      for (let i = 0; i < free.length; i++) {
        const kerfW = free[i].x + free[i].width >= sheetW - 1e-6 ? 0 : KERF;
        const kerfH = free[i].y + free[i].height >= sheetH - 1e-6 ? 0 : KERF;
        if (!fits(free[i], cand.w + kerfW, cand.h + kerfH)) continue;
        const consumeW = Math.min(cand.w + KERF, free[i].width);
        const consumeH = Math.min(cand.h + KERF, free[i].height);
        const s = score(free[i], consumeW, consumeH);
        if (!best || s < best.score) {
          best = { rectIdx: i, score: s, w: consumeW, h: consumeH, rotated: cand.rotated };
        }
      }
    }

    if (!best) {
      remaining.push(part);
      continue;
    }

    const rect = free[best.rectIdx];
    const actualW = best.rotated ? part.height : part.width;
    const actualH = best.rotated ? part.width : part.height;

    placed.push({
      id: part.id,
      name: part.name,
      label: part.label,
      x: rect.x,
      y: rect.y,
      width: actualW,
      height: actualH,
      rotated: best.rotated,
      material: part.material,
    });

    // Remove used rect and add splits (consume includes kerf when remnant remains)
    free.splice(best.rectIdx, 1);
    free.push(...splitFreeRect(rect, rect.x, rect.y, best.w, best.h));
    free = pruneFreeList(free);
  }

  return { placed, remaining };
}

/**
 * Where a w×h piece fits the empty area of a packed sheet (a kerf from every part; none at the factory edge), or null.
 * Any spot can slide left and down until it touches the edge or a part's kerf, so only those corners are tried.
 */
export function freeGapSpot(
  sheet: { width: number; height: number; parts: readonly { x: number; y: number; width: number; height: number }[] },
  w: number,
  h: number,
): { x: number; y: number } | null {
  if (w * h > sheet.width * sheet.height - sheet.parts.reduce((a, p) => a + p.width * p.height, 0) + 1e-6) return null;
  const xs = [0, ...sheet.parts.map((p) => p.x + p.width + KERF)].sort((a, b) => a - b);
  const ys = [0, ...sheet.parts.map((p) => p.y + p.height + KERF)].sort((a, b) => a - b);
  const clear = (x: number, y: number) =>
    sheet.parts.every(
      (p) => x >= p.x + p.width + KERF - 1e-6 || p.x >= x + w + KERF - 1e-6 || y >= p.y + p.height + KERF - 1e-6 || p.y >= y + h + KERF - 1e-6,
    );
  for (const y of ys) {
    for (const x of xs) {
      if (x + w <= sheet.width + 1e-6 && y + h <= sheet.height + 1e-6 && clear(x, y)) return { x, y };
    }
  }
  return null;
}

/** Trim strips whose grain does not show once fitted: the kick strip under a base, a toe kick, a plinth. */
const TRIM_STRIP = /\b(?:kick strip|toe ?kick|plinth)\b/i;

/**
 * I51's class: a short, grain-locked trim strip (long side fits across a sheet, short side at most a quarter of it),
 * the only part Yard turns across the grain, and only into an earlier sheet's free gap rather than buy a sheet for it.
 */
export function isTrimStrip(p: { name: string; width: number; height: number }): boolean {
  const long = Math.max(p.width, p.height);
  const short = Math.min(p.width, p.height);
  return TRIM_STRIP.test(p.name) && long <= DEFAULT_SHEET.height && short / long <= 0.25;
}

/**
 * Before a new sheet is opened, put each trim strip (isTrimStrip) that fits a free gap of an earlier sheet there, as
 * cut, else turned 90° and flagged crossGrain. Every other part keeps the packer's sheets and its grain.
 */
function fillGaps(
  sheets: { placed: PlacedPart[] }[],
  parts: NestPart[],
  order: PartOrder,
  size: { width: number; height: number },
): NestPart[] {
  const left: NestPart[] = [];
  for (const part of [...parts].sort(order)) {
    if (!isTrimStrip(part)) {
      left.push(part);
      continue;
    }
    let done = false;
    // As cut on any earlier sheet first; turned across the grain only when no earlier sheet takes it as cut.
    for (const rotated of [false, true]) {
      for (const sh of sheets) {
        const w = rotated ? part.height : part.width;
        const h = rotated ? part.width : part.height;
        const spot = freeGapSpot({ ...size, parts: sh.placed }, w, h);
        if (!spot) continue;
        sh.placed.push({ id: part.id, name: part.name, label: part.label, ...spot, width: w, height: h, rotated, material: part.material, ...(rotated ? { crossGrain: true } : {}) });
        done = true;
        break;
      }
      if (done) break;
    }
    if (!done) left.push(part);
  }
  return left;
}

/**
 * Nest parts onto standard 4x8 sheets (96" x 48"), grouped by material.
 */
export function nestParts(
  parts: NestPart[],
  sheetSize = DEFAULT_SHEET
): NestResult {
  const byMaterial = new Map<string, NestPart[]>();
  for (const p of parts) {
    const list = byMaterial.get(p.material) ?? [];
    list.push(p);
    byMaterial.set(p.material, list);
  }

  const sheets: NestSheet[] = [];
  const unplaced: NestPart[] = [];
  let sheetIndex = 0;

  // Every material: try each part order × fit rule and keep the fewest sheets (then the
  // fullest early sheets), so Buy never asks for a sheet a better layout does not need.
  const sheetArea = sheetSize.width * sheetSize.height;
  const packAll = (matParts: NestPart[], order: PartOrder, score: Scorer, gaps: boolean) => {
    const out: { placed: PlacedPart[] }[] = [];
    const lost: NestPart[] = [];
    let remaining = matParts;
    while (remaining.length > 0) {
      // I51: no sheet is opened for a trim strip that fits a free gap of an earlier sheet.
      if (gaps) remaining = fillGaps(out, remaining, order, sheetSize);
      if (remaining.length === 0) break;
      const { placed, remaining: still } = packSheet(remaining, sheetSize.width, sheetSize.height, order, score);
      if (placed.length === 0) {
        // Cannot place any more on a full sheet — give up on these
        lost.push(...still);
        break;
      }
      out.push({ placed });
      remaining = still;
    }
    return { out, lost };
  };
  for (const [material, matParts] of byMaterial) {
    let best: ReturnType<typeof packAll> | null = null;
    let bestKey: number[] = [];
    // I51: a trim strip moves into an earlier sheet's gap only when that saves a sheet; on a tie the grain-kept layout wins.
    for (const gaps of [false, true]) for (const order of ORDERS) {
      for (const score of SCORERS) {
        const r = packAll(matParts, order, score, gaps);
        // Fewest unplaced, then fewest sheets, then no strip moved, then the emptiest last sheet (more usable offcut).
        const last = r.out.length ? r.out[r.out.length - 1].placed.reduce((s, p) => s + p.width * p.height, 0) : 0;
        const key = [r.lost.length, r.out.length, gaps ? 1 : 0, last];
        const i = key.findIndex((v, k) => Math.abs(v - bestKey[k]) > 1e-6);
        const better = !best || (i >= 0 && key[i] < bestKey[i]);
        if (better) {
          best = r;
          bestKey = key;
        }
      }
    }
    for (const sh of best!.out) {
      const usedArea = sh.placed.reduce((s, p) => s + p.width * p.height, 0);
      sheets.push({
        index: ++sheetIndex,
        width: sheetSize.width,
        height: sheetSize.height,
        material,
        parts: sh.placed,
        usedArea,
        utilization: usedArea / sheetArea,
      });
    }
    unplaced.push(...best!.lost);
  }

  const avgUtil =
    sheets.length === 0
      ? 0
      : sheets.reduce((s, sh) => s + sh.utilization, 0) / sheets.length;

  return {
    sheets,
    unplaced,
    totalSheets: sheets.length,
    averageUtilization: avgUtil,
  };
}


/** True when both face edges fit a sheet in either rotation. */
export function fitsOnSheet(
  lengthIn: number,
  widthIn: number,
  sheet: { width: number; height: number } = DEFAULT_SHEET
): boolean {
  const a = Math.max(lengthIn, widthIn);
  const b = Math.min(lengthIn, widthIn);
  const sLong = Math.max(sheet.width, sheet.height);
  const sShort = Math.min(sheet.width, sheet.height);
  return a <= sLong + 1e-6 && b <= sShort + 1e-6;
}

/** Catalog id for a ply face — ¼″ vs ¾″, 4×8 vs 4×10. Never invent a size; pick the sheet that fits. */
export function plySheetCatalogId(lengthIn: number, widthIn: number, thicknessIn: number): string {
  const thin = thicknessIn <= 0.26;
  const on8 = fitsOnSheet(lengthIn, widthIn, DEFAULT_SHEET);
  if (thin) return on8 ? "plywood-1-4-4x8" : "plywood-1-4-4x10";
  return on8 ? "plywood-3-4-4x8" : "plywood-3-4-4x10";
}

function round8(n: number) {
  return Math.round(n * 8) / 8;
}

function spliceLabels(nx: number, ny: number): string[] {
  const labels: string[] = [];
  if (nx === 1 && ny === 1) return [""];
  if (ny === 1 && nx === 2) return ["lower", "upper"];
  if (nx === 1 && ny === 2) return ["left", "right"];
  if (ny === 1) {
    for (let i = 0; i < nx; i++) labels.push(`${i + 1}/${nx}`);
    return labels;
  }
  if (nx === 1) {
    for (let j = 0; j < ny; j++) labels.push(`${j + 1}/${ny}`);
    return labels;
  }
  const rowName = (i: number) => (nx === 2 ? (i === 0 ? "lower" : "upper") : `${i + 1}/${nx}`);
  const colName = (j: number) => (ny === 2 ? (j === 0 ? "left" : "right") : `${j + 1}/${ny}`);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) labels.push(`${rowName(i)}-${colName(j)}`);
  }
  return labels;
}

/**
 * Split one face rectangle into segments that each nest on the sheet (default 4×8).
 * Used so cut/buy lists never ask a stranger to cut a 120" panel from a 96" sheet.
 * Stick stock (narrow face ≤ 2") is left alone.
 */
export function splitFaceToSheet(
  lengthIn: number,
  widthIn: number,
  sheet: { width: number; height: number } = DEFAULT_SHEET
): { lengthIn: number; widthIn: number; part: string }[] {
  const L = round8(lengthIn);
  const W = round8(widthIn);
  if (Math.min(L, W) <= 2) return [{ lengthIn: L, widthIn: W, part: "" }];
  if (fitsOnSheet(L, W, sheet)) return [{ lengthIn: L, widthIn: W, part: "" }];

  type Cand = { nx: number; ny: number; x: number; y: number; count: number };
  const cands: Cand[] = [];
  for (const [x, y] of [
    [L, W],
    [W, L],
  ] as const) {
    for (let nx = 1; nx <= 8; nx++) {
      for (let ny = 1; ny <= 8; ny++) {
        if (nx * ny === 1) continue;
        const px = x / nx;
        const py = y / ny;
        if (fitsOnSheet(px, py, sheet)) {
          cands.push({ nx, ny, x, y, count: nx * ny });
        }
      }
    }
  }
  if (cands.length === 0) {
    // Last resort: chop the long edge to sheet long, short edge to sheet short.
    const sLong = Math.max(sheet.width, sheet.height);
    const sShort = Math.min(sheet.width, sheet.height);
    const a = Math.max(L, W);
    const b = Math.min(L, W);
    const nx = Math.max(1, Math.ceil(a / sLong - 1e-9));
    const ny = Math.max(1, Math.ceil(b / sShort - 1e-9));
    cands.push({ nx, ny, x: a, y: b, count: nx * ny });
  }
  cands.sort((a, b) => a.count - b.count || a.nx + a.ny - (b.nx + b.ny));
  const best = cands[0];
  const labels = spliceLabels(best.nx, best.ny);
  const out: { lengthIn: number; widthIn: number; part: string }[] = [];
  let li = 0;
  for (let i = 0; i < best.nx; i++) {
    for (let j = 0; j < best.ny; j++) {
      const px = round8(best.x / best.nx);
      const py = round8(best.y / best.ny);
      const lengthIn = Math.max(px, py);
      const widthIn = Math.min(px, py);
      out.push({ lengthIn, widthIn, part: labels[li++] ?? `${i + 1}-${j + 1}` });
    }
  }
  return out;
}

/**
 * Keep faces that fit 4×8 or 4×10 whole (buy the matching sheet).
 * Only splice when a face exceeds 4×10 — then split to fit 4×10 (or 4×8 if smaller).
 * Sticks (narrow face ≤ 2") unchanged.
 */
export function spliceCutListToSheet(cutList: CutLine[]): CutLine[] {
  const out: CutLine[] = [];
  for (const c of cutList) {
    if (Math.min(c.lengthIn, c.widthIn) <= 2) {
      out.push(c);
      continue;
    }
    if (fitsOnSheet(c.lengthIn, c.widthIn, DEFAULT_SHEET) || fitsOnSheet(c.lengthIn, c.widthIn, SHEET_10)) {
      out.push(c);
      continue;
    }
    // Prefer segments on 4×10 (taller stock); fall back to 4×8 splits.
    let segs = splitFaceToSheet(c.lengthIn, c.widthIn, SHEET_10);
    if (segs.length <= 1 && !segs[0]?.part) {
      segs = splitFaceToSheet(c.lengthIn, c.widthIn, DEFAULT_SHEET);
    }
    // If 4×10 still leaves one oversize piece, force 4×8 split.
    if (segs.some((s) => !fitsOnSheet(s.lengthIn, s.widthIn, SHEET_10))) {
      segs = splitFaceToSheet(c.lengthIn, c.widthIn, DEFAULT_SHEET);
    }
    for (const seg of segs) {
      out.push({
        ...c,
        id: `${c.id || c.label || c.name}|${seg.part || "splice"}`,
        name: seg.part ? `${c.name} · ${seg.part}` : c.name,
        lengthIn: seg.lengthIn,
        widthIn: seg.widthIn,
      });
    }
  }
  return out;
}

/**
 * Expand a cut list into individual NestPart instances for sheet packing.
 * Only non-whole sheet/board parts (house ply). Crafts with whole=true are skipped.
 * Thin backs (thickness < 1/2") are skipped — buy as separate 1/4" sheet.
 * Grain: longer edge prefers sheet long axis; rotation allowed for square-ish panels.
 */

/** Plywood / MDF / OSB faces. Dimensional lumber (2x6, 1x4) stays on the board buy. */
function isSheetGood(c: CutLine, strips = false): boolean {
  const blob = `${c.material ?? ""} ${c.name ?? ""}`;
  const sheetNamed = /ply|mdf|osb|chipboard|sheet good/i.test(blob);
  const lumberNamed = /\b[124]\s*[x×]\s*\d|\blumber\b|\bdowel\b|\bstick\b|\bpipe\b/i.test(blob);
  if (lumberNamed && !sheetNamed) return false;
  // Strips ripped from a named sheet (bottle rails, lips, cleats) come off the same sheet.
  if (sheetNamed) return strips ? c.widthIn > 0 && c.lengthIn > 0 : c.widthIn > 2 && c.lengthIn > 2;
  const thick = c.thicknessIn ?? 0.75;
  if (thick > 1) return false;
  return c.widthIn > 2 && c.lengthIn > 2;
}

export function cutListToNestParts(cutList: CutLine[], opts: { strips?: boolean } = {}): NestPart[] {
  const parts: NestPart[] = [];
  for (const c of cutList) {
    if (c.whole) continue;
    // Sheet goods only. A 2x6 is wider than 2" but it is a board, not a 4x8 face.
    if (!isSheetGood(c, !!opts.strips)) continue;

    // Thin backer (1/4" or thinner) does not belong on a 3/4" structural sheet.
    const thick = c.thicknessIn ?? 0.75;
    if (thick < MIN_NEST_THICKNESS) continue;

    // Face dimensions: length x width (thickness is the saw kerf axis, not nested)
    const w = Math.max(c.lengthIn, c.widthIn);
    const h = Math.min(c.lengthIn, c.widthIn);
    // One diagonal cut through a square blank yields two triangle shelves.
    const triangle = /^triangle shelf/i.test(c.name);
    const qty = triangle
      ? Math.max(1, Math.ceil((Math.floor(c.quantity) || 1) / 2))
      : Math.max(1, Math.floor(c.quantity) || 1);
    // ASCII material label — avoid Unicode fractions in PDF footers
    const material =
      c.material
        ?.replace(/¾/g, "3/4")
        .replace(/½/g, "1/2")
        .replace(/¼/g, "1/4")
        .replace(/″/g, "\"")
        .replace(/×/g, "x") || '3/4" plywood';
    for (let i = 0; i < qty; i++) {
      parts.push({
        id: `${c.id || c.label || "p"}-${i}`,
        name: c.name,
        label: c.label,
        width: w,
        height: h,
        material,
        // Allow rotate unless strongly grain-oriented long strip
        allowRotate: h / w > 0.25,
      });
    }
  }
  return parts;
}

/**
 * Nest a cut list onto 4×8, then 4×10 for faces that do not fit a 4×8.
 * Thin backs stay off both (cutListToNestParts skips them).
 */
export function nestCutList(cutList: CutLine[]): NestResult | null {
  const parts = cutListToNestParts(cutList);
  if (parts.length === 0) return null;
  const on8 = parts.filter((p) => fitsOnSheet(p.width, p.height, DEFAULT_SHEET));
  const on10 = parts.filter((p) => !fitsOnSheet(p.width, p.height, DEFAULT_SHEET));
  const nest8 = on8.length ? nestParts(on8, DEFAULT_SHEET) : null;
  const nest10 = on10.length ? nestParts(on10, SHEET_10) : null;
  if (!nest8 && !nest10) return null;
  if (!nest10) return nest8;
  if (!nest8) return nest10;
  const sheets = [...nest8.sheets, ...nest10.sheets].map((s, i) => ({ ...s, index: i + 1 }));
  const unplaced = [...nest8.unplaced, ...nest10.unplaced];
  const totalSheets = sheets.length;
  const averageUtilization =
    totalSheets === 0 ? 0 : sheets.reduce((sum, sh) => sum + sh.utilization, 0) / totalSheets;
  return { sheets, unplaced, totalSheets, averageUtilization };
}

/** Nest parts onto 4×8, and onto 4×10 for faces that do not fit a 4×8; one numbered result. */
function nestOn8And10(parts: NestPart[]): NestResult | null {
  if (parts.length === 0) return null;
  const on8 = parts.filter((p) => fitsOnSheet(p.width, p.height, DEFAULT_SHEET));
  const on10 = parts.filter((p) => !fitsOnSheet(p.width, p.height, DEFAULT_SHEET));
  const nest8 = on8.length ? nestParts(on8, DEFAULT_SHEET) : null;
  const nest10 = on10.length ? nestParts(on10, SHEET_10) : null;
  const sheets = [...(nest8?.sheets ?? []), ...(nest10?.sheets ?? [])].map((s, i) => ({ ...s, index: i + 1 }));
  const unplaced = [...(nest8?.unplaced ?? []), ...(nest10?.unplaced ?? [])];
  const totalSheets = sheets.length;
  const averageUtilization = totalSheets === 0 ? 0 : sheets.reduce((sum, sh) => sum + sh.utilization, 0) / totalSheets;
  return { sheets, unplaced, totalSheets, averageUtilization };
}

/** The plan's sheet nest: ¾" structural sheets and ¼" backer sheets, from one cut list. */
export interface PlanSheetNest {
  /** Structural sheet goods (½"–2" thick): every face and every strip ripped from the sheet. */
  sheets: NestResult | null;
  /** Thin backer (under ½"), on its own sheets — never nested with structural ply. */
  backer: NestResult | null;
}

/** Named solid boards (Pine 1×4, Oak 1×4 …) are boards, not sheet goods. */
export function isNamedBoardMaterial(material?: string): boolean {
  return /^[A-Z][a-z]+ 1×\d+$/.test(material ?? "");
}

/** A cut line whose stock is a sheet good (plywood, chipboard …): by its stock id, not by its name. */
export function isSheetStockCut(c: Pick<CutLine, "id" | "material">): boolean {
  const id = (c.id ?? "").split("|")[0];
  if (/^(?:plywood-|chipboard-|mdf-|hardboard-|osb-)/.test(id)) return true;
  if (/^lumber-/.test(id)) return false;
  return /plywood|chipboard|\bmdf\b|hardboard/i.test(c.material ?? "");
}

/** A leg bought as lumber (2×2, 4×4, named boards). A leg drawn on a sheet good is a sheet part. */
export function isLumberLegCut(c: CutLine): boolean {
  return /^leg$/i.test(c.name) && !isSheetStockCut(c);
}

/** Lumber legs, 2× bearers and named solid boards are bought as lumber — never nested on a sheet. */
function sheetNestable(c: CutLine): boolean {
  if (c.whole) return false;
  // Frame glazing and a craft backer are cut from their own small sheets on Buy, apart from the plywood nest.
  if (/^(?:acrylic-sheet|frame-glass|chipboard-sheet)\|/.test(c.id ?? "")) return false;
  if (isLumberLegCut(c)) return false;
  if (/^lumber-2x(?:4|6|8|10|12)-\d+\|/.test(c.id ?? "")) return false;
  if (isNamedBoardMaterial(c.material)) return false;
  return true;
}

/**
 * One sheet nest for the whole plan. Buy's sheet count, the sheet layout in the plan, the PDF
 * cut diagrams, and the cut steps all read this result, so they always show the same sheets.
 * Strips cut from the sheet (rails, lips, cleats) are placed on it too.
 */
export function planSheetNest(cutList: CutLine[]): PlanSheetNest {
  const ok = cutList.filter(sheetNestable);
  const own = ownThinSheet(ok);
  // Thin parts: promote the thickness so the sheet-good filter takes it. A part of the build's own 1/4" sheet nests on that sheet;
  // a backer nests on its own sheets.
  const promote = (c: CutLine) => ({ ...c, thicknessIn: MIN_NEST_THICKNESS, material: c.material || '1/4" plywood' });
  const thin = ok.filter((c) => (c.thicknessIn ?? 0.75) < MIN_NEST_THICKNESS);
  // A laminated part of the build's own 1/4" sheet (a 3/4" top glued from 3 layers) takes one blank per layer on that sheet.
  const layers = (c: CutLine) => (own(c.id) ? { ...c, quantity: (Math.floor(c.quantity) || 1) * Math.max(1, Math.round((c.thicknessIn ?? 0.75) / 0.25)) } : c);
  const structural = [...ok.filter((c) => (c.thicknessIn ?? 0.75) >= MIN_NEST_THICKNESS && (c.thicknessIn ?? 0) < 2).map(layers), ...thin.filter((c) => own(c.id)).map(promote)];
  return {
    sheets: nestOn8And10(cutListToNestParts(structural, { strips: true })),
    backer: nestOn8And10(cutListToNestParts(thin.filter((c) => !own(c.id)).map(promote), { strips: true })),
  };
}

/**
 * A build cut from 1/4" plywood nests its laminated 1/2" parts on that 1/4" sheet. Its single-layer 1/4" parts are the same
 * sheet, not a backer bought apart (#629 F4). True for a stock id (any size) of a 1/4" sheet that also carries a 1/2"+ part.
 */
export function ownThinSheet(parts: { id?: string; thicknessIn?: number }[]): (id?: string) => boolean {
  const family = (id?: string) => (id ?? "").split("|")[0].replace(/-\d+x\d+$/, "");
  const own = new Set<string>(parts.filter((c) => (c.thicknessIn ?? 0.75) >= MIN_NEST_THICKNESS).map((c) => family(c.id)).filter((f) => f === "plywood-1-4"));
  return (id) => own.has(family(id));
}

/** Sheet count per size for Buy (4×8 vs 4×10) from the one plan nest. */
export function nestSheetCounts(nest: NestResult | null): { on8: number; on10: number; unplaced: NestPart[] } {
  const sheets = nest?.sheets ?? [];
  return {
    on8: sheets.filter((s) => Math.max(s.width, s.height) <= 96 + 1e-6).length,
    on10: sheets.filter((s) => Math.max(s.width, s.height) > 96 + 1e-6).length,
    unplaced: nest?.unplaced ?? [],
  };
}

/** Sheet count per stock family (catalog id without its size, else the sheet's material) and size, in nest order. */
export function nestSheetsByStock(nest: NestResult | null): { stock: string; on8: number; on10: number }[] {
  const out = new Map<string, { stock: string; on8: number; on10: number }>();
  for (const s of nest?.sheets ?? []) {
    const stock = sheetStockOf(s);
    const g = out.get(stock) ?? { stock, on8: 0, on10: 0 };
    if (sheetSizeKey(s) === "4x8") g.on8++;
    else g.on10++;
    out.set(stock, g);
  }
  return [...out.values()];
}

/** A nest sheet's stock family: its first part's catalog id without the size, else the sheet's material. */
function sheetStockOf(s: NestSheet): string {
  const id = String(s.parts[0]?.id ?? "").split("|")[0];
  return /^(?:plywood|mdf|chipboard|hardboard|osb)-.+-\d+x\d+$/.test(id) ? id.replace(/-\d+x\d+$/, "") : s.material;
}

function sheetSizeKey(s: NestSheet): "4x8" | "4x10" {
  return Math.max(s.width, s.height) <= 96 + 1e-6 ? "4x8" : "4x10";
}

/**
 * The Buy row's name for the stock a nest sheet is cut from (same stock and size key Buy counts by), so a sheet
 * diagram names what the list buys ('15/32" BC exterior plywood 4×8', not the generic '1/2" Plywood 4x8').
 * Null when no Buy row carries that stock and size; the caller keeps the sheet's own material.
 */
export function sheetBuyName(s: NestSheet, bom: readonly { name: string; catalogId?: string; unit?: string }[]): string | null {
  const key = `${sheetStockOf(s)}-${sheetSizeKey(s)}`;
  return bom.find((b) => b.catalogId === key && /^sheets?$/.test(b.unit ?? ""))?.name ?? null;
}

/** Cut lines with a piece the nest turned across the grain say so (I51), so the grain is never a surprise at the saw. */
export function flagCrossGrain(cutList: CutLine[], nest: NestResult | null): CutLine[] {
  const turned = new Map<string, number>();
  for (const p of (nest?.sheets ?? []).flatMap((s) => s.parts)) if (p.crossGrain && p.label) turned.set(p.label, (turned.get(p.label) ?? 0) + 1);
  return cutList.map((c) => {
    const n = c.label ? turned.get(c.label) ?? 0 : 0;
    if (!n) return c;
    // When only some of a row's pieces are turned, say how many, so the rest are still cut with the grain.
    const note = n < c.quantity ? `Cut ${n} of ${c.quantity} across the grain from a sheet offcut` : "Cut across the grain from a sheet offcut";
    return { ...c, notes: c.notes ? `${c.notes}. ${note}` : note };
  });
}

export const SHEET_4X8 = DEFAULT_SHEET;
export const SHEET_4X10 = SHEET_10;
export const BLADE_KERF = KERF;

/** 96×48 → "4x8". ASCII — PDF footers cannot rely on Unicode multiply. */
export function sheetSizeLabel(sheet: { width: number; height: number }): string {
  const a = Math.max(1, Math.round((sheet.width || 96) / 12));
  const b = Math.max(1, Math.round((sheet.height || 48) / 12));
  return `${Math.min(a, b)}x${Math.max(a, b)}`;
}
