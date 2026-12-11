/** One row per corpus prompt, optionally switched to a stock (4th argument, e.g. plywood-1-2-4x8): hashes of the model, steps and Buy list, plus price, parts, header width and drawn width. Run from inside the checkout. */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const [root, cfile, out, stock] = process.argv.slice(2);
const { generateFromPrompt } = await import(root + "/src/lib/yard/promptMain.ts");
const { buildPlan } = await import(root + "/src/lib/yard/report.ts");
const prompts: string[] = JSON.parse(readFileSync(cfile, "utf8"));
const H = (x: unknown) => createHash("sha1").update(JSON.stringify(x)).digest("hex").slice(0, 12);
const r2 = (n: number) => Math.round(n * 1000) / 1000;
const lines: string[] = [];
for (const q of prompts) {
  try {
    const p: any = stock ? generateFromPrompt(q, stock) : generateFromPrompt(q); const plan: any = buildPlan(p);
    const model = p.panels.map((x: any) => [x.name, x.type, x.materialId, r2(x.size?.width ?? 0), r2(x.size?.height ?? 0), r2(x.size?.depth ?? 0), r2(x.position?.x ?? 0), r2(x.position?.y ?? 0), r2(x.position?.z ?? 0)]);
    const steps = (plan.instructions ?? []).map((s: any) => [s.title, s.description]);
    const buy = (plan.bom ?? []).map((b: any) => [b.name, b.quantity]);
    lines.push(JSON.stringify({ q, name: p.name, model: H(model), steps: H(steps), buy: H(buy), usd: plan.totals?.estCostUsd, parts: plan.totals?.pieces, nSteps: steps.length, stepTitles: steps.map((s: any) => s[0]), types: [...new Set(p.panels.map((x: any) => x.type))], buyList: buy, W: p.overall?.width, xspan: r2(Math.max(...p.panels.map((x: any) => x.position.x + x.size.width)) - Math.min(...p.panels.map((x: any) => x.position.x))) }));
  } catch (e: any) { lines.push(JSON.stringify({ q, error: String(e?.message ?? e).slice(0, 200) })); }
}
writeFileSync(out, lines.join("\n") + "\n");
console.log("done", lines.length);
