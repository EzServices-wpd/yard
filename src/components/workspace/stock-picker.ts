import { boardPriceUsd } from "@/lib/yard/pricedStock";
import type { CatalogItem } from "@/lib/yard/types";

/** The build's own stock family first; every other family keeps its place. No own family (nothing built) keeps the list as is. */
export function leadFamily<T extends { id: string }>(families: readonly T[], own?: string): T[] {
  const lead = families.find((f) => f.id === own);
  return lead ? [lead, ...families.filter((f) => f !== lead)] : [...families];
}

/** One price per stock row: the price Buy uses for this stock (a catalog price, else the cheapest checked listing). */
export function stockPrice(item: CatalogItem): string | null {
  const usd = boardPriceUsd(item);
  return usd ? `$${usd.toFixed(2)}` : null;
}
