/**
 * A stock size is its own typed token: 2x4, 2x12, 1x4, 4x4, 4x8, 1/2, 3/4.
 * It is not the tail or the head of a larger number ("72x12" is not 2x12,
 * "12x48" is not 2x4, "2x48" is not 2x4, "11/2" is not 1/2, "1/20" is not 1/2),
 * and it is not a pair inside a WxHxD run ("36x2x4" is not a 2x4, "36x72x12" is not a 2x12).
 * A length written on the token ("2x4x8", "2x12x10") stays inside `body`.
 */

/** Not a digit/decimal tail, and not the next pair after a number's x in a dimension run ("36x2x4"); a word ending in x ("box 2x4") is not a run. */
export const STOCK_TOKEN_LEFT = String.raw`(?<![\d.])(?<!\d\s*[x×]\s*)`;
/** Not the head of a larger number. Letters stay, so "2x4s" is still that token. */
export const STOCK_TOKEN_RIGHT_DIGIT = String.raw`(?!\d)`;
/** Same as a word boundary after a nominal that already used `\b`. */
export const STOCK_TOKEN_RIGHT_WORD = String.raw`(?![\d.A-Za-z_])`;

export function stockSizeSource(body: string, right: "digit" | "word" = "digit"): string {
  const end = right === "word" ? STOCK_TOKEN_RIGHT_WORD : STOCK_TOKEN_RIGHT_DIGIT;
  return `${STOCK_TOKEN_LEFT}(?:${body})${end}`;
}

export function stockSizeToken(body: string, flags = "", right: "digit" | "word" = "digit"): RegExp {
  return new RegExp(stockSizeSource(body, right), flags);
}

/**
 * Board nominals the prompt reader treats as stock, including a length on the token (2x4x8)
 * and a plural (2x4s). Not a 36x48 window or a 60x30 desk.
 */
const LUMBER_PAIR = String.raw`(?:[124]\s*[x×]\s*(?:2|4|6|8|10|12)|1x2|1\s*[x×]\s*3|1x3|1x4|1x6|1x8|1x12|2x2|2x4|2x6|2x8|2x10|2x12|4x4)`;
const LUMBER_LEN = String.raw`(?:\s*[x×]\s*\d+)?`;
const LUMBER_UNIT = String.raw`(?:\s*(?:ft|foot|feet|in|inch|inches))?`;
const LUMBER_PLURAL = String.raw`(?:'s|s)?`;

export function lumberNominalBody(opts?: { units?: boolean }): string {
  return `${LUMBER_PAIR}${LUMBER_LEN}${opts?.units === false ? "" : LUMBER_UNIT}${LUMBER_PLURAL}`;
}

/** Fresh regex each call so a `g` flag cannot leak lastIndex. */
export function lumberNominalRe(flags = "i", opts?: { units?: boolean }): RegExp {
  return stockSizeToken(lumberNominalBody(opts), flags, "word");
}
