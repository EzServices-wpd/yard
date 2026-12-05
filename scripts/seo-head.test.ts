import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { PLANS } from "../src/lib/yard/plans.ts";
import { planPageData } from "../src/lib/yard/planPageData.ts";
import { planHead } from "../src/lib/planHead.ts";
import { HOME_JSON_LD } from "../src/lib/seo/homeJsonLd.ts";

// Class: what crawlers read before any JS runs (plan heads, home structured data, sitemap, llms.txt) stays short, honest and in step.
const heads = PLANS.map((p) => {
  const d = planPageData(p.prompt);
  return { slug: p.slug, ...planHead(p, d.overall, d.pieces) };
});

test("every plan page: description <= 155, title <= 60 and unique, no repeated tagline", () => {
  assert.equal(heads.length, PLANS.length);
  for (const h of heads) {
    assert.ok(h.desc.length <= 155, `${h.slug} description ${h.desc.length}`);
    assert.ok(h.title.length <= 60, `${h.slug} title ${h.title.length}`);
    assert.ok(!h.desc.includes("Measured from a real 3D model"), `${h.slug} repeats the tagline`);
  }
  assert.equal(new Set(heads.map((h) => h.title)).size, heads.length, "titles are unique");
  assert.equal(new Set(heads.map((h) => h.desc)).size, heads.length, "descriptions are unique");
});

test("plan titles carry the engine's compact W × D × H size", () => {
  assert.equal(heads.find((h) => h.slug === "linen-closet")!.title, "Linen closet plan, 31 1/2 × 16 × 78 in · Yard");
});

test("a blurb too long for the full tail drops \" Free plan:\" so the description still fits", () => {
  const long = { name: "Bench", blurb: "x".repeat(110) };
  const { desc } = planHead(long, { width: 60, depth: 16, height: 18 }, 16);
  assert.ok(desc.length <= 155 && !desc.includes("Free plan:"), desc);
});

test("home JSON-LD: Organization, WebSite, WebApplication, free, no ratings", () => {
  const ld = JSON.parse(JSON.stringify(HOME_JSON_LD));
  assert.deepEqual(ld.map((x: { "@type": string }) => x["@type"]), ["Organization", "WebSite", "WebApplication"]);
  assert.equal(ld[2].offers.price, "0");
  assert.doesNotMatch(JSON.stringify(ld), /aggregateRating|ratingValue|ratingCount|review/i);
});

test("sitemap: a real lastmod on every url; llms.txt plan links are the sitemap's plan urls", () => {
  const map = fs.readFileSync("public/sitemap.xml", "utf8");
  const urls = [...map.matchAll(/<url>(.*?)<\/url>/g)].map((m) => m[1]);
  assert.equal(urls.length, 15);
  for (const u of urls) assert.match(u, /<loc>[^<]+<\/loc><lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  const plans = (s: string) => [...s.matchAll(/https:\/\/yard\.wiki\/plans\/[a-z-]+/g)].map((m) => m[0]).sort();
  assert.deepEqual(plans(fs.readFileSync("public/llms.txt", "utf8")), plans(map));
});
