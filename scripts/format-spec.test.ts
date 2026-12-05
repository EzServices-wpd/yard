import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { cutSize, formatSize, formatSizeLabelled } from "../src/lib/ideas/size.ts";
import { headerAxes } from "../src/lib/yard/pdf.ts";
import { PLANS } from "../src/lib/yard/plans.ts";
import { generateFromPrompt } from "../src/lib/yard/prompt.ts";
import { planHead } from "../src/lib/planHead.ts";
import { showcaseFor } from "../src/lib/yard/homeShowcase.ts";

// The plan page header and the bench/PDF header say the same size in the same order (W × D × H, ASCII ").
test("formatSizeLabelled equals headerAxes for every PLANS prompt (the '(D assumed)' marker aside)", () => {
  for (const p of PLANS) {
    const want = headerAxes(generateFromPrompt(p.prompt)).replace(/ \((?:size|[WDH](?:, [WDH])*) assumed\)$/, "");
    assert.equal(formatSizeLabelled(showcaseFor(p.prompt, 640, 480).overall), want, p.slug);
  }
});

test("labelled and compact sizes use one order, ASCII marks and shop fractions", () => {
  const d = { width: 31.5, depth: 16, height: 78 };
  assert.equal(formatSizeLabelled(d), '31 1/2" W × 16" D × 78" H');
  assert.equal(formatSize(d).text, "31 1/2 × 16 × 78 in");
  assert.ok(!/[″′½¾¼]/.test(formatSizeLabelled(d)));
});

test("a cut-list size prints fractions, not decimals (length × width × thickness, ' in')", () => {
  assert.equal(cutSize("77.875 × 15.625 × 0.75″"), "77 7/8 × 15 5/8 × 3/4 in");
  assert.equal(cutSize("30 × 12 × 0.25″"), "30 × 12 × 1/4 in");
  assert.equal(cutSize("not a size"), "not a size");
});

test("every plan page cut size reads as the home cut list does: no decimals, no ″", async () => {
  const { planPageData } = await import("../src/lib/yard/planPageData.ts");
  for (const p of PLANS) for (const c of planPageData(p.prompt).cuts) {
    const s = cutSize(c.size);
    assert.match(s, /^\S+(?: \d+\/\d+)? × \S+(?: \d+\/\d+)? × \S+(?: \d+\/\d+)? in$/, `${p.slug}: ${c.size} → ${s}`);
    assert.ok(!/[.″]/.test(s), s);
  }
});

test("the display strings this change set (A5-A14) keep ASCII marks and sentence case", () => {
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  for (const [f, label] of [["src/routes/about.tsx", "About"], ["src/routes/privacy.tsx", "Privacy"], ["src/routes/terms.tsx", "Terms"], ["src/components/site/not-found.tsx", "404"], ["src/components/workspace/export-dialog.tsx", "Yard plan"]] as const) {
    assert.ok(read(f).includes(`<p className="text-sm font-medium text-ink-muted">${label}</p>`), `${f}: eyebrow is 14px sentence case`);
  }
  const home = read("src/routes/index.tsx");
  for (const s of [`label: '3/4" plywood'`, `label: '1/2" dowel'`, `label: '60" desk'`, `note: '24" knee'`]) assert.ok(home.includes(s), s);
  assert.ok(!/[¾½]″/.test(home.slice(0, home.indexOf("function homeShows"))), "home chips: no ¾″ / ½″");
  for (const [f, t] of [["src/routes/about.tsx", "About · Yard"], ["src/routes/terms.tsx", "Terms · Yard"]] as const) assert.ok(read(f).includes(`{ name: "twitter:title", content: "${t}" }`), `${f}: twitter:title is the page's own title`);
  const plan = read("src/routes/plans/$slug.tsx");
  assert.ok(plan.includes("formatSizeLabelled(o)") && plan.includes("cutSize(c.size)") && !plan.includes("fmtDimsWHD"), "plan header is W × D × H, cut list in fractions");
  const props = read("src/components/workspace/scale-props.ts");
  assert.ok(props.includes(`Person 5' 9\\"`) && props.includes(`Kid 3' 6\\"`));
});

// Advisories (a) and (b) from #550: crawlers read the same size in the same words everywhere.
test("llms.txt plan link texts are the plan titles' W × D × H (a)", () => {
  const llms = readFileSync(new URL("../public/llms.txt", import.meta.url), "utf8");
  for (const p of PLANS) {
    const text = planHead(p, showcaseFor(p.prompt, 640, 480).overall, 0).title.replace(/ · Yard$/, "");
    assert.ok(llms.includes(`- [${text}](https://yard.wiki/plans/${p.slug}):`), `${p.slug}: ${text}`);
  }
  assert.ok(!/\]\(https:\/\/yard\.wiki\/plans\/[^)]*\)/.test(llms.replace(/\[[^\]]* in\]\(https:\/\/yard\.wiki\/plans\/[^)]*\)/g, "")), "no plan link with the old decimal text");
});

test("every page that sets its own <title> sets its own twitter:title too (b)", () => {
  for (const f of ["about", "ideas", "privacy", "terms", "workspace"]) {
    const src = readFileSync(new URL(`../src/routes/${f}.tsx`, import.meta.url), "utf8");
    assert.ok(/\{ title: "/.test(src) || /title:/.test(src), f);
    assert.ok(src.includes('name: "twitter:title"'), `${f}: twitter:title`);
  }
});
