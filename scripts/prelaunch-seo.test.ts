// Pre-launch SEO and CRO (Lane B): home drops the pocket vanity, plan pages show steps, the Buy list,
// an engine-backed plywood FAQ, and BreadcrumbList, and /ideas names itself and links the plan pages.
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PLANS } from "../src/lib/yard/plans.ts";
import { generateFromPrompt } from "../src/lib/yard/prompt.ts";
import { buildPlan } from "../src/lib/yard/report.ts";
import { curatedFeed } from "../src/lib/ideas/feed.ts";
import RECIPES from "../src/lib/ideas/recipes.json";
import { IdeasPageView } from "../src/components/ideas/IdeasPageView.tsx";
import {
  IDEAS_LIST_NAME,
  PLAN_DATE_MODIFIED,
  approxUsd,
  buyViews,
  ideasItemList,
  planForCard,
  planJsonLd,
  plansForCards,
  plywoodFaq,
  plywoodSheetLines,
} from "../src/lib/planSeo.ts";

const home = fs.readFileSync("src/routes/index.tsx", "utf8");
const planRoute = fs.readFileSync("src/routes/plans/$slug.tsx", "utf8");
const ideasRoute = fs.readFileSync("src/routes/ideas.tsx", "utf8");
const IDEAS_TITLE = "Woodworking ideas with a 3D model, cut list and Buy list · Yard";

test("home does not promote the pocket vanity; the house chip is the linen closet and the card is the bookcase plan", () => {
  assert.doesNotMatch(home, /pocket vanity/i);
  assert.doesNotMatch(home, /id: "pocket"/);
  const ids = JSON.parse(home.match(/const CHIP_IDS = (\[[^\]]*\])/)![1]) as string[];
  assert.ok(ids.includes("linen"));
  assert.ok(!ids.includes("pocket"));
  assert.match(home, /d\.id === "linen" \? "Linen closet"/);
  const book = PLANS.find((p) => p.slug === "bookcase")!;
  assert.match(home, /prompt: "bookcase 36 wide 72 tall 12 deep"/);
  assert.equal(book.prompt, "bookcase 36 wide 72 tall 12 deep");
  const pieces = home.slice(home.indexOf("const PIECES = ["), home.indexOf("] as const;", home.indexOf("const PIECES = [")));
  assert.match(pieces, /id: "bookcase"/);
  assert.doesNotMatch(pieces, /id: "linen"|prompt: "linen/);
  assert.match(pieces, /p\.slug === "bookcase"/);
  assert.doesNotMatch(pieces, /\$\d/);
});

test("the bookcase card prompt is the engine's bookcase, and the linen strip prompt is unchanged", async () => {
  const { showcaseFor } = await import("../src/lib/yard/homeShowcase.ts");
  const book = PLANS.find((p) => p.slug === "bookcase")!;
  const shown = showcaseFor(book.prompt);
  const built = generateFromPrompt(book.prompt).overall;
  assert.deepEqual([shown.overall.width, shown.overall.height, shown.overall.depth], [built.width, built.height, built.depth]);
  assert.deepEqual([built.width, built.height, built.depth], [36, 72, 12]);
  assert.ok(shown.pieces > 0 && shown.buyUsd > 0);
  assert.match(home, /const PLAN_PROMPT = "linen closet 31\.5 wide 78 tall 16 deep";/);
});

test("plywood FAQ counts and the total are computed from the Buy lines", () => {
  const one = plywoodFaq(buyViews([{ name: '3/4" Plywood 4×8', quantity: 2, unit: "sheets", estimatedCost: 55 }]));
  assert.deepEqual(one, ["How much plywood does it take?", '2 sheets of 3/4" Plywood 4×8, ~$55.00 in all.']);
  const two = plywoodFaq(
    buyViews([
      { name: '3/4" Plywood 4×8', quantity: 2, unit: "sheets", estimatedCost: 110 },
      { name: '1/4" Plywood 4×8', quantity: 1, unit: "sheet", estimatedCost: 20 },
    ]),
  );
  assert.equal(
    two?.[1],
    '2 sheets of 3/4" Plywood 4×8 (~$110.00) and 1 sheet of 1/4" Plywood 4×8 (~$20.00), ~$130.00 in all.',
  );
  assert.equal(plywoodFaq(buyViews([{ name: "2×4 Stud (8 ft)", quantity: 6, unit: "boards", estimatedCost: 30 }])), null);
  assert.equal(plywoodFaq(buyViews([{ name: "Pocket-hole screws", quantity: 1, unit: "box", estimatedCost: 12 }])), null);
});

test("every plan page: visible Buy lines, plywood FAQ when the Buy list has sheets, BreadcrumbList and dateModified", () => {
  assert.match(planRoute, /data-plan-steps/);
  assert.match(planRoute, /<ol/);
  assert.match(planRoute, /data-plan-buy/);
  assert.match(planRoute, /~ estimates, check your store/);
  assert.match(planRoute, /affiliateDisclosure\(\)/);
  assert.match(planRoute, /data-yard-affiliate-disclosure="1"/);
  assert.match(planRoute, /data-plan-faqs/);
  assert.match(planRoute, /data-plan-breadcrumb/);
  assert.match(planRoute, /BreadcrumbList|seo\.breadcrumb/);
  assert.doesNotMatch(planRoute, /amazon\.com|outboundHref|stampAmazon/);
  const map = fs.readFileSync("public/sitemap.xml", "utf8");
  const withPlywood = new Set<string>();
  for (const p of PLANS) {
    assert.match(map, new RegExp(`/plans/${p.slug}</loc><lastmod>${PLAN_DATE_MODIFIED}</lastmod>`));
    const plan = buildPlan(generateFromPrompt(p.prompt));
    const buy = buyViews(plan.bom);
    const sheets = plywoodSheetLines(buy);
    const faq = plywoodFaq(buy);
    const ld = planJsonLd({ page: p, steps: plan.instructions.map((s) => ({ title: s.title, text: s.description })), buy });
    assert.equal(ld.howTo.dateModified, PLAN_DATE_MODIFIED);
    assert.equal(ld.faq.dateModified, PLAN_DATE_MODIFIED);
    assert.equal(ld.breadcrumb["@type"], "BreadcrumbList");
    const crumbs = ld.breadcrumb.itemListElement as { position: number; name: string; item: string }[];
    assert.deepEqual(
      crumbs.map((c) => [c.position, c.name, c.item]),
      [
        [1, "Yard", "https://yard.wiki/"],
        [2, p.name, `https://yard.wiki/plans/${p.slug}`],
      ],
    );
    const questions = (ld.faq.mainEntity as { name: string; acceptedAnswer: { text: string } }[]).map((q) => [q.name, q.acceptedAnswer.text]);
    assert.deepEqual(questions, ld.faqs);
    assert.equal(ld.howTo["@type"], "HowTo");
    assert.equal((ld.howTo.step as unknown[]).length, plan.instructions.length);
    if (!sheets.length) {
      assert.equal(faq, null, p.slug);
      continue;
    }
    withPlywood.add(p.slug);
    assert.ok(faq, p.slug);
    for (const s of sheets) assert.ok(faq[1].includes(`${s.quantity} ${s.unit} of ${s.name}`), `${p.slug}: ${s.name}`);
    if (sheets.every((s) => s.usd != null)) {
      const sum = Math.round(sheets.reduce((n, s) => n + (s.usd ?? 0), 0) * 100) / 100;
      assert.ok(faq[1].includes(approxUsd(sum)), `${p.slug}: ${faq[1]}`);
    }
    assert.equal(questions.at(-1)?.[0], "How much plywood does it take?");
    assert.equal(questions.at(-1)?.[1], faq[1]);
  }
  for (const slug of ["bookcase", "linen-closet"]) assert.ok(withPlywood.has(slug), slug);
});

test("/ideas title, ItemList, and Read plan links for cards that have a /plans page", () => {
  assert.equal(ideasRoute.split(`"${IDEAS_TITLE}"`).length - 1, 1);
  assert.equal(ideasRoute.split("IDEAS_TITLE").length - 1, 4);
  assert.doesNotMatch(ideasRoute, /Ideas · Yard/);
  assert.match(ideasRoute, /ideasItemList/);
  assert.match(ideasRoute, /application\/ld\+json/);
  const feed = curatedFeed(RECIPES);
  const cards = feed.sections.flatMap((s) => s.cards);
  const linked = plansForCards(cards);
  for (const slug of ["bookcase", "linen-closet", "bunk-bed", "corner-bookshelf", "nightstand", "workbench", "shoe-rack", "floating-shelf"]) {
    assert.ok(linked.some((p) => p.slug === slug), slug);
  }
  assert.ok(!linked.some((p) => p.slug === "toy-chest"));
  const book = cards.find((c) => c.buildType === "bookcase")!;
  assert.equal(planForCard(book)?.slug, "bookcase");
  const pocket = cards.find((c) => c.buildType === "bathroom-pocket-vanity" || c.slug === "pocket");
  if (pocket) assert.equal(planForCard(pocket), undefined);
  const list = ideasItemList(cards);
  assert.equal(list["@type"], "ItemList");
  assert.equal(list.name, IDEAS_LIST_NAME);
  assert.deepEqual(list.itemListElement.map((i) => i.position), list.itemListElement.map((_, i) => i + 1));
  const urls = list.itemListElement.map((i) => i.url);
  assert.ok(urls.includes("https://yard.wiki/plans/bookcase"));
  assert.ok(urls.includes("https://yard.wiki/plans/linen-closet"));
  assert.equal(ideasItemList([]).itemListElement.length, PLANS.length);
  const html = renderToStaticMarkup(createElement(IdeasPageView, { incoming: "", learned: [], onBuild: () => {}, feed } as never)).replace(/&amp;/g, "&");
  assert.match(html, /data-ideas-plan-pages/);
  assert.match(html, /href="\/plans\/bookcase"/);
  assert.match(html, /href="\/plans\/linen-closet"/);
  assert.match(html, /Read plan/);
  assert.doesNotMatch(html, /href="\/plans\/toy-chest"/);
  assert.doesNotMatch(html.replace(/<[^>]+>/g, " "), /\$\s?\d|price/i);
  const search = renderToStaticMarkup(createElement(IdeasPageView, { incoming: "bookcase", learned: [], onBuild: () => {}, feed } as never)).replace(/&amp;/g, "&");
  assert.doesNotMatch(search, /href="\/plans\/bookcase"/);
  assert.doesNotMatch(search, /data-ideas-plan-pages/);
});
