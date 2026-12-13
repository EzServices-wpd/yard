/**
 * Honesty guards — a lying house build must fail or auto-correct
 * before the bench presents it as the plan.
 *
 * Not a noun program. No wineRack.ts. Typed facts win.
 */
import { createId } from "@/lib/utils";
import { aabbOfPanels, aabbSize, type Aabb3 } from "./geometry";
import { detectProgram, parseBrief } from "./fitted";
import { detectHouseFamily, isFreestandingTallStorage, mediaIdentityLabel, tableTopShape, wantsShoes, isWallMediaLedge, isPlatformBed, isBunkBed, isLoftBed, isBedsideShelf, isPlanterBox, isCoatHookBoard, isFoldingTable, isHangingArmoire, isGarmentRack } from "./family";
import { boxPhrase } from "./inchText";
import { hasExplicitSize } from "./promptHelpers";
import { figureIdentityLabel } from "./weekendFamily";
import { mattressDeck } from "./fittedParse";
import { deskWidthFromPrompt, tableSpanFromPrompt, openingWidthFromPrompt, stampTypedAxesTitle, stripSizeStamp, isOpeningStoragePrompt, isClassDefaultDensifyPrompt, typedClassDefaultAxes, normalizeUserPrompt, spokenDiameterInches } from "./voiceHonesty";
import { placePair, standingHeightOfTriple, tripleOrderLegend } from "./sizePhrases";
import { withoutCountGrid } from "./countGrid";
import { peelStockThickness } from "./stockThicknessRead";
import { lippedShelfYs } from "./shelfLips";
import type { BuildPlan, FittedSpec, Panel, YardProject } from "./types";

export const STOCK_TOL = 0.75;

export type HonestyGuard = "size" | "mount" | "rack" | "table";

export type HonestyIssue = {
  guard: HonestyGuard;
  message: string;
  /** Rebuild the fitted spec when local HUD/parts fixes cannot make the geometry honest. */
  rebuild?: boolean;
};

export type TypedExtents = {
  width?: number;
  height?: number;
  depth?: number;
  labeled: { width: boolean; height: boolean; depth: boolean };
};

export type HonestyReport = {
  ok: boolean;
  issues: HonestyIssue[];
  typed: TypedExtents | null;
};

const P = 0.75;

const LUMBER_STOCK =
  /\b(?:[124]\s*[x×]\s*(?:2|4|6|8|10|12)|1x2|1\s*[x×]\s*3|1x3|1x4|1x6|1x8|1x12|2x2|2x4|2x6|2x8|2x10|2x12|4x4)(?:\s*[x×]\s*\d+)?(?:\s*(?:ft|foot|feet|in|inch|inches))?(?:'s|s)?\b/gi;

function stripLumber(s: string) {
  return s.replace(LUMBER_STOCK, " ");
}

function pickLabeled(text: string, axis: RegExp): number | undefined {
  const m = text.match(
    new RegExp(
      String.raw`(\d+(?:\.\d+)?)\s*(?:in|inch|inches|")?\s*(?:${axis.source})\b`,
      "i",
    ),
  );
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  return Number.isFinite(n) ? n : undefined;
}

/** "24 h" / "24\" H" — a bare axis letter after the number (space or unit required, so "3d" is not depth). */
function pickLetter(text: string, letter: "w" | "h" | "d"): number | undefined {
  const m = text.match(new RegExp(String.raw`(\d+(?:\.\d+)?)(?:\s*(?:in|inch|inches|")\s*|\s+)${letter}\b(?![-'])`, "i"));
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  return Number.isFinite(n) ? n : undefined;
}

function unlabeledTriple(text: string): { a: number; b: number; c?: number } | null {
  // Same skip as triple(): a unitless pair on a count noun is a grid, not this size.
  const m = stripLumber(withoutCountGrid(text)).match(
    /(\d+(?:\.\d+)?)\s*(?:in|inch|inches|")?\s*(?:x|by|×)\s*(\d+(?:\.\d+)?)(?:\s*(?:in|inch|inches|")?\s*(?:x|by|×)\s*(\d+(?:\.\d+)?))?/i,
  );
  if (!m) return null;
  const a = parseFloat(m[1]);
  const b = parseFloat(m[2]);
  const c = m[3] ? parseFloat(m[3]) : undefined;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const rawC = c != null && Number.isFinite(c) ? c : undefined;
  const peeled = peelStockThickness(a, b, rawC);
  // A third number this small is stock thickness on every frame, a table included. It is not the
  // leg height and not the depth. A real third number on a legged frame keeps the historical order.
  const legged = /\b(?:tables?|benche?s?|stools?)\b/i.test(text);
  const split = peeled.thick != null ? { a: peeled.a, b: peeled.b } : legged ? { a, b, c: rawC } : peeled;
  if (split.a <= 4 && split.b <= 12 && (split.c == null || split.c <= 16)) return null;
  return { a: split.a, b: split.b, c: split.c };
}

/** A ground-plan bed sold by the foot ("4x8 raised bed") reads a bare small pair as feet; 1x/2x names and "from 4x4" stay stock. */
export function footprintFeet(text: string): { a: number; b: number } | null {
  const lower = text.toLowerCase();
  if (!isPlanterBox(lower)) return null;
  // The first pair that reads as a footprint in feet wins; a board size before it ("cedar 2x6") is the stock.
  for (const m of lower.matchAll(/(?<!\b(?:from|of|with|using|in)\s+)\b(\d{1,2})\s*(?:'|ft|feet|foot)?\s*(?:x|by|×)\s*(\d{1,2})\b(?!\s*(?:"|in\b|inch|board|lumber|stud|post|sheet|ply|cedar|pine|redwood|s\b))/g)) {
    const a = +m[1], b = +m[2];
    if (a > 2 && a <= 12 && b <= 12) return { a: a * 12, b: b * 12 };
  }
  return null;
}

/**
 * A bare size triple ("8x6x7", no wide/deep/tall) is read in a per-class order. One short note names the
 * order this build used, read off the model: each typed number is matched to the axis it landed on.
 */
export function axisOrderNote(prompt: string, overall: { width: number; height: number; depth: number }): string | null {
  const t = normalizeUserPrompt(prompt).replace(/×/g, "x").replace(/″/g, '"');
  if (/\b(?:wide|width|deep|depth|tall|high|height|long|length|diameter|across)\b/i.test(t)) return null;
  const trip = unlabeledTriple(t);
  if (!trip || trip.c == null) return null;
  const axes = ["width", "depth", "height"] as const;
  // The model first; a build that could not land the numbers (whole sticks) falls back to the typed read.
  const te = typedExtents(prompt);
  const read = te ? { width: te.width ?? NaN, height: te.height ?? NaN, depth: te.depth ?? NaN } : null;
  for (const [unit, box] of [[1, overall], [12, overall], [1, read]] as const) {
    if (!box) continue;
    const left = [...axes];
    const order = [trip.a, trip.b, trip.c].map((n) => {
      const i = left.findIndex((ax) => Math.abs(box[ax] - n * unit) < 0.07);
      return i < 0 ? null : left.splice(i, 1)[0];
    });
    if (order.every(Boolean)) {
      const fmt = (n: number) => String(+n.toFixed(3));
      return `Read ${fmt(trip.a)}x${fmt(trip.b)}x${fmt(trip.c)} as ${order.join(" × ")}${unit === 12 ? " in feet" : ""}. Type wide / deep / tall to change it.`;
    }
  }
  return null;
}

/** Axes the prompt actually named. Defaults from parseBrief do not count. */
/** A bed size equal to the named mattress's own dimension is the mattress, not the frame: the frame builds around it. */
function mattressFree(t: TypedExtents | null, prompt: string): TypedExtents | null {
  const mat = t && /\bbed\b/i.test(prompt) ? mattressDeck(prompt.toLowerCase()) : null;
  const lower = prompt.toLowerCase();
  const bed = isPlatformBed(lower) || isBunkBed(lower) || isLoftBed(lower);
  if (!t || (!mat && !bed)) return t;
  const out = { ...t, labeled: { ...t.labeled } } as TypedExtents;
  if (mat) for (const k of ["width", "depth"] as const) if (out[k] === mat.length || out[k] === mat.width) { delete out[k]; out.labeled[k] = false; }
  if (!bed) return out;
  // A bed lies along W: 'long' (read as depth) is model W and 'wide' (read as width) is model D.
  const [w, d, lw, ld] = [out.width, out.depth, out.labeled.width, out.labeled.depth];
  if (d == null) delete out.width; else out.width = d;
  if (w == null) delete out.depth; else out.depth = w;
  out.labeled.width = ld; out.labeled.depth = lw;
  return out;
}

export function typedExtents(prompt: string): TypedExtents | null {
  prompt = normalizeUserPrompt(prompt);
  const bareTable = tableSpanFromPrompt(prompt);
  if (
    !hasExplicitSize(prompt) &&
    !/\d+(?:\.\d+)?\s*(?:wide|tall|high|deep|long|width|height|depth|length)/i.test(prompt) &&
    !Number.isFinite(bareTable) &&
    !Number.isFinite(spokenDiameterInches(prompt))
  ) {
    const trip = unlabeledTriple(prompt);
    const feet = footprintFeet(prompt);
    if (feet) return { width: feet.a, depth: feet.b, labeled: { width: true, height: false, depth: true } };
    if (!trip) return null;
  }
  // "2 tall" in "3 across 2 tall cubbies" is the row count, already skipped by triple().
  const t = withoutCountGrid(prompt.replace(/×/g, "x").replace(/″/g, '"'));
  const lower = t.toLowerCase();
  // Keywords bind first (wide / tall / deep / long, letter H, diameter); position only fills what is left.
  const diameter = spokenDiameterInches(t);
  const dia = Number.isFinite(diameter) ? diameter : undefined;
  const labeledWide = pickLabeled(t, /wide|width/) ?? dia;
  const labeledLong = pickLabeled(t, /long|length/);
  const height = pickLabeled(t, /tall|high|height/) ?? pickLetter(t, "h");
  const depth = pickLabeled(t, /deep|depth/) ?? dia;
  const saidAxis =
    /wide|width|deep|depth|tall|high|height|long|length/.test(lower) || dia != null || height != null;
  const trip = unlabeledTriple(t);
  const program = detectProgram(lower);

  // Beds: wide × long × tall → W × D(length) × H. Tables: long×wide is plan length×plan-width.
  let width = labeledWide;
  let depthOut = depth;
  if (isPlatformBed(lower) || isBunkBed(lower) || isLoftBed(lower) || isBedsideShelf(lower)) {
    if (labeledWide != null) width = labeledWide;
    if (labeledLong != null) depthOut = labeledLong;
  } else if (labeledLong != null) {
    width = labeledLong;
    if (labeledWide != null) depthOut = labeledWide;
  }

  // Bare desk width — same as parseBrief: "60\" desk … 30 deep × 29 tall" is W60 not W30.
  if (width == null && /\b(?:writing\s+)?desk\b/.test(lower)) {
    const deskW = deskWidthFromPrompt(t);
    if (Number.isFinite(deskW)) width = deskW;
  }

  // Bare table span — "70 inch table" is typed width, not the 40" class default.
  if (width == null && program === "table") {
    const span = tableSpanFromPrompt(t);
    if (Number.isFinite(span)) width = span;
  }

  // Bare storage/opening width — "31.5 inch linen closet" must not fall through to stock bay 36.
  if (width == null) {
    const openingW = openingWidthFromPrompt(t);
    if (Number.isFinite(openingW)) width = openingW;
  }

  const out: TypedExtents = {
    width,
    height,
    depth: depthOut,
    labeled: {
      width: width != null,
      height: height != null,
      depth: depthOut != null,
    },
  };

  if (!saidAxis && trip) {
    // One unlabeled order: width × depth × height, the same order the header prints.
    // A folding table is the exception the laundry guard pins (48×36×24 is 36 tall × 24 deep).
    // Oval/square bare triples are already long × wide × tall → W × D × H.
    // Closet / wardrobe / pantry stay opening order (W × H × D).
    // Fitted-to-opening unlabeled triples are also W × H × D (bookshelf 36×84×12 opening).
    const openingFit =
      /fitted\s+to/.test(lower) ||
      /\b(?:the\s+)?opening\s+is\b/.test(lower) ||
      /\b(?:the\s+)?hole\s+is\b/.test(lower) ||
      (/\bopening\b/.test(lower) &&
        /bookcase|bookshelf|closet|alcove|niche|built-?in|fitted/.test(lower));
    // An armoire or a garment rack is freestanding furniture (W × D × H), not an opening, even on the wardrobe class.
    const hangingFurniture = program === "wardrobe" && !/\b(?:wardrobe|closet)\b/.test(lower) && (isHangingArmoire(lower) || isGarmentRack(lower));
    const furniture =
      (hangingFurniture || (program !== "closet" && program !== "wardrobe" && program !== "pantry")) &&
      !openingFit;
    if (trip.c != null) {
      if (program === "table") {
        const shape = tableTopShape(lower);
        if (shape === "oval" || shape === "square") {
          if (shape === "square" && Math.abs(trip.a - trip.b) < 0.05) {
            out.width = trip.a;
            out.depth = trip.a;
            out.height = trip.c;
          } else {
            out.width = trip.a;
            out.depth = trip.b;
            out.height = trip.c;
          }
        } else if (isFoldingTable(lower)) {
          // Pinned with the laundry folding table: the middle number is the height.
          out.width = trip.a;
          out.height = trip.b;
          out.depth = trip.c;
        } else {
          out.width = trip.a;
          out.depth = trip.b;
          out.height = trip.c;
        }
      } else if (furniture) {
        out.width = trip.a;
        out.depth = trip.b;
        out.height = trip.c;
      } else {
        out.width = trip.a;
        out.height = trip.b;
        out.depth = trip.c;
      }
      out.labeled = { width: true, height: true, depth: true };
    } else if (program === "table" || isPlanterBox(lower)) {
      // "70 in by 28 in" and "4 foot by 8 foot" raised bed are the plan, not a tall wall.
      // Height stays the class default (dining 30 / coffee 18 / planter ~16).
      out.width = trip.a;
      out.depth = trip.b;
      out.height = undefined;
      out.labeled = { width: true, height: false, depth: true };
    } else if (furniture && trip.b <= 36 && trip.a >= trip.b) {
      out.width = trip.a;
      out.depth = trip.b;
      out.labeled = { width: true, height: false, depth: true };
    } else {
      out.width = trip.a;
      out.height = trip.b;
      out.labeled = { width: true, height: true, depth: false };
    }
  }

  // A place pair binds by the kind of place. An opening is width × height. A surface is width × depth.
  // Spoken axis words stay. A triple is not a place pair, so release's order is untouched.
  const place = placePair(t);
  if (place && !(trip && trip.c != null)) {
    const spokenH = height != null;
    const spokenD = depth != null;
    out.width = place.width;
    out.labeled.width = true;
    if (place.otherAxis === "height") {
      if (!spokenH) {
        out.height = place.other;
        out.labeled.height = true;
      }
      if (!spokenD) {
        delete out.depth;
        out.labeled.depth = false;
      }
    } else {
      if (!spokenD) {
        out.depth = place.other;
        out.labeled.depth = true;
      }
      if (!spokenH) {
        delete out.height;
        out.labeled.height = false;
      }
    }
  }

  // Bookcase: the taller of the last two numbers is the height, not an 84" depth.
  if (!saidAxis && program === "bookcase" && trip && trip.c != null) {
    const taller = Math.max(trip.b, trip.c);
    const shallower = Math.min(trip.b, trip.c);
    if (taller >= 36 && shallower <= 24 && taller >= shallower + 12) {
      out.width = trip.a;
      out.height = taller;
      out.depth = shallower;
      out.labeled = { width: true, height: true, depth: true };
    }
  }

  // Same standing-height read as parseBrief, so the HUD does not snap a tall carcase back onto its side.
  if (trip && trip.c != null && isFreestandingTallStorage(lower)) {
    const axisLabeled = labeledWide != null || labeledLong != null || height != null || depth != null;
    const openingFit =
      /fitted\s+to/.test(lower) ||
      /\b(?:the\s+)?opening\s+is\b/.test(lower) ||
      /\b(?:the\s+)?hole\s+is\b/.test(lower) ||
      (/\bopening\b/.test(lower) && /bookcase|bookshelf|closet|alcove|niche|built-?in|fitted/.test(lower));
    if (!axisLabeled && !openingFit) {
      const legend = tripleOrderLegend(lower);
      const byLegend = legend
        ? (Object.fromEntries(legend.map((ax, i) => [ax, [trip.a, trip.b, trip.c][i]])) as { width: number; height: number; depth: number })
        : null;
      const stood = byLegend ?? standingHeightOfTriple(trip.a, trip.b, trip.c);
      // Same width-slot guard as parseBrief: the first typed number stays the width.
      if (stood && (byLegend || Math.abs(trip.a - stood.height) >= 0.05)) {
        out.width = stood.width;
        out.height = stood.height;
        out.depth = stood.depth;
        out.labeled = { width: true, height: true, depth: true };
      }
    }
  }

  // "70 x 28 x 30h" — the h suffix is height, not the laundry middle slot.
  const hSuffix = t.match(/(\d+(?:\.\d+)?)h\b/i);
  if (program === "table" && trip && trip.c != null && hSuffix && Math.abs(parseFloat(hSuffix[1]) - trip.c) < 0.05) {
    out.width = trip.a;
    out.depth = trip.b;
    out.height = trip.c;
    out.labeled = { width: true, height: true, depth: true };
  }

  // Square/oval + labeled tall on a bare-looking triple: remaining slots are plan W×D.
  // "square dining 36 × 36 × 30 tall" → W=D=36 H=30 (matches parseBrief).
  if (
    saidAxis &&
    trip &&
    trip.c != null &&
    program === "table" &&
    out.height != null &&
    (tableTopShape(lower) === "oval" || tableTopShape(lower) === "square")
  ) {
    const shape = tableTopShape(lower);
    const near = (a: number, b: number) => Math.abs(a - b) < 0.05;
    const slots = [trip.a, trip.b, trip.c];
    const heightHits = slots
      .map((n, i) => (near(n, out.height!) ? i : -1))
      .filter((i) => i >= 0);
    const hi = heightHits.length ? heightHits[heightHits.length - 1] : -1;
    if (hi >= 0) {
      const plan = slots.filter((_, i) => i !== hi);
      if (plan.length === 2) {
        if (shape === "square" && Math.abs(plan[0] - plan[1]) < 0.05) {
          out.width = plan[0];
          out.depth = plan[0];
        } else {
          out.width = plan[0];
          out.depth = plan[1];
        }
        out.labeled = { width: true, height: true, depth: true };
      }
    }
  }

  if (out.width == null && out.height == null && out.depth == null) return null;
  return out;
}

export function nearInch(a: number, b: number, tol = STOCK_TOL) {
  return Math.abs(a - b) <= tol;
}

export function rackIntent(prompt: string): "spice" | "wine" | "jar" | "bottle" | null {
  const lower = prompt.toLowerCase();
  if (/spice/.test(lower) && /rack/.test(lower)) return "spice";
  if (/wine/.test(lower) && /rack/.test(lower)) return "wine";
  if (/\bjar/.test(lower) && /rack|shelf|ledge/.test(lower)) return "jar";
  if (/bottle/.test(lower) && /rack|shelf/.test(lower)) return "bottle";
  const hit = detectHouseFamily(prompt);
  if (hit?.affordances.includes("jar-lips")) return "jar";
  if (hit?.affordances.includes("bottle-rails")) return "bottle";
  return null;
}

export function wantsRackAffordance(prompt: string) {
  return rackIntent(prompt) != null;
}

/** Shelves that are glued / screwed (shoe cubbies, jar/wine racks, media open shelves, hung cabinets with doors) — never sell adjustable shelf pins. */
export function wantsFixedGlueShelves(project: YardProject): boolean {
  const prompt = project.prompt ?? "";
  const lower = prompt.toLowerCase();
  // A figure's shelves are part of the body. They fasten. They do not sit on pins.
  if (figureIdentityLabel(lower)) return true;
  if (wantsRackAffordance(prompt)) return true;
  // Corner-unit shelves are glued and screwed through both wall panels / onto cleats.
  if (project.fitted?.unit?.corner) return true;
  if (project.fitted?.unit?.odd) return true;
  if (project.fitted?.affordances?.includes("cubbies")) return true;
  // TV / media open consoles: dado/screw shelves, not pin-shelf bookcases.
  if (project.fitted?.program === "media") return true;
  // Freestanding leg tables: spoken lower shelf sits on shelf rails (screwed), never pin-shelf.
  if (project.fitted?.program === "table") return true;
  if (project.panels.some((p) => /shelf\s*rail/i.test(p.name))) return true;
  if (mediaIdentityLabel(lower)) return true;
  // Wall hung cabinet with a door — fixed interior shelves, not "do not glue" pin language.
  // Bookcases stay pin-adjustable unless notes/affordances say otherwise.
  if (project.fitted?.family === "hung-cabinet") {
    const doors =
      project.fitted.affordances?.includes("door") ||
      !!project.fitted.unit?.doors ||
      project.panels.some((p) => p.type === "door");
    if (doors) return true;
  }
  if (project.panels.some((p) => /shoe shelf|cubby divider|jar lip|bottle rail|^deck$|^tier \d+ deck$/i.test(p.name))) return true;
  if (project.notes.some((n) => /not bookcase pin shelves|do not pin them|glue the shelves|glue and screw in place|fixed shelves, glued/i.test(n))) return true;
  if (wantsShoes(lower)) return true;
  return false;
}


export function hasRackAffordance(project: YardProject) {
  return project.panels.some(
    (p) => /(?:jar )?lip|bottle rail/i.test(p.name) || (p.type === "rail" && /lip|bottle/i.test(p.name)),
  );
}

const WALL_LANG =
  /wall[- ]?hung|wall[- ]?mount|hang(?:s|ing)? on (?:the )?wall|floating\s+shel|spice|wine|coat rack|medicine|ironing|range\s*hood|(?:^|[^a-z])hood(?:[^a-z]|$)/i;

export function isWallHung(project: YardProject) {
  const hit = detectHouseFamily(project.prompt ?? "");
  // Coat rack + bench is a floor seat — never force wall from the words "coat rack".
  if (hit?.family === "seat") return false;
  if (project.assumptions.installMode === "wall") return true;
  if (hit?.mount === "wall" || hit?.family === "hung-open" || hit?.family === "hung-cabinet") return true;
  const blob = `${project.prompt ?? ""} ${project.name ?? ""}`;
  if (/coat/.test(blob.toLowerCase()) && /bench/.test(blob.toLowerCase())) return false;
  if (WALL_LANG.test(blob)) return true;
  return rackIntent(project.prompt ?? "") != null;
}

/** Floor-box instructions that must not appear on a wall-hung build. */
export function hasFloorBoxLie(text: string) {
  const t = text.toLowerCase();
  if (/do not mark (?:a |the )?footprint on the floor/.test(t)) return false;
  if (/this hangs on the wall/.test(t) && /footprint/.test(t)) return false;
  return (
    /mark the footprint on the floor/.test(t) ||
    /mark a footprint on the floor/.test(t) ||
    /freestanding rectangle\. mark the footprint/.test(t) ||
    /shim the feet/.test(t) ||
    /shim feet if the floor/.test(t) ||
    /mark the rectangle on the floor/.test(t) ||
    /(?:^|\.\s*)freestanding\s/.test(t)
  );
}

function envelopePanels(project: YardProject): Panel[] {
  return project.panels.filter((p) => {
    if (p.type === "rail") return false;
    if ((p.yaw ?? 0) !== 0 && p.type !== "top" && p.type !== "counter") return false;
    return (
      p.type === "top" ||
      p.type === "bottom" ||
      p.type === "upright" ||
      p.type === "counter" ||
      p.type === "back" ||
      p.type === "kick" ||
      p.type === "shelf" ||
      p.type === "door" ||
      p.type === "drawer" ||
      p.type === "deck"
    );
  });
}

export function presentedExtents(project: YardProject): { width: number; height: number; depth: number } {
  const unit = project.fitted?.unit;
  return {
    width: unit?.width ?? project.overall.width,
    height: unit?.height ?? project.overall.height,
    depth: unit?.depth ?? project.overall.depth,
  };
}

function sizeMismatch(
  typed: TypedExtents,
  got: { width: number; height: number; depth: number },
  where: string,
): HonestyIssue | null {
  const bits: string[] = [];
  if (typed.labeled.width && typed.width != null && !nearInch(got.width, typed.width)) {
    bits.push(`W ${got.width}" ≠ typed ${typed.width}"`);
  }
  if (typed.labeled.height && typed.height != null && !nearInch(got.height, typed.height)) {
    bits.push(`H ${got.height}" ≠ typed ${typed.height}"`);
  }
  if (typed.labeled.depth && typed.depth != null && !nearInch(got.depth, typed.depth)) {
    bits.push(`D ${got.depth}" ≠ typed ${typed.depth}"`);
  }
  if (!bits.length) return null;
  return { guard: "size", message: `${where}: ${bits.join(", ")}`, rebuild: where === "envelope" };
}


function isTableProject(project: YardProject) {
  return project.fitted?.program === "table" || project.fitted?.family === "table";
}

function xzOverlap(a: Aabb3, b: Aabb3, eps = 0.2) {
  return !(a.maxX < b.minX - eps || a.minX > b.maxX + eps || a.maxZ < b.minZ - eps || a.minZ > b.maxZ + eps);
}

function tableLegs(project: YardProject) {
  return project.panels.filter((p) => p.type === "upright" && /^leg\b/i.test(p.name));
}

function tableRails(project: YardProject) {
  return project.panels.filter((p) => p.type === "rail" || /^apron\b/i.test(p.name));
}

/**
 * Table aprons must sit under the top, span post-to-post, and never float or
 * run past the legs. Do not snap HUD to hide this — rebuild the geometry.
 */
export function tableBraceIssues(project: YardProject): HonestyIssue[] {
  if (!isTableProject(project)) return [];
  const issues: HonestyIssue[] = [];
  const tops = project.panels.filter((p) => p.type === "top");
  const legs = tableLegs(project);
  const rails = tableRails(project);
  if (!tops.length || !legs.length) return issues;

  const topBox = aabbOfPanels(tops);
  const legBox = aabbOfPanels(legs);
  const railBox = rails.length ? aabbOfPanels(rails) : null;
  const slop = STOCK_TOL;

  if (topBox && railBox) {
    if (
      railBox.minX < topBox.minX - slop ||
      railBox.maxX > topBox.maxX + slop ||
      railBox.minZ < topBox.minZ - slop ||
      railBox.maxZ > topBox.maxZ + slop
    ) {
      issues.push({
        guard: "table",
        message: `Apron/brace AABB exceeds the top (${(railBox.maxX - railBox.minX).toFixed(1)}" × ${(railBox.maxZ - railBox.minZ).toFixed(1)}" vs ${(topBox.maxX - topBox.minX).toFixed(1)}" × ${(topBox.maxZ - topBox.minZ).toFixed(1)}").`,
        rebuild: true,
      });
    }
  }

  if (legBox && railBox) {
    if (
      railBox.minX < legBox.minX - slop ||
      railBox.maxX > legBox.maxX + slop ||
      railBox.minZ < legBox.minZ - slop ||
      railBox.maxZ > legBox.maxZ + slop
    ) {
      issues.push({
        guard: "table",
        message: "Apron/brace extends past the legs.",
        rebuild: true,
      });
    }
  }

  const legBoxes = legs
    .map((p) => ({ p, b: aabbOfPanels([p]) }))
    .filter((x): x is { p: Panel; b: Aabb3 } => x.b != null);

  for (const rail of rails) {
    const rb = aabbOfPanels([rail]);
    if (!rb) continue;
    const hits = legBoxes.filter((l) => xzOverlap(rb, l.b));
    if (hits.length < 2) {
      issues.push({
        guard: "table",
        message: `${rail.name} does not terminate at two legs.`,
        rebuild: true,
      });
      continue;
    }
    if (legs.length === 4) {
      const cxs = hits.map((h) => h.p.position.x + h.p.size.width / 2);
      const czs = hits.map((h) => h.p.position.z + h.p.size.depth / 2);
      const shareX = Math.abs(cxs[0] - cxs[1]) <= 0.6;
      const shareZ = Math.abs(czs[0] - czs[1]) <= 0.6;
      if (!shareX && !shareZ) {
        issues.push({
          guard: "table",
          message: `${rail.name} is a diagonal, not a post-to-post perimeter rail.`,
          rebuild: true,
        });
      }
    }
    if (legs.length === 3 && Math.abs(rail.yaw ?? 0) > 0.05) {
      // Chord must not read as a radial spoke (center Y). Long axis follows yaw
      // under Three.js R_y: (cos θ, −sin θ). Radial from rail center toward origin
      // should be ~orthogonal to that axis.
      const yaw = rail.yaw ?? 0;
      const ax = Math.cos(yaw);
      const az = -Math.sin(yaw);
      const rcx = rail.position.x + rail.size.width / 2;
      const rcz = rail.position.z + rail.size.depth / 2;
      const rn = Math.hypot(rcx, rcz) || 1;
      const radialDot = Math.abs((ax * -rcx + az * -rcz) / rn);
      if (radialDot > 0.7) {
        issues.push({
          guard: "table",
          message: `${rail.name} is radial toward the center, not a post-to-post chord.`,
          rebuild: true,
        });
      }
    }
  }

  return issues;
}

export function inspectHonesty(project: YardProject, plan?: BuildPlan | null): HonestyReport {
  const issues: HonestyIssue[] = [];
  const prompt = project.prompt ?? "";
  const pocketWonky =
    !!project.pocket &&
    ((project.pocket.walls.leftAngleDeg ?? 0) > 0.2 || (project.pocket.walls.rightAngleDeg ?? 0) > 0.2);
  const skipSize = pocketWonky || project.kind === "opening" || !project.fitted;

  const typed = skipSize ? null : mattressFree(typedExtents(prompt), prompt);
  if (typed && project.fitted) {
    const hud = sizeMismatch(typed, project.overall, "HUD");
    if (hud) issues.push(hud);
    const unit = sizeMismatch(typed, project.fitted.unit, "plan unit");
    if (unit) issues.push(unit);
    const env = aabbOfPanels(envelopePanels(project));
    if (env) {
      const envIssue = sizeMismatch(typed, aabbSize(env), "envelope");
      if (envIssue) issues.push(envIssue);
    }
  }

  if (isWallHung(project)) {
    const blobs: string[] = [...project.notes];
    if (plan) {
      for (const s of plan.instructions) blobs.push(s.title, s.description, s.tips ?? "");
      for (const b of plan.bom) blobs.push(b.name, b.notes ?? "");
    }
    if (blobs.some((t) => hasFloorBoxLie(t))) {
      issues.push({
        guard: "mount",
        message: "Wall-hung build talks like a floor box (footprint / shim feet).",
      });
    }
  }

  const intent = rackIntent(prompt);
  if (intent && project.fitted) {
    if (!hasRackAffordance(project)) {
      issues.push({
        guard: "rack",
        message: `${intent} rack has no lips or bottle rails — pin-shelf bookcase is a fail.`,
        rebuild: true,
      });
    }
    if (plan?.bom.some((b) => /shelf pin/i.test(b.name))) {
      issues.push({
        guard: "rack",
        message: `${intent} rack Buy list still has shelf pins.`,
      });
    }
  }
  if (wantsFixedGlueShelves(project) && plan?.bom.some((b) => /shelf pin/i.test(b.name))) {
    issues.push({
      guard: "rack",
      message: "Fixed/glued shelves (shoe cubbies or rack lips) still sell shelf pins.",
    });
  }

  issues.push(...tableBraceIssues(project));

  return { ok: issues.length === 0, issues, typed };
}

function snapName(
  name: string,
  w: number,
  h: number,
  d: number,
  typed?: TypedExtents | null,
  prompt?: string | null,
) {
  const cleaned = stripSizeStamp(name);
  const label = cleaned || name;
  // Class-default densify: bare (no digits) + partial typed axes share stampTypedAxesTitle densify.
  // Bare prompts often have null typedExtents — still must not re-full-stamp densified envelope.
  if (prompt && isClassDefaultDensifyPrompt(prompt)) {
    const labeled = typed?.labeled ?? typedClassDefaultAxes(prompt);
    if (!(labeled.width && labeled.height && labeled.depth)) {
      return stampTypedAxesTitle(label, labeled, { width: w, height: h, depth: d }, typed ?? undefined);
    }
  }
  const anyLabeled =
    Boolean(typed?.labeled.width || typed?.labeled.height || typed?.labeled.depth);
  const allLabeled =
    Boolean(typed?.labeled.width && typed?.labeled.height && typed?.labeled.depth);
  if (typed && !allLabeled && anyLabeled) {
    return stampTypedAxesTitle(label, typed.labeled, { width: w, height: h, depth: d }, typed);
  }
  return `${label} ${boxPhrase(w, d, h)}`;
}

function injectRackRails(project: YardProject): YardProject {
  const prompt = project.prompt ?? "";
  if (/cabinet/.test(prompt.toLowerCase()) && !/\bracks?\b/.test(prompt.toLowerCase())) return project;
  const intent = rackIntent(prompt);
  if (!intent || hasRackAffordance(project)) return project;
  const shelves = project.panels.filter((p) => p.type === "shelf");
  if (!shelves.length) return project;
  const wine = intent === "wine" || intent === "bottle";
  const lipH = wine ? 1.5 : 1.25;
  const label = wine ? "Bottle rail" : "Jar lip";
  const skipLast = wine && shelves.length > 1;
  const extras: Panel[] = [];
  let ordered = [...shelves].sort((a, b) => a.position.y - b.position.y);
  // A lip on the top shelf may not stand over the uprights: re-space the shelves evenly with the top one dropped by the
  // lip (shared rule with the fitted racks), so its top edge is flush with the unit's top.
  const unitTop = Math.max(project.overall.height, ...project.panels.filter((p) => p.type === "upright").map((p) => p.position.y + p.size.height));
  const top = ordered[ordered.length - 1];
  let moved: Map<string, number> | null = null;
  if (!skipLast && top.position.y + top.size.height + lipH > unitTop + 1 / 16) {
    const ys = lippedShelfYs(unitTop, ordered.length, top.size.height, lipH, ordered[0].position.y);
    moved = new Map(ordered.map((s, i) => [s.id, ys[i]]));
    ordered = ordered.map((s) => ({ ...s, position: { ...s.position, y: moved!.get(s.id)! } }));
  }
  ordered.forEach((shelf, i) => {
    if (skipLast && i === ordered.length - 1) return;
    extras.push({
      id: createId("rail"),
      type: "rail",
      name: `${label} ${i + 1}`,
      position: {
        x: shelf.position.x,
        y: shelf.position.y + shelf.size.height,
        z: shelf.position.z + Math.max(0, shelf.size.depth - P),
      },
      size: { width: shelf.size.width, height: lipH, depth: P },
      materialId: shelf.materialId,
    });
  });
  if (!extras.length) return project;
  const kind = wine ? "Wine rack" : intent === "spice" || intent === "jar" ? "Spice rack" : "Rack";
  const u = project.fitted?.unit;
  const W = u?.width ?? project.overall.width;
  const H = u?.height ?? project.overall.height;
  const D = u?.depth ?? project.overall.depth;
  const name = project.name.match(/spice|wine|rack/i) ? project.name : `${kind} ${boxPhrase(W, D, H)}`;
  return {
    ...project,
    name,
    panels: [...project.panels.map((p) => (moved?.has(p.id) ? { ...p, position: { ...p.position, y: moved.get(p.id)! } } : p)), ...extras],
    assumptions: { ...project.assumptions, installMode: "wall" },
    notes: [
      ...project.notes.filter((n) => !/honesty: rack/i.test(n)),
      `Honesty: added ${extras.length} ${wine ? "bottle rails" : "jar lips"} so the rack cannot be a pin-shelf bookcase.`,
    ],
  };
}

function snapHud(project: YardProject, typed: TypedExtents): YardProject {
  if (!project.fitted) return project;
  const unit = { ...project.fitted.unit };
  let changed = false;
  if (typed.labeled.width && typed.width != null && !nearInch(unit.width, typed.width)) {
    unit.width = typed.width;
    changed = true;
  }
  if (typed.labeled.height && typed.height != null && !nearInch(unit.height, typed.height)) {
    unit.height = typed.height;
    changed = true;
  }
  if (typed.labeled.depth && typed.depth != null && !nearInch(unit.depth, typed.depth)) {
    unit.depth = typed.depth;
    changed = true;
  }
  const overall = {
    width: typed.labeled.width && typed.width != null ? typed.width : project.overall.width,
    height: typed.labeled.height && typed.height != null ? typed.height : project.overall.height,
    depth: typed.labeled.depth && typed.depth != null ? typed.depth : project.overall.depth,
  };
  const hudDrift =
    !nearInch(project.overall.width, overall.width) ||
    !nearInch(project.overall.height, overall.height) ||
    !nearInch(project.overall.depth, overall.depth);
  if (!changed && !hudDrift) return project;
  const name = snapName(project.fitted.name || project.name, overall.width, overall.height, overall.depth, typed, project.prompt);
  const opening = project.fitted.opening
    ? {
        ...project.fitted.opening,
        width: overall.width,
        height: overall.height,
        depth: overall.depth,
      }
    : project.opening;
  return {
    ...project,
    name,
    overall,
    opening: opening ?? project.opening,
    fitted: { ...project.fitted, name, unit, opening: opening ?? project.fitted.opening },
    notes: [
      ...project.notes.filter((n) => !/honesty: typed size/i.test(n)),
      `Honesty: typed size wins — HUD ${boxPhrase(overall.width, overall.depth, overall.height)}.`,
    ],
  };
}

/** Floor hardware a wall hang does not stand on. A plinth stays (it is the bottle-row base, not a toe kick). Base feet stay when the prompt typed them. */
function floorOnlyPart(panel: Panel, prompt: string): boolean {
  const name = panel.name.trim();
  if (/^plinth\b/i.test(name)) return false;
  if (/^(?:front |back |left |right )?(?:toe[- ]?kicks?|toekicks?|kick strips?)(?: \d+)?$/i.test(name)) return true;
  if (/^kick supports?(?: \d+)?$/i.test(name)) return true;
  if (/^levelers?(?: \d+)?$/i.test(name)) return true;
  if (/^(?:floor |furniture |nylon )?glides?(?: \d+)?$/i.test(name) && /\bglides?\b/i.test(name)) return true;
  if (/^base (?:foot|feet)(?: \d+)?$/i.test(name)) return !/\bbase\s+feet\b|\bwith\s+feet\b|\bon\s+feet\b/i.test(prompt);
  return panel.type === "kick" && /\b(?:toe[- ]?kick|toekick|kick)\b/i.test(name);
}

/** Drop the floor-standing clauses. The sentences that remain are ones the floor recipe already wrote. */
function stripFloorStanding(note: string): string {
  return note
    .replace(/\s*Stands on its own on the floor\.?/gi, "")
    .replace(/\s+and a toe[- ]?kick\b/gi, "")
    .replace(/;\s*3½"\s*toekick\./gi, ".")
    .replace(/\s*—\s*level it on the floor/gi, "");
}

function dropFloorOnly(project: YardProject): YardProject {
  const prompt = project.prompt ?? "";
  const panels = project.panels.filter((p) => !floorOnlyPart(p, prompt));
  const notes = project.notes.map(stripFloorStanding).map((n) => n.replace(/\s{2,}/g, " ").replace(/\s+\./g, ".").trim()).filter(Boolean);
  if (panels.length === project.panels.length && notes.join("\n") === project.notes.join("\n")) return project;
  return { ...project, panels, notes };
}

function forceWallMount(project: YardProject): YardProject {
  if (!isWallHung(project)) return project;
  const stripped = dropFloorOnly(project);
  if (stripped.assumptions.installMode === "wall") return stripped;
  return {
    ...stripped,
    assumptions: { ...stripped.assumptions, installMode: "wall" },
    notes: [
      ...stripped.notes.filter((n) => !/honesty: wall/i.test(n)),
      "Honesty: this hangs on the wall — not a floor box.",
    ],
  };
}

function correctedSpec(project: YardProject, typed: TypedExtents | null): FittedSpec | null {
  if (!project.fitted) return null;
  const local = parseBrief(project.prompt ?? "");
  const intent = rackIntent(project.prompt ?? "");
  if (intent && local) return local;
  if (!typed) return local;
  const unit = { ...project.fitted.unit };
  if (typed.labeled.width && typed.width != null) unit.width = typed.width;
  if (typed.labeled.height && typed.height != null) unit.height = typed.height;
  if (typed.labeled.depth && typed.depth != null) unit.depth = typed.depth;
  const opening = {
    ...project.fitted.opening,
    width: unit.width,
    height: unit.height,
    depth: unit.depth,
  };
  return {
    ...project.fitted,
    name: snapName(project.fitted.name || project.name, unit.width, unit.height, unit.depth, typed, project.prompt),
    unit,
    opening,
  };
}

function applyLocalFixes(project: YardProject): YardProject {
  const pocketWonky =
    !!project.pocket &&
    ((project.pocket.walls.leftAngleDeg ?? 0) > 0.2 || (project.pocket.walls.rightAngleDeg ?? 0) > 0.2);
  if (pocketWonky || project.kind === "opening") return project;
  if (!project.fitted && !project.panels.length) return project;
  // Corner-unit class owns its geometry (triangle / quarter-round plates, wall panels or cleats).
  // A rectangular-carcase rebuild would silently flatten the corner.
  if (project.fitted?.unit?.corner) return project;
  if (project.fitted?.unit?.odd) return project;
  let next = project;
  const tableLie = tableBraceIssues(next).length > 0;
  const typed = mattressFree(typedExtents(next.prompt ?? ""), next.prompt ?? "");
  // Do not snap HUD to hide a table apron/brace geometry lie — rebuild instead.
  if (typed && next.fitted && !tableLie && !isCoatHookBoard(next.prompt ?? "")) next = snapHud(next, typed);
  next = forceWallMount(next);
  next = injectRackRails(next);
  return next;
}

/**
 * After a fitted build is produced: snap HUD, inject rack lips, force wall mount.
 * Rebuild via the existing fitted pipeline when the geometry itself is the lie.
 */
export function enforceHonesty(
  project: YardProject,
  opts: { rebuild?: (spec: FittedSpec) => YardProject; honorUnit?: boolean } = {},
): YardProject {
  const pocketWonky =
    !!project.pocket &&
    ((project.pocket.walls.leftAngleDeg ?? 0) > 0.2 || (project.pocket.walls.rightAngleDeg ?? 0) > 0.2);
  if (pocketWonky || project.kind === "opening") return project;
  if (!project.fitted && !project.panels.length) return project;

  // Measure just typed W×H×D. That is the typed fact — do not snap back to the old prompt sizes.
  if (opts.honorUnit) {
    let next = project;
    next = forceWallMount(next);
    next = injectRackRails(next);
    return next;
  }

  const report = inspectHonesty(project);
  const needsRebuild = report.issues.some((i) => i.rebuild);
  if (needsRebuild && opts.rebuild && project.fitted) {
    const spec = correctedSpec(project, report.typed);
    if (spec) return applyLocalFixes(opts.rebuild(spec));
  }
  return applyLocalFixes(project);
}

function scrubFloorLanguage(text: string, prompt?: string) {
  let out = text
    .replace(
      /Freestanding rectangle\. Mark the footprint on the floor\. Check it is square\./gi,
      "This hangs on the wall — do not mark a footprint on the floor. Find two studs.",
    )
    .replace(
      /Mark the footprint on the floor\. Check it is square\./gi,
      "Find two studs. This hangs on the wall — do not mark a footprint on the floor.",
    )
    .replace(/Mark the footprint on the floor\./gi, "Do not mark a footprint on the floor.")
    .replace(/Mark a footprint on the floor\./gi, "Do not mark a footprint on the floor.")
    .replace(/Shim the feet until it does not rock\./gi, "Hang it on studs. Do not shim feet on the floor.")
    .replace(
      /If it sits on a floor that is out, shim the feet[^.]*\./gi,
      "Lag into studs. Do not treat this as a floor box.",
    )
    .replace(/Shim the feet if the floor is out[^.]*\./gi, "Lag into studs. Do not treat this as a floor box.")
    .replace(/This (\w+) sits on the floor\./gi, "This $1 hangs on the wall.")
    .replace(/Mark the rectangle on the floor\.\s*/gi, "This hangs on the wall — do not mark a footprint on the floor. Find two studs. ")
    .replace(/(^|\.\s*)Freestanding\s+(\w)/g, (_m, lead: string, c: string) => `${lead}${c.toUpperCase()}`);
  // Wall media ledge: keep 55" TV stand footprint clear below (open below) in hang copy.
  if (prompt && isWallMediaLedge(prompt.toLowerCase()) && !/clear below|open below|stand footprint clear/.test(out)) {
    out = out.replace(
      /Find two studs\./i,
      'Find two studs. Keep the TV stand footprint clear below the ledge — open below.',
    );
    if (!/clear below|open below/.test(out)) {
      out = `${out} Keep the TV stand footprint clear below the ledge — open below.`;
    }
  }
  return out;
}

/** Rewrite a plan that still talks like a floor box or lists shelf pins on a rack. */
export function honestPlan(project: YardProject, plan: BuildPlan): BuildPlan {
  const wall = isWallHung(project);
  const rack = rackIntent(project.prompt ?? "") != null;
  const fixedShelves = wantsFixedGlueShelves(project);
  const spliced = plan.cutList.filter((c) => / · /.test(c.name));
  const spliceFamilies = new Set(spliced.map((c) => c.name.replace(/\s·\s.*$/, "").trim()));
  let instructions = plan.instructions;
  if (wall || rack || fixedShelves) {
    instructions = instructions.map((s) => {
      if (!wall) return s;
      const blob = `${s.title} ${s.description} ${s.tips ?? ""}`;
      let next = s;
      if (hasFloorBoxLie(blob) || /confirm the footprint/i.test(s.title)) {
        next = {
          ...s,
          title: s.title.replace(/Confirm the footprint/i, "Confirm the hang"),
          description: scrubFloorLanguage(s.description, project.prompt),
          tips: s.tips ? scrubFloorLanguage(s.tips, project.prompt) : s.tips,
        };
      }
      // Media ledge hang copy may already be scrubbed (no floor-box lie) — still stamp clear-below.
      if (isWallMediaLedge((project.prompt ?? "").toLowerCase())) {
        const d = next.description ?? "";
        if (!/clear below|open below|stand footprint clear/.test(d)) {
          next = {
            ...next,
            description: /Find two studs\./i.test(d)
              ? d.replace(
                  /Find two studs\./i,
                  "Find two studs. Keep the TV stand footprint clear below the ledge — open below.",
                )
              : `${d} Keep the TV stand footprint clear below the ledge — open below.`,
          };
        }
      }
      return next;
    });
  }
  // Replace cut-claim lines for spliced families with the honest cut-list segments.
  if (spliceFamilies.size) {
    instructions = instructions.map((s) => ({
      ...s,
      description: scrubSplicedCutClaims(s.description, plan.cutList, spliceFamilies),
      tips: s.tips ? scrubSplicedCutClaims(s.tips, plan.cutList, spliceFamilies) : s.tips,
    }));
  }
  if (spliced.length) {
    const names = [...spliceFamilies].slice(0, 6);
    const already = instructions.some((s) => /join sheet splices/i.test(s.title));
    if (!already) {
      const joinStep = {
        step: 0,
        title: "Join sheet splices before assembly",
        description:
          `These faces do not fit one sheet, so the cut list splits them into segments: ${names.join(", ")}. ` +
          "Butt the matching edges, glue, and screw (or biscuit) from the waste face so the finished face reads as one panel. Sand the joint flush, then build as usual.",
        tips: 'A stranger cannot cut a panel larger than the sheet — the splice is the honest cut.',
      };
      const cutIdx = instructions.findIndex((s) => /cut the|cut list|circular saw/i.test(`${s.title} ${s.description}`));
      const at = cutIdx >= 0 ? cutIdx + 1 : Math.min(1, instructions.length);
      instructions = [...instructions.slice(0, at), joinStep, ...instructions.slice(at)];
    }
  }
  // If the buy list includes 4×10, cut steps must not say everything comes from 4×8.
  const buys10 = plan.bom.some(
    (b) =>
      /4\s*[×x]\s*10/i.test(b.name) ||
      b.catalogId === "plywood-3-4-4x10" ||
      b.catalogId === "plywood-1-4-4x10",
  );
  if (buys10) {
    instructions = instructions.map((s) => {
      const hay = `${s.title} ${s.description}`;
      const namesBoth = /4\s*[×x]\s*10/i.test(hay) && /4\s*[×x]\s*8/i.test(hay);
      let title = s.title;
      if (/cut the/i.test(title) && !namesBoth) {
        title = title.replace(/4\s*[×x]\s*8/gi, "sheet goods").replace(/Plywood sheet goods/i, "plywood");
      }
      let description = s.description;
      if (!namesBoth) {
        description = description.replace(
          /3\/4"\s*Plywood\s*4\s*[×x]\s*8/gi,
          '3/4" plywood — use 4×10 for full-height faces and 4×8 for the rest (see buy list)',
        );
      }
      description = description.replace(
        /take this cut list to the lumber aisle and have them cut the sheets/gi,
        "take this cut list to the lumber aisle — full-height faces need 4×10 sheets, smaller faces fit 4×8",
      );
      const tips =
        s.tips && !namesBoth ? s.tips.replace(/4\s*[×x]\s*8(?!0)/gi, "the buy-list sheet size") : s.tips;
      return { ...s, title, description, tips };
    });
  }
  // Always renumber so inserted steps never show "undefined".
  instructions = instructions.map((s, i) => ({ ...s, step: i + 1 }));
  const bom = rack || fixedShelves ? plan.bom.filter((b) => !/shelf pin/i.test(b.name)) : plan.bom;
  return { ...plan, instructions, bom };
}

/** Swap oversize "Name — L × W × T" cut claims for spliced cut-list lines a stranger can saw. */
function scrubSplicedCutClaims(text: string, cutList: BuildPlan["cutList"], families: Set<string>): string {
  return text.replace(
    /([A-Za-z][A-Za-z0-9 .\/-]{0,40}?)\s*—\s*(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)"/g,
    (all, name: string, a: string, b: string, c: string) => {
      const family = String(name)
        .replace(/^(Left|Right|Center|Upper|Lower|Front|Rear|Top|Bottom)\s+/i, "")
        .trim();
      const hit = [...families].find(
        (f) => f.toLowerCase() === family.toLowerCase() || f.toLowerCase() === String(name).trim().toLowerCase(),
      );
      if (!hit) return all;
      const dims = [Number(a), Number(b), Number(c)].sort((x, y) => y - x);
      // Only rewrite when the claimed face cannot fit a 4×10 (120×48).
      if (dims[0] <= 120 + 1e-6 && dims[1] <= 48 + 1e-6) return all;
      const segs = cutList.filter((c) => c.name === hit || c.name.startsWith(`${hit} ·`));
      if (!segs.length) return all;
      return segs
        .map((c) => `${c.name} — ${c.lengthIn} × ${c.widthIn} × ${c.thicknessIn}"`)
        .join("; ");
    },
  );
}
