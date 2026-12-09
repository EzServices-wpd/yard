# Open PR triage (Dec 8, 2026)

These are the open PRs older than #589, checked against main `51ac9118` / release `819a4eb8`. **Nothing was closed. Ezra decides what gets closed.**
"On main" means the PR's files or behaviour can be found on main. "Missing" means its files aren't there.

| PR | Title | Verdict | Why |
|---|---|---|---|
| #118 | usable floors 2/5: every family refuses on every axis, naming the smallest usable size | **Still worth doing, but redo it fresh** | Stacked on the dead `usable-floors-1-table` branch and in conflict (`dirty`). Only 1/5 landed (#117 in #217, Oct 30). Main has no "smallest usable" refusal. Rebuild it off release instead of reviving the chain. |
| #119 | usable floors 3/5: parts stand on their carriers (row 141) | **Probably partly superseded; check first** | Stacked on #118. Support and placement work since then (step order v3 #304/#306, `supportGraph.ts`, #535) touches the same ground. Rerun its water-wheel and airplane checks on release before reopening it. |
| #120 | usable floors 4/5: a refused build is drawn as refused (rows 147, 149) | **Still worth doing after launch; needs Ezra's yes on wording** | Not on main. It adds a user-facing caption, "The faint outline is the size you typed.", which needs Ezra's yes. Stacked on #119. |
| #121 | usable floors 5/5: no surface shows a size for something that wasn't built | **Still worth doing; redo fresh** | Not on main (no `builtSize.test.ts`). The class test idea is good. Stacked on #120. |
| #202 | Refiner :20: unmatched sheet shell is engine's own build | **Probably obsolete** | A 2-line change opened **against main**, which the current flow doesn't allow. It still applies cleanly, so it never landed. If the refiner case still happens, reopen it against release with a class test. |
| #203 | A typed size is the finished outside on thin member stock | **Still worth doing, but this PR is obsolete** | Opened against main and conflicts with `promptMain.ts`. The class is still live: `box 6 wide 4 tall 4 deep from popsicle sticks` builds 8" deep on release. Redo it off release. |
| #231 | Rows 705/706: re-derive joints after a 1/2" plywood switch | **Probably superseded; check first** | Ezra said yes on Nov 1, but it was never merged, and its files (`rederive.ts`, `stockSwitchJoints.test.ts`) aren't on main. Stock-switch work since then covers the same class: #471/#491, #508/#510, #529/#530. Run its two tests on release. If they pass, close it. If not, the gap is a new row. |
| #290 | Linear stock keeps the recipe's frame | **Superseded** | `linearStockForm.test.ts` is on main. PVC/linear frame work landed through PVC rack joints v2 (#296/#303), PVC frames on the floor (#308/#309), cut at the fittings (#319/#323) and socket allowance (#327/#328). |
| #293 | Assembly steps follow what each part rests on | **Superseded** | Step order v3 (#304/#306) landed `supportOrder.ts` and its prompts, movers and unresolved files. This PR's `forwardOrder.ts` / `buildOrder.test.ts` approach never landed. |
| #294 | Join PVC rack pipes at the fittings the frame has | **Superseded** | `pipeRackFrame.ts` is on main via PVC rack joints v2 (#296/#303) and the follow-ups listed under #290. |
| #359 | Placement sentences name only parts already placed | **Obsolete** | Replaced by #366, which has the same title and was reworked. |
| #366 | Placement sentences name only parts already placed | **Partly superseded; check what's left** | #535/#537 ("Name assembly steps from parts already placed") landed the step-name half. The "Where" and placement-sentence half and `placedRelation.test.ts` aren't on main. Rerun its prompt list on release to see whether anything is still wrong. |
| #367 | Bind a size to the place it measures | **Superseded** | Place-kind binding (#373/#389, Nov 20) landed the same class. `placePair.test.ts` / `placeBinding.test.ts` from this PR aren't needed. |
| #371 | HOLD: needs Ezra yes (perf worker, HDR lighting) | **Still worth doing; Ezra's decision** | Not on main (only the 1k HDR is there, not the 256 one). It bears on the launch bar of "model on a phone in ≤3 s". Ezra still has to approve the extra first-visit download and the lighting change. |

Summary: 5 superseded or obsolete (#290, #293, #294, #359, #367). 4 to check against release before closing (#119, #231, #366, #202). 5 still worth doing but each needs a fresh PR or Ezra's call (#118, #120, #121, #203, #371).
