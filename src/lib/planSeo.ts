/**
 * Pre-launch plan and ideas SEO. Numbers on a plan page come from the Buy lines passed in
 * (the engine's list). Nothing here calls the engine, so Ideas can link plan pages without loading it.
 */
import { ideaTokens } from "@/lib/yard/ideaLibrary";
import { PLANS, type PlanPage } from "@/lib/yard/plans";

/** Sitemap lastmod for the plan URLs (public/sitemap.xml). The plan JSON-LD dateModified matches it. */
export const PLAN_DATE_MODIFIED = "2026-12-05";

export const IDEAS_LIST_NAME = "Woodworking ideas with a 3D model, cut list and Buy list";

export type BuyView = { name: string; quantity: number; unit: string; usd: number | null };

type BomLike = { name: string; quantity: number; unit: string; estimatedCost?: number };

const PLYWOOD_UNIT = /^(sheet|sheets|panel|panels)$/i;
const PLYWOOD_FAQ = "How much plywood does it take?";

function cents(n: number): number {
  return Math.round(n * 100) / 100;
}

/** ~$12.34 — the same shape as a priced Buy line. Empty when there is no price. */
export function approxUsd(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n) || n <= 0) return "";
  return `~$${cents(n).toFixed(2)}`;
}

export function buyViews(bom: readonly BomLike[]): BuyView[] {
  return bom.map((b) => ({
    name: b.name,
    quantity: b.quantity,
    unit: b.unit,
    usd: b.estimatedCost != null && b.estimatedCost > 0 ? cents(b.estimatedCost) : null,
  }));
}

/** Plywood the Buy list actually sells by the sheet (or a project panel). Not screws, not boards. */
export function plywoodSheetLines(lines: readonly BuyView[]): BuyView[] {
  return lines.filter((l) => /plywood/i.test(l.name) && PLYWOOD_UNIT.test(l.unit));
}

function joinAnd(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/**
 * "How much plywood does it take?" from the Buy lines only.
 * Sheet counts and the approximate total are summed here. Returns null when the list buys no plywood sheets.
 */
export function plywoodFaq(lines: readonly BuyView[]): [string, string] | null {
  const sheets = plywoodSheetLines(lines);
  if (!sheets.length) return null;
  const priced = sheets.every((l) => l.usd != null);
  const sum = cents(sheets.reduce((s, l) => s + (l.usd ?? 0), 0));
  if (sheets.length === 1) {
    const l = sheets[0];
    const total = priced && l.usd != null ? `, ${approxUsd(l.usd)} in all` : "";
    return [PLYWOOD_FAQ, `${l.quantity} ${l.unit} of ${l.name}${total}.`];
  }
  const bits = sheets.map((l) => {
    const price = l.usd != null ? ` (${approxUsd(l.usd)})` : "";
    return `${l.quantity} ${l.unit} of ${l.name}${price}`;
  });
  const total = priced && sum > 0 ? `, ${approxUsd(sum)} in all` : "";
  return [PLYWOOD_FAQ, `${joinAnd(bits)}${total}.`];
}

export type PlanSeoInput = {
  page: { slug: string; name: string; blurb: string; faqs: [string, string][] };
  steps: { title: string; text: string }[];
  buy: readonly BuyView[];
  host?: string;
  dateModified?: string;
};

export type PlanSeo = {
  faqs: [string, string][];
  howTo: Record<string, unknown>;
  faq: Record<string, unknown>;
  breadcrumb: Record<string, unknown>;
};

/** HowTo, FAQPage (including the plywood answer when the Buy list has sheets), and BreadcrumbList. */
export function planJsonLd({ page, steps, buy, host = "yard.wiki", dateModified = PLAN_DATE_MODIFIED }: PlanSeoInput): PlanSeo {
  const url = `https://${host}/plans/${page.slug}`;
  const ply = plywoodFaq(buy);
  const faqs: [string, string][] = ply ? [...page.faqs, ply] : page.faqs;
  const howTo = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: `How to build a ${page.name.toLowerCase()}`,
    description: page.blurb,
    dateModified,
    step: steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.title, text: s.text })),
  };
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    dateModified,
    mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Yard", item: `https://${host}/` },
      { "@type": "ListItem", position: 2, name: page.name, item: url },
    ],
  };
  return { faqs, howTo, faq, breadcrumb };
}

export type IdeaLinkCard = { title: string; examplePrompt: string; buildType: string };

function ideaKey(s: string): string {
  return ideaTokens(s.replace(/-/g, " ")).join(" ");
}

function sameIdea(a: string, b: string): boolean {
  const ka = ideaKey(a);
  const kb = ideaKey(b);
  return ka.length > 0 && ka === kb;
}

/** The live /plans page this idea card is, when the card and the plan are the same build. */
export function planForCard(card: IdeaLinkCard, plans: readonly PlanPage[] = PLANS): PlanPage | undefined {
  let best: PlanPage | undefined;
  let score = 0;
  for (const p of plans) {
    let s = 0;
    if (card.buildType === p.slug || sameIdea(card.buildType, p.slug)) s = 10;
    else if (p.slug.startsWith(`${card.buildType}-`) && card.buildType.length >= 5) s = 6;
    if (sameIdea(card.title, p.name)) s = Math.max(s, 8);
    if (sameIdea(card.examplePrompt, p.prompt)) s = Math.max(s, 5);
    if (s > score) {
      best = p;
      score = s;
    }
  }
  return best;
}

/** Plan pages that have a matching idea card, in the plan list's order. */
export function plansForCards(cards: readonly IdeaLinkCard[], plans: readonly PlanPage[] = PLANS): PlanPage[] {
  const hit = new Set<string>();
  for (const c of cards) {
    const p = planForCard(c, plans);
    if (p) hit.add(p.slug);
  }
  return plans.filter((p) => hit.has(p.slug));
}

type ItemListLd = {
  "@context": "https://schema.org";
  "@type": "ItemList";
  name: string;
  numberOfItems: number;
  itemListElement: { "@type": "ListItem"; position: number; name: string; url: string }[];
};

/** ItemList for /ideas. A card that has a plan page points at that page. Other cards point at the build they open. */
export function ideasItemList(cards: readonly IdeaLinkCard[], host = "yard.wiki"): ItemListLd {
  const itemListElement: ItemListLd["itemListElement"] = [];
  const seen = new Set<string>();
  const push = (name: string, url: string) => {
    if (seen.has(url)) return;
    seen.add(url);
    itemListElement.push({ "@type": "ListItem", position: itemListElement.length + 1, name, url });
  };
  if (!cards.length) {
    for (const p of PLANS) push(p.name, `https://${host}/plans/${p.slug}`);
  } else {
    for (const c of cards) {
      const plan = planForCard(c);
      const url = plan
        ? `https://${host}/plans/${plan.slug}`
        : `https://${host}/workspace?${new URLSearchParams({ q: c.examplePrompt.trim() })}`;
      push(plan?.name ?? c.title, url);
    }
  }
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: IDEAS_LIST_NAME,
    numberOfItems: itemListElement.length,
    itemListElement,
  };
}
