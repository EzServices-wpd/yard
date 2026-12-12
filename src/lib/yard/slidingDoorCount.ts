/**
 * A typed sliding / bypass / slider door count is how many leaves cross the opening.
 * It is not the bay count. A count that would make a strip keeps the widest count that
 * still meets the door-width floor, and the build says so.
 */
import { doorFaceAsk, LEAF_GAP } from "./hingedLeaf";
import { readCount } from "./countWords";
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

export type SlidingDoorLayout = { count: number; note: string | null };

/**
 * Leaf count for one opening. Not a sliding ask, or no typed count: `fallback` (bays, or a pair on a wide box).
 * A typed sliding count that fits is used as-is. One that would be a strip is cut back to the floor.
 */
export function slidingDoorLayout(prompt: string, outerW: number, fallback: number, ply = P): SlidingDoorLayout {
  if (!doorFaceAsk(prompt).sliding) return { count: fallback, note: null };
  const asked = readCount(prompt.toLowerCase(), "doors?");
  if (!asked || asked.n < 1 || asked.n > 8) return { count: fallback, note: null };
  const count = slidingLeavesThatFit(outerW, asked.n, ply);
  if (count === asked.n) return { count, note: null };
  const built = count === 1 ? "1 door is" : `${count} doors are`;
  return {
    count,
    note: `You asked for ${asked.words}. ${built} built: each door stays at least ${inchFrac(SLIDING_LEAF_MIN)}" wide, and ${asked.n} would be narrower than that across this opening.`,
  };
}
