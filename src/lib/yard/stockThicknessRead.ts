/**
 * A trailing number this small, under a real footprint, is a stock thickness, not the object's height.
 * "14x10x1.5" is 14 by 10 with 1 1/2 inch stock. "30x12x72" stays width, depth and height.
 */
export function peelStockThickness(a: number, b: number, c?: number): { a: number; b: number; c?: number; thick?: number } {
  if (c != null && c > 0 && c <= 2 && Math.max(a, b) >= 12 && c < Math.min(a, b) / 4) return { a, b, thick: c };
  return { a, b, ...(c != null ? { c } : {}) };
}
