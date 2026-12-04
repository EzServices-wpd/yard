/**
 * Date-stamped price checks ("Checked 2026-10-17.") are not a claim a person can verify.
 * No Buy note on the page or in the PDF may carry one. The coverage sentence stays.
 */
import test from "node:test";
import assert from "node:assert/strict";
import type { jsPDF } from "jspdf";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { buildPlanPdf } from "./pdf.ts";
import { finishQuarts, paintedSqFt, typedFinish } from "./typedFinish.ts";

const CLAIM = /checked \d{4}-\d{2}/i;

const pdfText = (doc: jsPDF) =>
  [...Buffer.from(doc.output("arraybuffer") as ArrayBuffer).toString("latin1").matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => m[1].replace(/\\(.)/g, "$1")).join(" ");

const coverage = (q: string) => {
  const p = generateFromPrompt(q);
  const plan = buildPlan(p);
  const f = typedFinish(p.typedPrompt || p.prompt);
  assert.ok(f, q);
  const sqft = paintedSqFt(plan);
  const note = `${sqft} sq ft of faces × ${f.coats} coat${f.coats > 1 ? "s" : ""} at ${f.coverageSqFt} sq ft per quart.`;
  const row = plan.bom.find((b) => b.name === f.product.name);
  assert.ok(row, q);
  assert.equal(row.quantity, finishQuarts(f, sqft));
  return { plan, note, pdf: pdfText(buildPlanPdf(p, plan)) };
};

test("class: no Buy note on the page or in the PDF contains /checked \\d{4}-\\d{2}/i", () => {
  const paint = coverage("pine bookshelf painted white");
  const stain = coverage("oak side table with walnut stain");
  assert.equal(paint.plan.bom.find((b) => /paint/i.test(b.name))!.notes, paint.note);
  assert.equal(stain.plan.bom.find((b) => /stain/i.test(b.name))!.notes, stain.note);
  // The PDF text extractor yields "x" for the note's "×". The sentence is otherwise the same.
  assert.ok(paint.pdf.includes(paint.note.replaceAll("×", "x")), paint.note);
  assert.ok(stain.pdf.includes(stain.note.replaceAll("×", "x")), stain.note);

  const plain = generateFromPrompt("pine bookshelf");
  const plainPlan = buildPlan(plain);
  assert.equal(typedFinish(plain.typedPrompt || plain.prompt), null);
  const plainPdf = pdfText(buildPlanPdf(plain, plainPlan));

  for (const [label, notes, pdf] of [
    ["paint", paint.plan.bom.map((b) => b.notes ?? ""), paint.pdf],
    ["stain", stain.plan.bom.map((b) => b.notes ?? ""), stain.pdf],
    ["no finish", plainPlan.bom.map((b) => b.notes ?? ""), plainPdf],
  ] as const) {
    for (const n of notes) assert.doesNotMatch(n, CLAIM, `${label} page note: ${n}`);
    assert.doesNotMatch(pdf, CLAIM, `${label} PDF`);
  }
});
