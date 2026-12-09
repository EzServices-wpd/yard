/**
 * Mover list: every corpus prompt whose model, steps, Buy list, price or part count differs between two dumps.
 *
 *   npx tsx scripts/baselines/approvals/p0-one-pull-per-front/corpus-prompts.ts <release checkout> > /tmp/prompts.json
 *   npx tsx scripts/baselines/approvals/p0-one-pull-per-front/dump.ts <release checkout> /tmp/prompts.json /tmp/release.jsonl
 *   npx tsx scripts/baselines/approvals/p0-one-pull-per-front/dump.ts <head checkout> /tmp/prompts.json /tmp/head.jsonl
 *   npx tsx scripts/baselines/approvals/p0-one-pull-per-front/diff.ts /tmp/release.jsonl /tmp/head.jsonl
 *
 * Run dump.ts from inside each checkout (cd <checkout>) so its tsconfig resolves.
 */
import { readFileSync } from "node:fs";
type Row = { q: string; model: string; steps: string; buy: string; usd: number; parts: number; nSteps: number; stepTitles: string[]; error?: string };
const read = (f: string) => new Map(readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l) as Row).map((r) => [r.q, r]));
const [baseFile, headFile] = process.argv.slice(2);
const B = read(baseFile), H = read(headFile);
let movers = 0, errors = 0;
for (const [q, b] of B) {
  const h = H.get(q);
  if (!h) { console.log(`missing on head: ${q}`); continue; }
  if (h.error || b.error) { errors++; console.log(`error: ${q} ${b.error ?? ""} ${h.error ?? ""}`); continue; }
  const keys = (["model", "steps", "buy", "usd", "parts"] as const).filter((k) => JSON.stringify(b[k]) !== JSON.stringify(h[k]));
  if (!keys.length) continue;
  movers++;
  const left = [...h.stepTitles];
  const gone = b.stepTitles.filter((t) => { const i = left.indexOf(t); if (i >= 0) { left.splice(i, 1); return false; } return true; });
  console.log(`${keys.join("+")} | steps ${b.nSteps}→${h.nSteps} | $${b.usd}→$${h.usd} | removed [${gone.join("; ")}] added [${left.join("; ")}] | ${q}`);
}
console.log(`prompts ${B.size}\nmovers ${movers}\nerrors ${errors}`);
