/**
 * One slat geometry. Laying a slat and testing it call these functions, so
 * "touches" and "bridges" are the same gap the recipe compiler uses.
 */
import { CONTACT_GAP } from "../contact";

export type InchBox = { x: number; y: number; z: number; w: number; h: number; d: number };

export function boxesMeet(a: InchBox, b: InchBox, gap = CONTACT_GAP): boolean {
  const sep = (a0: number, as: number, b0: number, bs: number) => Math.max(a0 - (b0 + bs), b0 - (a0 + as));
  return Math.max(sep(a.x, a.w, b.x, b.w), sep(a.y, a.h, b.y, b.h), sep(a.z, a.d, b.z, b.d)) <= gap;
}

/** A floor, lid, or top slat bridges when it meets a left carrier and a right carrier. */
export function slatBridges(slat: InchBox, left: InchBox[], right: InchBox[]): boolean {
  return left.length > 0 && right.length > 0 && left.some((wall) => boxesMeet(slat, wall)) && right.some((wall) => boxesMeet(slat, wall));
}

export function panelBox(panel: { position: { x: number; y: number; z: number }; size: { width: number; height: number; depth: number } }): InchBox {
  return { x: panel.position.x, y: panel.position.y, z: panel.position.z, w: panel.size.width, h: panel.size.height, d: panel.size.depth };
}

/** A lumber face wider than one board, or a flat panel longer than 24 inches and wider than the board face. */
export function needsSlats(box: InchBox, face: number): boolean {
  const sorted = [box.w, box.h, box.d].sort((a, b) => a - b);
  const flat = box.h <= box.w && box.h <= box.d;
  return sorted[1] > 24.25 || (flat && sorted[2] > 24.25 && sorted[1] > face + 0.25);
}

/**
 * Split a panel into boards. "sides" keeps the width so every board meets the
 * left and the right wall. "floor" keeps the height so every board stands on the floor.
 */
export function laySlats(box: InchBox, face: number, bridge: "sides" | "floor"): InchBox[] {
  if (!needsSlats(box, face)) return [box];
  const board = Math.min(face, 5.5);
  const axis: "w" | "h" | "d" = bridge === "sides" ? (box.d >= box.h ? "d" : "h") : (box.w >= box.d ? "w" : "d");
  const span = axis === "w" ? box.w : axis === "h" ? box.h : box.d;
  const n = Math.max(2, Math.round(span / board));
  const gap = 0.25;
  const slat = Math.max(board * 0.5, (span - gap * (n - 1)) / n);
  return Array.from({ length: n }, (_, i) => {
    const next = { ...box };
    if (axis === "w") { next.w = slat; next.x = i === n - 1 ? box.x + box.w - slat : box.x + i * (slat + gap); }
    if (axis === "h") { next.h = slat; next.y = i === n - 1 ? box.y + box.h - slat : box.y + i * (slat + gap); }
    if (axis === "d") { next.d = slat; next.z = i === n - 1 ? box.z + box.d - slat : box.z + i * (slat + gap); }
    return next;
  });
}
