import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { generateFromPrompt } from "../src/lib/yard/promptMain.ts";
import { headerTitle } from "../src/lib/yard/pdf.ts";
import { buildPlan } from "../src/lib/yard/report.ts";
import { i46Ties } from "../src/lib/yard/invariants.ts";
import { violations, evalScore, offline } from "./eval-lib.ts";
import { corpus, EVAL_PROMPTS, seededSizes } from "./invariants-corpus.ts";

// Critic's invariants I1–I14 (critic-kb/invariants.md) over every built-in idea, learned recipe, eval prompt and
// seeded random sizes. I5 (true shapes, paint depth) runs in step-depth / step-dense / strut tests.
const base: Record<string, { class: string; msg: string }> = JSON.parse(readFileSync(new URL("../evals/invariants-baseline.json", import.meta.url), "utf8")).known;

test("seeded sizes are the same on every run", () => assert.deepEqual(seededSizes(), seededSizes()));

test("invariant ratchet: no new violation, no stale baseline entry", () => {
  const now = violations(corpus());
  const fresh = [...now.keys()].filter((k) => !(k in base)).map((k) => `NEW ${k}: ${now.get(k)}`);
  const stale = Object.keys(base).filter((k) => !now.has(k)).map((k) => `STALE ${k} (fixed: delete it from evals/invariants-baseline.json to close ${base[k].class})`);
  assert.deepEqual([...fresh, ...stale], []);
});

// #127 r3 (Chief): every wall/structural/lag/anchor/anti-tip line is tied by id, and the general fastener lines still
// tied only by words are a visible count that may only fall (the follow-up PR takes it to 0).
// General fastener Buy lines (#8 boxes, nails, brads, glides, screw eyes, pan-head) no step carries by id yet, over the
// corpus (366 prompts): a ratchet that may only fall (it must equal the count). The follow-up PR moves them to ids and sets this to 0.
// 340: beehive box, birdhouse, and sandbox no longer buy "Outdoor furniture glides (nylon, nail-in)". The name matched /nail/.
// Deck and patio furniture still buys that line, so those rows stay in the count.
// 362: the illustrated Ideas prompts (credenza, entryway cabinet, buffet, vanity, sideboard, and the other new showcase cards) joined the corpus. Their general fastener lines are still word-tied.
const I46_GENERAL_WORD_TIED_MAX = 362;
test("I46 ties: wall fasteners all by id; general fasteners word-tied is counted and never grows", () => {
  let wallById = 0, general = 0;
  const untied: string[] = [];
  offline(() => {
    for (const q of corpus()) {
      let t;
      try { t = i46Ties(buildPlan(generateFromPrompt(q))); } catch { continue; }
      wallById += t.wallById;
      general += t.generalWordTied.length;
      untied.push(...t.wallUntied.map((n) => `${q}: ${n}`));
    }
  });
  console.log(`# I46 wall fasteners tied by id: ${wallById}, untied: ${untied.length}; general fasteners word-tied: ${general}`);
  assert.deepEqual(untied, []);
  // A ratchet like the baseline's NEW/STALE check: a rise fails, and so does a fall until the constant is lowered to match.
  assert.ok(general <= I46_GENERAL_WORD_TIED_MAX, `NEW: general fasteners word-tied rose to ${general} (ceiling ${I46_GENERAL_WORD_TIED_MAX})`);
  assert.ok(general >= I46_GENERAL_WORD_TIED_MAX, `STALE: general fasteners word-tied fell to ${general}: lower I46_GENERAL_WORD_TIED_MAX in scripts/invariants.test.ts to ${general}`);
});

test("I2 linen canary: header, size, 11 pieces, price = Buy", () => {
  const p = generateFromPrompt("linen closet 31.5 wide 78 tall 16 deep");
  assert.equal(headerTitle(p), 'Linen · 31 1/2" W × 16" D × 78" H');
  assert.deepEqual([p.overall.width, p.overall.height], [31.5, 78]);
  const plan = buildPlan(p);
  assert.equal(plan.totals.pieces, 11);
  const buy = Math.round(plan.bom.reduce((t, b) => t + (b.estimatedCost ?? 0), 0) * 100) / 100;
  assert.ok(Math.abs(buy - plan.totals.estCostUsd) < 0.02);
});

test("I10 input caps: 9999 wide and a 3,000-character prompt build fast and say so", () => {
  for (const q of ["bookshelf 9999 wide", `bookshelf ${"very ".repeat(600)}tall`]) {
    const t = Date.now();
    const p = generateFromPrompt(q);
    assert.ok(Date.now() - t < 10000, `${q.slice(0, 30)} took ${Date.now() - t} ms`);
    assert.ok(p.overall.width <= 1200);
  }
});

test("eval score never drops below evals/score.json", () => {
  const tracked = JSON.parse(readFileSync(new URL("../evals/score.json", import.meta.url), "utf8"));
  const now = evalScore(EVAL_PROMPTS);
  assert.equal(now.max, tracked.max, "eval set changed: re-record with scripts/eval-score.ts --write");
  assert.ok(now.score >= tracked.score, `eval score ${now.score} < tracked ${tracked.score}: ${now.failing.filter((k) => !tracked.failing.includes(k)).join("; ")}`);
});
