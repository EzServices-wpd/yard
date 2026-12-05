/**
 * A trailing number this small, under a real footprint, is a stock thickness, not the object's height.
 * "14x10x1.5" is 14 by 10 with 1 1/2 inch stock. "30x12x72" stays width, depth and height.
 */
export function peelStockThickness(a: number, b: number, c?: number): { a: number; b: number; c?: number; thick?: number } {
  if (c != null && c > 0 && c <= 2 && Math.max(a, b) >= 12 && c < Math.min(a, b) / 4) return { a, b, thick: c };
  return { a, b, ...(c != null ? { c } : {}) };
}

const U = String.raw`\s*(?:in|inch|inches|"|″)?\s*`;
const N = String.raw`(\d+(?:\.\d+)?)`;
const TRIPLE = new RegExp(`${N}${U}(?:x|by|×)${U}${N}${U}(?:x|by|×)${U}${N}`, "i");

/** A trailing stock thickness in a typed size triple (inch marks and "by" allowed), or null. */
export function typedStockThickness(prompt: string): number | null {
  const m = prompt.match(TRIPLE);
  return m ? peelStockThickness(Number(m[1]), Number(m[2]), Number(m[3])).thick ?? null : null;
}

/** The prompt with a trailing stock thickness taken out of its size triple, so it is not mistaken for a typed size. */
export function withoutStockThickness(prompt: string): string {
  const m = prompt.match(TRIPLE);
  if (!m || peelStockThickness(Number(m[1]), Number(m[2]), Number(m[3])).thick == null) return prompt;
  return prompt.replace(TRIPLE, `${m[1]} x ${m[2]}`);
}
