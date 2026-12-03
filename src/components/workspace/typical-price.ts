import type { ShopOffer } from "@/lib/yard/types";

/** The four stores the Buy list prices a row at. A row collapses only when it carries all four. */
const STORES = ["amazon", "homedepot", "lowes", "walmart"] as const;
/** A store search page, not a product page: a fixed product link (Amazon /dp/, a store /p/ page) is never folded away. */
const SEARCH_HREF = /amazon\.[a-z.]+\/s\?|homedepot\.com\/s\/|lowes\.com\/search|walmart\.com\/search/i;
const cents = (n: number) => Math.round(n * 100);

/**
 * Buy list row with the identical estimate at all four stores: the "price" is one estimate repeated, not four
 * quotes. Returns that one offer (for the price) while the row keeps every store's own search link. Rows where the
 * stores truly differ, rows with a product link, owned rows and unpriced rows return null and render as before.
 */
export function typicalPrice(offers: ShopOffer[] | undefined): ShopOffer | null {
  if (!offers || offers.length !== STORES.length) return null;
  if (!STORES.every((s) => offers.some((o) => o.retailer === s))) return null;
  const [a] = offers;
  if (!(a.unitPrice > 0) || !(a.packPrice > 0)) return null;
  const same = offers.every(
    (o) =>
      o.quote !== "owned" &&
      o.quote !== "search" &&
      SEARCH_HREF.test(o.href) &&
      o.packQty === a.packQty &&
      o.packsNeeded === a.packsNeeded &&
      cents(o.packPrice) === cents(a.packPrice) &&
      cents(o.unitPrice) === cents(a.unitPrice) &&
      cents(o.lineTotal) === cents(a.lineTotal),
  );
  return same ? a : null;
}
