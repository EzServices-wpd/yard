/**
 * A typed sliding / bypass / slider door count is how many leaves cross the opening.
 * It is not the bay count. A count that would make a strip keeps the widest count that
 * still meets the door-width floor, and the build says so.
 */
import { doorFaceAsk, LEAF_GAP } from "./hingedLeaf";
import { NUM, readCount, type Count } from "./countWords";
import { inchFrac } from "./inchText";
import { P } from "./fittedShared";

/**
 * Bypass leaves overlap by this much where they pass (hingedLeaf bypassDoors).
 * Kept here so the floor uses the width those leaves will actually be cut to.
 */
const BYPASS_OVERLAP = 0.875;

/**
 * A hinged leaf narrower than this is a strip, not a door (frontSections LEAF_MIN).
 * A sliding leaf uses the same floor: it still has to carry a pull.
 */
export const SLIDING_LEAF_MIN = 10.5;

/** The leaf width bypassDoors cuts for `n` leaves across an outer width with `ply` uprights. */
export function bypassLeafWidth(outerW: number, n: number, ply = P): number {
  const clear = outerW - 2 * ply - 2 * LEAF_GAP.reveal;
  const count = Math.max(1, n);
  return (clear + (count - 1) * BYPASS_OVERLAP) / count;
}

/** Most leaves that stay at least the floor wide, from 1 up to `cap`. */
export function slidingLeavesThatFit(outerW: number, cap: number, ply = P): number {
  const top = Math.max(1, Math.min(8, Math.round(cap)));
  for (let n = top; n >= 1; n--) {
    if (bypassLeafWidth(outerW, n, ply) + 1e-6 >= SLIDING_LEAF_MIN) return n;
  }
  return 1;
}

/** Face and finish words that can sit between a typed count and "doors" ("3 sliding glass doors", "2 frosted bypass doors"). */
const FACE_WORD = "(?:sliding|bypass|slider|glass|glazed|frosted|mirrored|mirror|clear|wood|wooden|solid|slatted|louvered|louvred|shaker|flat|painted|reeded|fluted|caned|cane|rattan|panel|plywood)";
const COUNT_WORD = `\\d+|${Object.keys(NUM).join("|")}`;
const numberOf = (w: string) => (/\d/.test(w) ? parseInt(w, 10) : NUM[w]);

/**
 * The typed door count on a sliding ask. Face words between the count and "doors" are part of the same ask,
 * and "a pair of" / "two pairs of" doors is two leaves a pair.
 */
export function askedSlidingCount(prompt: string): Count | null {
  const lower = prompt.toLowerCase();
  const plain = readCount(lower, "doors?");
  if (plain) return plain;
  const faced = lower.match(new RegExp(`(?<![\\d/.x×-])(?<!\\d\\s)\\b(${COUNT_WORD})[\\s-]+(?:${FACE_WORD}[\\s-]+){1,3}doors?\\b`));
  if (faced) return { n: numberOf(faced[1]), words: faced[0], at: faced.index ?? 0 };
  const pair = lower.match(new RegExp(`\\b(a|${COUNT_WORD})\\s+pairs?\\s+of\\s+(?:${FACE_WORD}[\\s-]+){0,3}doors?\\b`));
  if (pair) return { n: 2 * (pair[1] === "a" ? 1 : numberOf(pair[1])), words: pair[0], at: pair.index ?? 0 };
  return null;
}

export type SlidingDoorLayout = { count: number; note: string | null };

/**
 * Leaf count for one opening. Not a sliding ask, or no typed count: `fallback` (bays, or a pair on a wide box).
 * A typed sliding count that fits is used as-is. One that would be a strip is cut back to the floor.
 */
export function slidingDoorLayout(prompt: string, outerW: number, fallback: number, ply = P): SlidingDoorLayout {
  if (!doorFaceAsk(prompt).sliding) return { count: fallback, note: null };
  const asked = askedSlidingCount(prompt);
  if (!asked || asked.n < 1 || asked.n > 8) return { count: fallback, note: null };
  const count = slidingLeavesThatFit(outerW, asked.n, ply);
  if (count === asked.n) return { count, note: null };
  const built = count === 1 ? "1 door is" : `${count} doors are`;
  return {
    count,
    note: `You asked for ${asked.words}. ${built} built: each door stays at least ${inchFrac(SLIDING_LEAF_MIN)}" wide, and ${asked.n} would be narrower than that across this opening.`,
  };
}
