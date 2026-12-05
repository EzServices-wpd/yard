"use client";

import { userText } from "@/lib/yard/userText";
import { inchFrac } from "@/lib/yard/inchText";
import { cutListIntro, cutProgressRows } from "@/lib/yard/wholeItems";
import { getCatalogItem } from "@/lib/yard/catalog";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { useYard } from "@/lib/yard/store";
import { writeInstructions, renderProject } from "@/lib/ai/grok";
import { planToMarkdown } from "@/lib/yard/report";
import { downloadFlatSvg, bestFlatPlane, flatSvgString, type FlatPlane, type PaperSize } from "@/lib/yard/flat";
import { usd } from "@/lib/utils";
import { BuyList } from "@/components/workspace/buy-list";
import { PlanStepPlate } from "@/components/workspace/plan-step-plate";
import { CutRowDrawing } from "@/components/workspace/part-drawing";
import { NestPlate } from "@/components/workspace/nest-plate";
import { overlaps, setCutFocus } from "@/components/workspace/cut-focus";
import { useCutTicks } from "@/components/workspace/cut-ticks";
import { ExportDialog } from "@/components/workspace/export-dialog";
import { planSheetNest, sheetSizeLabel } from "@/lib/yard/nesting";
import type { BuildPlan } from "@/lib/yard/types";
import { shopWordsChipTalk, fmtUnitEnvelopeInches, assumedDensifyNotes } from "@/lib/yard/voiceHonesty";
import { stockSwapNotes } from "@/lib/yard/typedAsk";
import { shortSheetTalk } from "@/lib/yard/pdfFormat";
import { backerRowIds } from "@/lib/plan/backer";

const rowEl = (L: string) => document.querySelector(`tr[data-yard-cut-row="${CSS.escape(L)}"]`);

export function PlanDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const project = useYard((s) => s.project);
  const plan = useYard((s) => s.plan);
  const setPlan = useYard((s) => s.setPlan);
  const grokBusy = useYard((s) => s.grokBusy);
  const grokError = useYard((s) => s.grokError);
  const building = useYard((s) => s.building);

  // A landing brief (or any rebuild) clears the plan for a beat: keep the drawer open on the last plan,
  // and make the new one at the next frame, instead of closing under the reader.
  const lastPlan = useRef(plan);
  if (plan) lastPlan.current = plan;
  useEffect(() => {
    // Wait out the rebuild (and any house brief), so the new plan is made once, for the new build.
    if (!open || plan || building || grokBusy) return;
    const id = requestAnimationFrame(() => { if (!useYard.getState().plan) useYard.getState().makePlan(); });
    return () => cancelAnimationFrame(id);
  }, [open, plan, building, grokBusy]);
  const shown = plan ?? lastPlan.current;
  if (!open || !shown) return null;

  return (
    <PlanBody
      projectName={project.name}
      projectPrompt={project.prompt}
      plan={shown}
      setPlan={setPlan}
      grokBusy={grokBusy}
      grokError={grokError}
      onClose={onClose}
    />
  );
}

function PlanBody({
  projectName,
  projectPrompt,
  plan,
  setPlan,
  grokBusy,
  grokError,
  onClose,
}: {
  projectName: string;
  projectPrompt: string;
  plan: BuildPlan;
  setPlan: (plan: BuildPlan | null) => void;
  grokBusy: boolean;
  grokError: string | null;
  onClose: () => void;
}) {
  const project = useYard((s) => s.project);
  const generate = useYard((s) => s.generate);
  const activeStep = useYard((s) => s.activeStep);
  const setActiveStep = useYard((s) => s.setActiveStep);
  const setRender = useYard((s) => s.setRender);
  const liftTo3d = useYard((s) => s.liftTo3d);
  const [exportOpen, setExportOpen] = useState(false);
  const [scene, setScene] = useState(project.render?.scene ?? "");
  const [renderBusy, setRenderBusy] = useState(false);
  const [renderErr, setRenderErr] = useState<string | null>(null);
  const [showRender, setShowRender] = useState(false);
  const [flatPlane, setFlatPlane] = useState<FlatPlane | "auto">("auto");
  const [flatPaper, setFlatPaper] = useState<PaperSize>("letter");
  const [flatNote, setFlatNote] = useState<string | null>(null);
  const [showFlatPreview, setShowFlatPreview] = useState(false);
  const render = plan.render ?? project.render;

  const flatPreview = useMemo(() => {
    if (!showFlatPreview) return null;
    try {
      const plane = flatPlane === "auto" ? bestFlatPlane(project) : flatPlane;
      const { svg, map, paper } = flatSvgString(project, { plane, paper: flatPaper });
      return { svg, map, paper, plane };
    } catch {
      return null;
    }
  }, [showFlatPreview, flatPlane, flatPaper, project]);

  function printFlatMap() {
    try {
      const plane = flatPlane === "auto" ? bestFlatPlane(project) : flatPlane;
      const { paperLabel } = downloadFlatSvg(project, { plane, paper: flatPaper });
      setFlatNote(`2D map downloaded (${paperLabel}, ${plane} view). Open the SVG and print — scale to fit page, no margins crop.`);
    } catch (err) {
      setFlatNote(err instanceof Error ? err.message : "Could not build the 2D map.");
    }
  }

  async function grokSteps() {
    useYard.setState({ grokBusy: true, grokError: null });
    try {
      const itemName = project.primaryMaterialId?.replace(/_/g, " ") ?? undefined;
      const fullBaseline = plan.instructions.map((s) => ({
        step: s.step,
        title: s.title,
        description: s.description,
        tips: s.tips,
        partsUsed: s.partsUsed,
      }));

      async function callWrite(baseline: typeof fullBaseline) {
        return writeInstructions({
          data: {
            prompt: projectPrompt || projectName,
            planText: planToMarkdown(project, plan),
            baseline,
            kind: project.kind,
            materialName: itemName,
            pieceCount: project.instances.length || project.panels.length || undefined,
            joints: project.buildStats?.joints,
            envelope: fmtUnitEnvelopeInches(project.overall.width, project.overall.height, project.overall.depth, { shape: project.fitted?.unit?.shape, prompt: project.prompt, name: project.name, legs: project.fitted?.unit?.legs }),
          },
        });
      }

      let res = await callWrite(fullBaseline);

      if (!res.ok) {
        const shortBaseline = fullBaseline.map((s) => ({
          step: s.step,
          title: s.title,
          description: (s.description || "").slice(0, 120),
          tips: s.tips ? s.tips.slice(0, 80) : undefined,
          partsUsed: s.partsUsed,
        }));
        res = await callWrite(shortBaseline);
      }

      if (!res.ok) {
        useYard.setState({
          grokError:
            res.error ||
            "Could not add more instructions. Check that AI is available, then try again.",
        });
        return;
      }
      const byStep = new Map(res.steps.map((s) => [s.step, s]));
      const merged = plan.instructions.map((orig) => {
        const enriched = byStep.get(orig.step);
        if (!enriched) return orig;
        return {
          ...orig,
          title: enriched.title || orig.title,
          description: enriched.description || orig.description,
          tips: enriched.tips ?? orig.tips,
        };
      });
      const extra = res.steps.filter((s) => !plan.instructions.some((o) => o.step === s.step));
      setPlan({
        ...plan,
        instructions: [...merged, ...extra],
        grokNotes:
          "Steps enriched for this project — same order and counts, more detail on holds, square checks, and what good looks like. Bench photos kept.",
      });
    } catch {
      useYard.setState({
        grokError: "Could not reach the instruction service. Try again in a moment.",
      });
    } finally {
      useYard.setState({ grokBusy: false });
    }
  }

  async function makeRender() {
    setRenderBusy(true);
    setRenderErr(null);
    try {
      const brief = [
        project.notes.slice(0, 4).join(" "),
        project.pocket
          ? (() => {
              const w = project.pocket.walls;
              const flared = Math.abs(w.leftAngleDeg) > 0.5 || Math.abs(w.rightAngleDeg) > 0.5;
              const notch = w.notch
                ? w.notch.side === "back"
                  ? `, standing in front of a ${w.notch.depth} inch ledge along the back wall`
                  : `, beside a ${w.notch.width} by ${w.notch.depth} inch chase in the ${w.notch.side} corner`
                : "";
              const stock = getCatalogItem(project.primaryMaterialId)?.name ?? "oak plywood";
              return `${flared ? "Trapezoidal" : "Straight-sided"} pocket vanity${notch}, ${project.pocket.unit.width} by ${project.pocket.unit.depth} by ${project.pocket.unit.height} inches, ${stock}, drawers, mirror, upper cabinets.`;
            })()
          : "",
        project.fitted ? `${project.fitted.program} in ${project.fitted.unit.width} by ${project.fitted.unit.depth} by ${project.fitted.unit.height} inch plywood.` : "",
        project.instances.length
          ? `${project.instances.length} pieces of ${project.primaryMaterialId}, ${project.overall.height.toFixed(0)} inches tall.`
          : "",
      ]
        .filter(Boolean)
        .join(" ");
      const res = await renderProject({
        data: {
          name: project.name,
          prompt: project.prompt,
          brief,
          scene: scene.trim() || undefined,
        },
      });
      if (!res.ok) {
        setRenderErr(res.error);
        return;
      }
      setRender({ url: res.url, prompt: res.prompt, scene: res.scene });
    } catch {
      setRenderErr("Could not render.");
    } finally {
      setRenderBusy(false);
    }
  }

  const housePath = project.kind === "closet" || project.kind === "opening" || Boolean(project.fitted);
  const paperCraft = Boolean(project.flat && !project.flat.lifted);
  const nest = useMemo(
    () => {
      // The same sheets Buy counted (one nest per plan); named solid boards are never on a sheet.
      if (plan.partsKind === "whole") return null;
      return (plan.sheetNest ?? planSheetNest(plan.cutList)).sheets;
    },
    [plan.cutList, plan.partsKind, plan.sheetNest],
  );
  const nestSheets = nest?.sheets ?? [];
  const backerSheets = plan.partsKind === "whole" ? [] : (plan.sheetNest?.backer?.sheets ?? []);
  // Only real backer panels (thin sheet stock on the plan's backer sheets): never a dowel, stick, skewer or pane.
  const backerIds = useMemo(() => backerRowIds(plan), [plan]);
  const thinCuts = plan.cutList.filter((c) => backerIds.has(c.id));
  // Every sheet-goods build gets its sheet (it is what the cut list is cut from), not only house builds.
  const houseNest = nestSheets.length > 0;
  const [activeLetter, setActiveLetter] = useState<string | null>(null);
  // Linking runs on SWE's partIds (the 3D part ids); a row or piece without them falls back to its letter.
  const focusIds = useMemo(() => {
    const row = activeLetter ? plan.cutList.find((c) => c.label === activeLetter) : null;
    return new Set<string>(row?.partIds ?? []);
  }, [activeLetter, plan.cutList]);
  useEffect(() => { setCutFocus(focusIds); }, [focusIds]);
  useEffect(() => () => setCutFocus(null), []);
  const [ticks, toggleTick] = useCutTicks(`${project.prompt}|${project.overall.width}x${project.overall.height}x${project.overall.depth}|${project.primaryMaterialId}`);
  const cutCount = cutProgressRows(plan).filter((c) => ticks.has(c.label!)).length;
  // Tap a letter on the sheet: light its pieces and its row, and bring the row into view.
  // A row's drawing opens under it and the last one closes: keep the tapped row still under the finger.
  const pinRow = useRef<{ L: string; top: number } | null>(null);
  useLayoutEffect(() => {
    const pin = pinRow.current;
    pinRow.current = null;
    const row = pin && rowEl(pin.L);
    const box = row?.closest(".overflow-y-auto");
    if (row && box) box.scrollTop += row.getBoundingClientRect().top - pin.top;
    // Then bring an opened drawing fully above the Save PDF bar (a bottom row's would open out of view).
    const pic = document.querySelector("[data-yard-part-row]");
    const area = pic?.closest(".overflow-y-auto");
    const over = pic && area ? pic.getBoundingClientRect().bottom - area.getBoundingClientRect().bottom + 8 : 0;
    if (area && over > 0) area.scrollTop += over;
  }, [activeLetter]);
  // Escape closes the open drawing; focus stays on the letter that opened it. The export dialog keeps its own Escape.
  useEffect(() => {
    if (!activeLetter || exportOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) setActiveLetter(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeLetter, exportOpen]);
  const pickLetter = useCallback((letter: string, fromSheet: boolean) => {
    setActiveLetter((cur) => (cur === letter && !fromSheet ? null : letter));
    const top = !fromSheet && rowEl(letter)?.getBoundingClientRect().top;
    if (typeof top === "number") pinRow.current = { L: letter, top };
    if (fromSheet) {
      const row = document.querySelector(`[data-yard-cut-row="${CSS.escape(letter)}"]`);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      row?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
    }
  }, []);
  const nestSizes = [...new Set(nestSheets.map((s) => sheetSizeLabel(s).replace("x", "×")))];
  const nestTitle =
    nestSizes.length === 1 ? `Cut this ${nestSizes[0]} plywood` : nestSizes.length > 1 ? "Cut these sheets" : "Cut this plywood";
  const tone =
    plan.feasibility.status === "critical"
      ? "text-danger"
      : plan.feasibility.status === "warnings"
        ? "text-warn"
        : "text-ok";
  const hasIssues = plan.feasibility.issues.length > 0;

  return (
    <aside aria-labelledby="yard-plan-title" className="pointer-events-none fixed inset-0 z-50 flex justify-end print:static print:bg-paper print:text-ink">
      <div className="pointer-events-auto flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl sm:max-w-xl print:max-w-none print:border-0 print:bg-paper">
        <div className="flex items-center justify-between border-b border-border px-5 py-4 print:hidden">
          <div>
            <h2 id="yard-plan-title" className="font-display text-xl text-fg">Build plan</h2>
            <p className={`mt-0.5 text-xs ${tone}`}>{plan.feasibility.summary}</p>
            {plan.effort && (
              <p className="mt-1 text-[11px] text-faint">
                About {plan.effort} · {usd(plan.totals.estCostUsd)} all-in
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} className="grid size-11 place-items-center text-muted hover:text-fg" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 space-y-8 overflow-y-auto px-5 py-6 text-sm">
          {houseNest && (
            <section data-yard-nest-hero="1">
              <h3 className="font-display text-lg text-fg">{nestTitle}</h3>
              <p className="mt-1 text-xs text-muted">
                Letters match the cut list. 1/8" kerf included. Grain runs long.
                {thinCuts.length
                  ? ` Thin backer (${thinCuts.map((t) => t.label ?? t.name).join(", ")}) is cut from its own 1/4" sheet${backerSheets.length ? " (last below)" : ""}, never the 3/4" ply — buy it separately${thinCuts.some((c) => Math.max(c.lengthIn, c.widthIn) > 96) ? " (4×10 for full-height backs)" : ""}.`
                  : ""}
              </p>
              <div className="mt-3 space-y-3">
                {nestSheets.map((sheet) => (
                  <NestPlate key={sheet.index} sheet={sheet} sheetCount={nestSheets.length} active={activeLetter} focus={focusIds} done={ticks} onPick={(l) => pickLetter(l, true)} />
                ))}
                {backerSheets.map((sheet) => (
                  <NestPlate key={`backer-${sheet.index}`} sheet={sheet} sheetCount={backerSheets.length} active={activeLetter} focus={focusIds} done={ticks} onPick={(l) => pickLetter(l, true)} backer />
                ))}
              </div>
              {nest && nest.unplaced.length > 0 && (
                <p className="mt-2 text-xs text-warn">
                  Could not fit {nest.unplaced.map((p) => p.label || p.name).join(", ")} on these sheets. They need a
                  bigger sheet or a splice — not a guessed size.
                </p>
              )}
            </section>
          )}

          {plan.cutList.length > 0 && (
            <section>
              <h3 className="font-display text-lg text-fg">{plan.partsKind === "whole" ? "Stick list" : "Cut list"}</h3>
              <p className="mt-1 text-xs text-muted">
                {cutListIntro(plan)}
              </p>
              {cutProgressRows(plan).length > 0 && (
                <p className="mt-1 text-xs text-fg" data-yard-cut-progress aria-live="polite">
                  {cutCount} of {cutProgressRows(plan).length} sizes cut
                </p>
              )}
              <table className="mt-3 w-full text-left text-xs">
                <thead className="text-faint">
                  <tr>
                    <td className="py-1 font-medium"> </td>
                    <th className="py-1 font-medium">Qty</th>
                    <th className="py-1 font-medium">Part</th>
                    <th className="py-1 font-medium">Size</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.cutList.map((c) => {
                    const L = c.label ?? "";
                    const done = !!L && ticks.has(L);
                    const thin = backerIds.has(c.id);
                    return (
                      <Fragment key={c.id}>
                      <tr
                        data-yard-cut-row={L}
                        data-active={overlaps(c, focusIds, activeLetter) ? "1" : undefined}
                        data-part-ids={c.partIds?.join(" ") || undefined}
                        data-done={done ? "1" : undefined}
                        className="yard-cut-row border-t border-border/70"
                      >
                        <td className="py-0.5 pr-1">
                          {L ? (
                            <span className="flex items-center">
                              {!c.whole && (
                                <label className="grid size-11 cursor-pointer place-items-center" title={`Mark ${L} cut`}>
                                  <input
                                    type="checkbox"
                                    checked={done}
                                    onChange={() => toggleTick(L)}
                                    aria-label={`${L}, ${c.name}: cut`}
                                    className="size-4 accent-mark"
                                  />
                                </label>
                              )}
                              <button
                                type="button"
                                onClick={() => pickLetter(L, false)}
                                aria-pressed={L === activeLetter}
                                aria-label={`Show ${L} on the sheet`}
                                className="grid size-11 place-items-center font-mono font-semibold text-fg"
                              >
                                {L}
                              </button>
                            </span>
                          ) : null}
                        </td>
                        <td className="py-1.5 font-mono">{c.quantity}</td>
                        <td className="py-1.5">
                          {c.name}
                          {c.notes ? <span className="mt-0.5 block text-[10px] text-faint">{c.notes}</span> : null}
                          {thin ? <span className="mt-0.5 block text-[10px] text-faint" data-yard-backer-note>1/4" backer: cut from its own 1/4" sheet, not the 3/4" ply.</span> : null}
                        </td>
                        <td className="py-1.5 font-mono text-muted">
                          {inchFrac(c.lengthIn)}" × {inchFrac(c.widthIn)}" × {inchFrac(c.thicknessIn ?? 0.75)}"
                          {c.material ? (
                            <span className="mt-0.5 block text-[10px] text-faint">{shortSheetTalk(c.material)}</span>
                          ) : null}
                        </td>
                      </tr>
                      {/* The tapped row's part: in place and alone, from the live drawing (no new words). */}
                      <CutRowDrawing project={project} plan={plan} row={c} active={!!L && L === activeLetter} />
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}

          <BuyList plan={plan} />

          {(!housePath || hasIssues) && (
            <section>
              <h3 className="font-display text-lg text-fg">Check</h3>
              <p className={`mt-1 text-xs ${tone}`}>{plan.feasibility.summary}</p>
              {hasIssues && (
                <ul className="mt-3 space-y-2">
                  {plan.feasibility.issues.slice(0, 4).map((issue, i) => (
                    <li key={i} className="border-b border-border/60 pb-2">
                      <p className="text-fg">{issue.message}</p>
                      {issue.suggestion && <p className="mt-0.5 text-muted">{issue.suggestion}</p>}
                    </li>
                  ))}
                </ul>
              )}
              {plan.feasibility.issues.length > 4 && (
                <p className="mt-2 text-xs text-faint">{plan.feasibility.issues.length - 4} more on the printed plan.</p>
              )}
            </section>
          )}

          <section>
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg text-fg">Build</h3>
              <button
                type="button"
                onClick={() => void grokSteps()}
                disabled={grokBusy}
                className="text-xs text-muted hover:text-fg disabled:opacity-50 print:hidden"
              >
                {grokBusy ? "Adding detail…" : "Add more instructions"}
              </button>
            </div>
            {grokError && <p className="mt-2 text-xs text-danger">{grokError}</p>}
            {plan.grokNotes && <p className="mt-2 text-xs text-muted">{plan.grokNotes}</p>}
            <p className="mt-2 text-[11px] text-faint print:hidden">
              Orange is what you add in the step. Grey is already built. Same pictures as the printed plan. Click a step to view it on the bench.
            </p>
            {housePath && (
              <div className="mt-2 rounded-md border border-border/70 bg-elevated/40 px-3 py-2 text-[11px] leading-relaxed text-muted">
                <p className="font-medium text-fg">Shop words used in this plan</p>
                <p className="mt-1">{shopWordsChipTalk(`${project.prompt ?? ""} ${project.name}`, project.panels.map((p) => `${p.name} ${p.type}`).join(" "))}</p>
              </div>
            )}
            {project.holdStockId && (project.notes ?? []).some((n) => /^This is a display (?:model|piece)\b/.test(n)) && (
              <div className="mt-2 rounded-md border border-border/70 bg-elevated/40 px-3 py-2 text-[11px] leading-relaxed text-muted">
                <p>{(project.notes ?? []).find((n) => /^This is a display (?:model|piece)\b/.test(n))}</p>
                <button
                  type="button"
                  className="mt-2 h-11 min-h-11 rounded-full border border-fg/40 px-3 text-xs text-fg"
                  onClick={() => generate(project.prompt, project.holdStockId, undefined, { fresh: true })}
                >
                  Switch to {getCatalogItem(project.holdStockId)?.name ?? "stock that holds"}
                </button>
              </div>
            )}
            {stockSwapNotes(project.notes).length > 0 && (
              <div className="mt-2 rounded-md border border-border/70 bg-elevated/40 px-3 py-2 text-[11px] leading-relaxed text-muted">
                <p className="font-medium text-fg">Stock</p>
                {stockSwapNotes(project.notes).map((n) => (
                  <p key={n} className="mt-1">
                    {userText(n)}
                  </p>
                ))}
              </div>
            )}
            {assumedDensifyNotes(project.notes).length > 0 && (
              <div className="mt-2 rounded-md border border-border/70 bg-elevated/40 px-3 py-2 text-[11px] leading-relaxed text-muted">
                <p className="font-medium text-fg">Assumed size</p>
                {assumedDensifyNotes(project.notes).map((n) => (
                  <p key={n} className="mt-1">
                    {userText(n)}
                  </p>
                ))}
              </div>
            )}
            <div className="mt-3">
              <PlanStepPlate project={project} plan={plan} overview className="aspect-[16/10] w-full" />
              <p className="mt-1 text-center font-mono text-[10px] text-faint">Finished piece</p>
            </div>
            <ol className="mt-3 space-y-3">
              {plan.instructions.map((s) => {
                const on = activeStep === s.step;
                return (
                  <li key={s.step}>
                    <button
                      type="button"
                      onClick={() => {
                        if (on) {
                          setActiveStep(null);
                          return;
                        }
                        setActiveStep(s.step);
                        onClose();
                      }}
                      className={`flex w-full flex-col gap-2 rounded-md border p-3 text-left transition ${
                        on ? "border-fg/40 bg-elevated" : "border-transparent hover:border-border"
                      }`}
                    >
                      <PlanStepPlate project={project} plan={plan} step={s} className="aspect-[16/9] w-full" />
                      <span className="min-w-0">
                        <span className="block font-medium text-fg">
                          <span className="font-mono text-faint">{String(s.step).padStart(2, "0")}</span> {s.title}
                        </span>
                        <span className="mt-1 block text-muted">{userText(s.description)}</span>
                        {userText(s.tips) && <span className="mt-1 block text-xs text-faint">{userText(s.tips)}</span>}
                        <span className="mt-2 block text-xs text-faint print:hidden">
                          {on ? "On the bench now — click again to leave" : "View this step on the bench"}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>

          {(paperCraft || !housePath) && (
            <section>
              <h3 className="font-display text-lg text-fg">2D map</h3>
              <p className="mt-1 text-xs text-muted">
                {project.flat && !project.flat.lifted
                  ? "Printable gluing diagram — whole sticks on the lines, glue ends, do not cut."
                  : "Flat stock layout for print — same pieces as the 3D model, orthographic."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="text-xs text-faint">
                  Face
                  <select
                    value={flatPlane}
                    onChange={(e) => setFlatPlane(e.target.value as FlatPlane | "auto")}
                    className="ml-1.5 h-8 rounded-md border border-border bg-bg px-2 text-sm text-fg"
                  >
                    <option value="auto">Auto</option>
                    <option value="front">Front</option>
                    <option value="top">Top</option>
                    <option value="side">Side</option>
                  </select>
                </label>
                <label className="text-xs text-faint">
                  Paper
                  <select
                    value={flatPaper}
                    onChange={(e) => setFlatPaper(e.target.value as PaperSize)}
                    className="ml-1.5 h-8 rounded-md border border-border bg-bg px-2 text-sm text-fg"
                  >
                    <option value="letter">Letter</option>
                    <option value="letter-landscape">Letter landscape</option>
                    <option value="8x10">8×10</option>
                    <option value="a4">A4</option>
                  </select>
                </label>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowFlatPreview((v) => !v)}
                  className="h-10 rounded-md border border-border text-sm text-fg"
                >
                  {showFlatPreview ? "Hide preview" : "Live preview"}
                </button>
                <button
                  type="button"
                  onClick={printFlatMap}
                  className="h-10 rounded-md border border-border text-sm text-fg"
                >
                  Download SVG
                </button>
              </div>
              {showFlatPreview && flatPreview && (
                <div className="mt-2 overflow-hidden rounded-md border border-border bg-bg">
                  <p className="border-b border-border px-2 py-1 text-[11px] text-faint">
                    {flatPreview.plane} · {flatPreview.map.pieceCount}{" "}
                    {project.flat && !project.flat.lifted
                      ? "whole sticks · glue ends"
                      : "pieces"}{" "}
                    · {flatPreview.paper.label}
                  </p>
                  <div
                    className="max-h-72 overflow-auto p-2 [&_svg]:h-auto [&_svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: flatPreview.svg }}
                  />
                </div>
              )}
              {showFlatPreview && !flatPreview && (
                <p className="mt-2 text-xs text-danger">Could not draw a 2D preview for this project.</p>
              )}
              {project.flat && !project.flat.lifted && (
                <button
                  type="button"
                  onClick={() => {
                    const next = liftTo3d();
                    if (next) {
                      setFlatNote(
                        `Lifted to 3D — ${next.instances.length} whole sticks · glue ends · do not cut. Same outline ratios, dual face + cross-ties. Close and reopen Build plan for a fresh plan.`,
                      );
                    }
                  }}
                  className="mt-2 h-10 w-full rounded-md bg-accent text-sm font-medium text-accent-fg"
                >
                  Convert to 3D
                </button>
              )}
              {project.flat?.lifted && (
                <p className="mt-2 text-xs text-muted">Already lifted from 2D paper layout — still whole sticks, no cuts.</p>
              )}
              {flatNote && <p className="mt-2 text-xs text-muted">{flatNote}</p>}
            </section>
          )}

          {(!housePath || showRender || render?.url) && (
            <section>
              {housePath && !showRender && !render?.url ? null : (
                <>
                  <h3 className="font-display text-lg text-fg">Render</h3>
                  <p className="mt-1 text-xs text-muted">
                    After the design is set, generate a photograph of the finished piece to sit with the instructions.
                  </p>
                  {render?.url && (
                    <img
                      src={render.url}
                      alt={`Finished render of ${project.name}`}
                      className="mt-3 w-full rounded-md border border-border object-cover"
                    />
                  )}
                  <label className="mt-3 block">
                    <span className="text-xs text-faint">Scene (optional)</span>
                    <input
                      value={scene}
                      onChange={(e) => setScene(e.target.value)}
                      placeholder="white subway-tile bathroom, morning light"
                      className="mt-1 h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg outline-none ring-fg/15 placeholder:text-faint focus:ring-2"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void makeRender()}
                    disabled={renderBusy}
                    className="mt-2 h-10 w-full rounded-md border border-border text-sm text-fg disabled:opacity-50"
                  >
                    {renderBusy ? "Rendering…" : render?.url ? "Render again" : "Render the finished piece"}
                  </button>
                  {renderErr && <p className="mt-2 text-xs text-danger">{renderErr}</p>}
                </>
              )}
            </section>
          )}

          {housePath && !showRender && !render?.url && (
            <button
              type="button"
              onClick={() => setShowRender(true)}
              className="text-xs text-muted underline-offset-2 hover:text-fg hover:underline print:hidden"
            >
              Show finished look (optional)
            </button>
          )}
        </div>

        <div className="flex gap-2 border-t border-border p-4 print:hidden">
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="h-11 flex-1 rounded-md bg-accent text-sm font-medium text-accent-fg"
            aria-label="Save the plan as PDF"
          >
            Save PDF
          </button>
        </div>
      </div>
      {exportOpen && <ExportDialog project={project} plan={plan} onClose={() => setExportOpen(false)} />}
    </aside>
  );
}
