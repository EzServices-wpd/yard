"use client";

import { userText } from "@/lib/yard/userText";
import { inchFrac } from "@/lib/yard/inchText";
import { cutListIntro } from "@/lib/yard/wholeItems";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { planToMarkdown } from "@/lib/yard/report";
import { buildPlanPdf, headerAxes, headerTitle, slugPlan } from "@/lib/yard/pdf";
import { PlanStepPlate } from "@/components/workspace/plan-step-plate";
import { usd } from "@/lib/utils";
import type { BuildPlan, YardProject } from "@/lib/yard/types";
import { fmtUnitEnvelopeInches, isRoundUnitEnvelope } from "@/lib/yard/voiceHonesty";
import { shortSheetTalk } from "@/lib/yard/pdfFormat";
import { ideaSignature } from "@/lib/yard/ideaLibrary";
import { candidateFromPrint, keepPrintedIdea } from "@/lib/yard/ideaKeep";
import { buildIdOf } from "@/lib/feedback/buildId";
import { sendEvent } from "@/lib/feedback/sendEvent";

export function ExportDialog({
  project,
  plan,
  onClose,
}: {
  project: YardProject;
  plan: BuildPlan;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [dlNote, setDlNote] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [kept, setKept] = useState<"new" | "known" | null>(null);
  const [knownLabel, setKnownLabel] = useState("");
  const render = plan.render ?? project.render;
  const md = planToMarkdown(project, plan);
  // Build a preview blob only — never auto-download.
  useEffect(() => {
    let url: string | null = null;
    try {
      const blob = buildPlanPdf(project, plan).output("blob");
      url = URL.createObjectURL(blob);
      setPdfUrl(url);
      setDlNote(
        plan.partsKind === "whole"
          ? "Ready · every step drawn from the model, with the parts at actual size. Tap Save PDF for the shop copy."
          : "Ready · every step drawn from the model, plus a parts plate, cut diagrams, and a check-it page. Tap Save PDF when you want the file.",
      );
    } catch (err) {
      setDlNote(err instanceof Error ? err.message : "Could not build the PDF.");
    }
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [project, plan]);

  const printSig = ideaSignature(candidateFromPrint(project, plan));
  useEffect(() => {
    let live = true;
    void keepPrintedIdea(project, plan).then((result) => {
      if (!live) return;
      if (result.added) setKept("new");
      else if (result.knownLabel) {
        setKnownLabel(result.knownLabel);
        setKept("known");
      }
    });
    return () => {
      live = false;
    };
    // Signature is the printed plan. Re-opening the same sheet does not ask again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printSig]);

  // A2: each export of this build is an export event (sent once per kind per tab).
  const exported = (kind: "pdf" | "md" | "copy") => sendEvent({ bid: buildIdOf(project), ev: "export", kind });

  async function copyMd() {
    try {
      await navigator.clipboard.writeText(md);
      exported("copy");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setDlNote("Clipboard blocked — select the plan below and copy.");
    }
  }

  function downloadMd() {
    try {
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slugPlan(project.name)}-plan.md`;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      exported("md");
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      setDlNote("If no file appeared, this preview blocks downloads — use Copy instead.");
    } catch {
      setDlNote("Download blocked here. Use Copy.");
    }
  }

  function savePdf() {
    setPdfBusy(true);
    setDlNote(null);
    try {
      const doc = buildPlanPdf(project, plan);
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      setPdfUrl(url);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slugPlan(project.name)}-plan.pdf`;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      exported("pdf");
      setDlNote(
        "Saved. Every step picture in the file is drawn from the same model as the cut list.",
      );
    } catch (err) {
      setDlNote(err instanceof Error ? err.message : "Could not build the PDF.");
    } finally {
      setPdfBusy(false);
    }
  }

  const unit =
    project.fitted?.unit ??
    project.pocket?.unit ??
    project.overall;
  // Shared Dia×H densify — never W×H×W diameter echo on stranger paper/PDF chrome.
  const env = { shape: project.fitted?.unit?.shape, prompt: project.prompt, name: project.name };
  // A round unit keeps "dia × H"; everything else says the header's W × D × H (headerAxes), never the old W × H × D.
  const sizeLine = isRoundUnitEnvelope({ width: unit.width, height: unit.height, depth: unit.depth, ...env })
    ? fmtUnitEnvelopeInches(unit.width, unit.height, unit.depth, { ...env, legs: project.fitted?.unit?.legs })
    : headerAxes(project);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="yard-export-title" className="pointer-events-auto fixed inset-0 z-[60] flex flex-col bg-paper text-ink">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-rule px-4 py-3 print:hidden">
        <div className="min-w-0">
          <p className="truncate font-display text-lg text-ink">{headerTitle(project)}</p>
          <p className="text-xs text-ink-muted">
            {sizeLine} · the plan on paper
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={savePdf}
            disabled={pdfBusy}
            className="h-10 rounded-md bg-ink px-4 text-sm font-medium text-paper disabled:opacity-50"
          >
            {pdfBusy ? "Building…" : "Save PDF"}
          </button>
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="h-10 rounded-md border border-rule px-3 text-sm text-ink-muted hover:text-ink"
          >
            More
          </button>
          <button type="button" onClick={onClose} className="grid size-10 place-items-center text-ink-muted hover:text-ink" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
      </div>

      {moreOpen && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-rule bg-paper px-4 py-2 print:hidden">
          <button type="button" onClick={() => void copyMd()} className="h-9 rounded-md border border-rule px-3 text-xs text-ink">
            {copied ? "Copied" : "Copy markdown"}
          </button>
          <button type="button" onClick={downloadMd} className="h-9 rounded-md border border-rule px-3 text-xs text-ink">
            Download .md
          </button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        <article className="mx-auto max-w-2xl px-5 py-8 sm:px-8">
          <p className="text-sm font-medium text-ink-muted">Yard plan</p>
          <h1 id="yard-export-title" className="mt-2 font-display text-3xl tracking-tight text-ink">{headerTitle(project)}</h1>
          <p className="mt-2 font-mono text-sm tracking-tight text-ink">
            {sizeLine}
          </p>
          {(project.typedPrompt || project.prompt) && <p className="mt-3 text-sm leading-relaxed text-ink-muted">{project.typedPrompt || project.prompt}</p>}
          {kept === "new" && (
            <p className="mt-3 text-sm text-ink">
              New idea. It’s on{" "}
              <Link to="/ideas" className="underline decoration-rule underline-offset-4 hover:decoration-ink">
                Ideas
              </Link>
              .
            </p>
          )}
          {kept === "known" && (
            <p className="mt-3 text-sm text-ink-muted">
              Already on{" "}
              <Link
                to="/ideas"
                search={{ q: knownLabel }}
                className="text-ink underline decoration-rule underline-offset-4 hover:decoration-ink"
              >
                Ideas
              </Link>
              .
            </p>
          )}
          {dlNote && <p className="mt-3 text-xs text-ink-muted">{dlNote}</p>}

          {pdfUrl && (
            <object data={pdfUrl} type="application/pdf" className="mt-6 h-[70vh] w-full border border-rule" title="Plan PDF">
              <p className="p-4 text-sm text-ink-muted">
                PDF built.{" "}
                <a href={pdfUrl} download={`${slugPlan(project.name)}-plan.pdf`} className="underline">
                  Save the file
                </a>
              </p>
            </object>
          )}

          {render?.url && (
            <figure className="mt-6">
              <img src={render.url} alt={`Finished render of ${project.name}`} className="w-full border border-rule" />
              {render.scene && <figcaption className="mt-2 text-xs text-ink-muted">{render.scene}</figcaption>}
            </figure>
          )}

          <section className="mt-8">
            <h2 className="font-display text-xl text-ink">Check</h2>
            <p className="mt-2 text-sm text-ink-muted">{plan.feasibility.summary}</p>
            <ul className="mt-3 space-y-2 text-sm">
              {plan.feasibility.issues.map((issue, i) => (
                <li key={i} className="border-b border-rule/80 pb-2">
                  <p>{issue.message}</p>
                  {issue.suggestion && <p className="mt-0.5 text-ink-muted">{issue.suggestion}</p>}
                </li>
              ))}
            </ul>
          </section>

          {plan.cutList.length > 0 && (
            <section className="mt-8">
              <h2 className="font-display text-xl text-ink">{plan.partsKind === "whole" ? "Stick list" : "Cut list"}</h2>
              <p className="mt-1 text-xs text-ink-muted">
                {cutListIntro(plan)}
              </p>
              <table className="mt-3 w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-ink-muted">
                  <tr>
                    <td className="py-1 font-medium"> </td>
                    <th className="py-1 font-medium">Qty</th>
                    <th className="py-1 font-medium">Part</th>
                    <th className="py-1 font-medium">Size</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.cutList.map((c) => (
                    <tr key={c.id} className="border-t border-rule">
                      <td className="py-1.5 font-mono font-semibold">{c.label ?? ""}</td>
                      <td className="py-1.5 font-mono">{c.quantity}</td>
                      <td className="py-1.5">{c.name}</td>
                      <td className="py-1.5 font-mono text-ink-muted">
                        {inchFrac(c.lengthIn)}" × {inchFrac(c.widthIn)}" × {inchFrac(c.thicknessIn ?? 0.75)}"
                        {c.material ? (
                          <span className="mt-0.5 block text-[10px] text-ink-muted/80">{shortSheetTalk(c.material)}</span>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {plan.bom.length > 0 && (
            <section className="mt-8">
              <h2 className="font-display text-xl text-ink">Buy</h2>
              <p className="mt-1 text-xs text-ink-muted">
                {plan.partsKind === "whole"
                  ? `${plan.totals.pieces === 1 ? "1 full piece" : `${plan.totals.pieces} full pieces`} · glue · do not cut`
                  : `${plan.totals.pieces === 1 ? "1 piece" : `${plan.totals.pieces} pieces`}`}{" "}
                · {usd(plan.totals.estCostUsd)} estimated
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {plan.bom.map((b, i) => (
                  <li key={i}>
                    {b.quantity} {b.unit} · {b.name}
                    {b.estimatedCost != null ? ` · ${usd(b.estimatedCost)}` : ""}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-8">
            <h2 className="font-display text-xl text-ink">Build</h2>
            <p className="mt-2 text-xs text-ink-muted">
              Same pictures as the printed plan — orange is what you add, grey is already built.
            </p>
            <div className="mt-4">
              <PlanStepPlate project={project} plan={plan} overview className="aspect-[16/10] w-full" />
            </div>
            <ol className="mt-4 space-y-6">
              {plan.instructions.map((s) => (
                <li key={s.step} className="border-t border-rule pt-4">
                  <PlanStepPlate project={project} plan={plan} step={s} className="mb-3 aspect-[16/9] w-full" />
                  <div>
                    <p className="font-medium">
                      <span className="font-mono text-ink-muted">{String(s.step).padStart(2, "0")}</span> {s.title}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-muted">{userText(s.description)}</p>
                    {userText(s.tips) && <p className="mt-1 text-xs text-ink-muted">{userText(s.tips)}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <p className="mt-12 text-xs text-ink-muted">Yard — guidance only. Not stamped engineering.</p>
        </article>
      </div>
    </div>
  );
}
