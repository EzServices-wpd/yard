import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteChrome } from "@/components/site/chrome";
import { planBySlug, TAGLINE } from "@/lib/yard/plans";
import { planHead } from "@/lib/planHead";
import { approxUsd, buyViews, planJsonLd } from "@/lib/planSeo";
import { affiliateDisclosure } from "@/lib/yard/outbound";
import { cutSize, formatSizeLabelled } from "@/lib/ideas/size";

const host = (import.meta.env.VITE_PUBLIC_HOSTNAME as string | undefined) || "yard.wiki";

export const Route = createFileRoute("/plans/$slug")({
  // Same HTML for every visitor: the CDN serves it for an hour and refreshes in the background.
  headers: () => ({ "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" }),
  loader: async ({ params }) => {
    const page = planBySlug(params.slug);
    if (!page) throw notFound();
    const [{ planPageData }, { generateFromPrompt }, { buildPlan }] = await Promise.all([
      import("@/lib/yard/planPageData"),
      import("@/lib/yard/prompt"),
      import("@/lib/yard/report"),
    ]);
    const data = planPageData(page.prompt);
    // The Buy lines the page shows. planPageData does not return the bom, so this is the same buildPlan it uses.
    const buy = buyViews(buildPlan(generateFromPrompt(page.prompt)).bom);
    const seo = planJsonLd({ page, steps: data.steps, buy, host });
    return { page, data, buy, seo };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { page, data, seo } = loaderData;
    const url = `https://${host}/plans/${page.slug}`;
    const { title, desc } = planHead(page, data.overall, data.pieces);
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:url", content: url },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: desc },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [seo.howTo, seo.faq, seo.breadcrumb].map((node) => ({ type: "application/ld+json", children: JSON.stringify(node) })),
    };
  },
  component: PlanRoute,
});

function PlanRoute() {
  const { page, data, buy, seo } = Route.useLoaderData();
  const o = data.overall;
  const disclosure = affiliateDisclosure();
  return (
    <SiteChrome active="ideas">
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:pt-14">
        <nav aria-label="Breadcrumb" data-plan-breadcrumb>
          <ol className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <li>
              <Link to="/" className="hover:text-ink hover:underline">Yard</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink">{page.name}</li>
          </ol>
        </nav>
        <p className="mt-4 text-sm font-medium text-ink-muted">Free plan</p>
        <h1 className="mt-3 font-display text-4xl leading-[1.08] tracking-tight text-ink sm:text-5xl">{page.name}</h1>
        <p className="mt-2 font-mono text-sm text-ink">{formatSizeLabelled(o)} · {data.pieces} cut pieces · Buy list ~${data.buyUsd.toLocaleString("en-US")}</p>
        <p className="mt-3 text-base text-ink-muted">{page.blurb}</p>
        {data.stockNotes.length > 0 && (
          <div className="mt-4 rounded-md border border-rule bg-paper px-3 py-2 text-sm text-ink">
            {data.stockNotes.map((n) => <p key={n} className="mt-1 first:mt-0">{n}</p>)}
          </div>
        )}
        <p className="mt-1 text-sm text-ink-muted">{TAGLINE}</p>
        <div role="img" aria-label={`Yard model of the ${page.name.toLowerCase()}`} className="yard-sheet mt-6 aspect-[4/3] w-full overflow-hidden rounded-xl border border-rule bg-paper" dangerouslySetInnerHTML={{ __html: data.svg }} />
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/workspace" search={{ q: page.prompt }} className="rounded-full bg-ink px-4 py-2 text-sm text-paper max-lg:inline-flex max-lg:min-h-11 max-lg:items-center">Open the 3D model</Link>
          <Link to="/" search={{ q: `${page.name.toLowerCase()} ${o.width} wide ${o.height} tall ${o.depth} deep` }} className="rounded-full border border-rule px-4 py-2 text-sm text-ink max-lg:inline-flex max-lg:min-h-11 max-lg:items-center">Make it your size</Link>
        </div>
        <h2 className="mt-10 font-display text-2xl text-ink">Cut list</h2>
        <ul className="mt-3 space-y-1 font-mono text-sm text-ink">
          {data.cuts.map((c, i) => <li key={i}>{c.n} × {c.name} · {cutSize(c.size)} · {c.material}</li>)}
        </ul>
        <h2 className="mt-10 font-display text-2xl text-ink">Steps</h2>
        <ol className="mt-3 list-decimal space-y-4 pl-5 text-ink" data-plan-steps>
          {data.steps.map((s, i) => (
            <li key={i} className="pl-1">
              <p className="font-medium">{s.title}</p>
              <p className="mt-1 text-ink-muted">{s.text}</p>
            </li>
          ))}
        </ol>
        <h2 className="mt-10 font-display text-2xl text-ink">Buy list</h2>
        <div className="mt-3" data-plan-buy>
          <p className="text-sm text-ink-muted">~ estimates, check your store</p>
          {disclosure ? (
            <p className="mt-1 text-sm text-ink-muted" data-yard-affiliate-disclosure="1">{disclosure}</p>
          ) : null}
          <ul className="mt-3 space-y-1 text-sm text-ink">
            {buy.map((b, i) => (
              <li key={`${b.name}-${i}`} className="flex items-baseline justify-between gap-3">
                <span>{b.quantity} {b.unit} · {b.name}</span>
                {b.usd != null ? <span className="shrink-0 font-mono">{approxUsd(b.usd)}</span> : null}
              </li>
            ))}
          </ul>
        </div>
        <h2 className="mt-10 font-display text-2xl text-ink">Questions</h2>
        <dl className="mt-3 space-y-4" data-plan-faqs>
          {seo.faqs.map(([q, a]) => <div key={q}><dt className="font-medium text-ink">{q}</dt><dd className="mt-1 text-ink-muted">{a}</dd></div>)}
        </dl>
      </main>
    </SiteChrome>
  );
}
