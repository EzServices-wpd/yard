/**
 * Run the board planner on a JSON list of prompts.
 * Usage: npx tsx scripts/board-plan-run.ts prompts.json out-dir
 * The flag is on for this process only. Spend stops at $15.
 * Writes one JSON file per prompt: served, reason, summary, cuts, Buy, steps, snapshot.
 */
import fs from "node:fs";
import path from "node:path";
import { planBoard } from "../src/lib/yard/boardPlan/plan.ts";

const listPath = process.argv[2];
const outDir = process.argv[3];
if (!listPath || !outDir) {
  console.error("usage: board-plan-run.ts prompts.json out-dir");
  process.exit(1);
}
process.env.YARD_BOARD_PLAN = "1";
const prompts = JSON.parse(fs.readFileSync(listPath, "utf8")) as string[];
fs.mkdirSync(outDir, { recursive: true });
let spent = 0;
const index: { prompt: string; served: string; reason: string; costUsd: number }[] = [];
for (const prompt of prompts) {
  if (spent >= 15) {
    index.push({ prompt, served: "engine", reason: "spend cap", costUsd: 0 });
    continue;
  }
  const result = await planBoard(prompt, { budgetUsd: Math.max(0, 15 - spent) });
  spent += result.costUsd;
  const slug = prompt.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 72) || "prompt";
  const body = {
    prompt,
    served: result.served,
    reason: result.reason,
    costUsd: result.costUsd,
    calls: result.calls,
    summary: result.summary,
    cuts: result.buy.cutList.map((cut) => ({ name: cut.name, qty: cut.quantity, lengthIn: cut.lengthIn, widthIn: cut.widthIn, thicknessIn: cut.thicknessIn, material: cut.material, notes: cut.notes ?? "" })),
    buy: result.buy.bom.map((line) => ({ name: line.name, qty: line.quantity, cost: line.estimatedCost ?? null, catalogId: line.catalogId ?? "", notes: line.notes ?? "" })),
    steps: result.buy.instructions.map((step) => ({ step: step.step, title: step.title, description: step.description })),
    snapshot: result.snapshot,
  };
  fs.writeFileSync(path.join(outDir, `${slug}.json`), JSON.stringify(body, null, 2));
  index.push({ prompt, served: result.served, reason: result.reason, costUsd: result.costUsd });
  console.log(`${result.served}\t$${result.costUsd.toFixed(4)}\t${prompt}\t${result.reason}`);
}
fs.writeFileSync(path.join(outDir, "index.json"), JSON.stringify({ spent, index }, null, 2));
console.log(`spent $${spent.toFixed(4)} across ${index.length} prompts`);
