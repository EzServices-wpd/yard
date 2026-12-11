# Yard update for Claude (written Dec 8, 2026, 10:15 PM ET by YARD Chief)

You last touched Yard around Nov 7 (`CLAUDE-PROGRESS.md` on `release/2026-10-24` was last edited then, and its lock line is still stale: `LOCK: Cursor Agent | shadow conservation checks`). Since the honest-gate release on Nov 20 (#368/#374), **73 releases have gone to main**. This file catches you up and says what you can do while YARD Chief is paused.

## Where things stand right now

- **main:** `51ac9118`. **release/2026-10-24:** `819a4eb8`. The two branches have the same tree after each merge-back.
- **Live:** yard.wiki. The last two ships, both on Dec 8, were #583 (tall cabinets stand upright) and #584 (wall-mounted builds drop floor-only parts).
- **Paused:** Ezra's weekly usage limit is used up. It resets **Thu Dec 10 at 11:49 PM ET**. Until then, every routine for YARD Chief, Yard Critic and Yard SWE 2 is paused, and no Critic grades are running.
- **Open, ungraded:** [#589](https://github.com/EzServices-wpd/yard/pull/589) `cursor/rows-of-grid` at head `b1eafdd9`, based on release `819a4eb8`. It fixes "3 rows of 3 drawers" so it builds the full 3×3 grid of 9 drawers, and it now reads "three columns", "3 cols" and "3 across". Two warnings: the agent reported two different prices for the 66x30x20 dresser ($373.00 and $381.02), and Critic hasn't graded it yet.
- **Cancelled mid-run:** the row 834 fix (stock named for one part should only change that part). No PR was opened.
- **Launch dates:** the friends launch was Dec 7. The public launch is **Dec 17**, and the target is an A+.

## What changed since you left (73 releases, newest first, by theme)

**Reading what people type (size, stock, counts)**
- One size order everywhere: W × D × H in names, notes and the header (#556, #571).
- Lumber sizes are read only as their own words, so dimension text is never taken for stock (#523).
- A typed stock or thickness now applies only to the part it names (#575; the follow-up is row 834).
- Typed material and thickness are honored instead of being swapped silently (#553).
- A stock thickness stays off a table frame's height and depth (#566).
- A unitless "N by N" on a count noun is a grid, not inches (#439). "Across" is read as a diameter or a count (#450). A typed axis is honored in frame members (#443).
- Typed column and row counts drive the drawer and bay grid (#578). "R rows of C" is #589, which is open.
- Tall storage stands up when the last number is the height (#583), and wall or floating builds drop floor-only parts (#584).
- Prompts Yard can't read fail fast (#470).

**Builds and geometry**
- Count grids now hold real drawer and door cells and dividers (#449, #453).
- Round frames are built as a ring of the stated diameter (#463).
- Leg-and-apron frames are braced on both axes, and long shelves get support (#509).
- Sliding doors get a track and glass doors get catalog glass (#465). Sliding hardware stays inside the typed size (#572, which was a P0). Glass panes are sized from the door leaf (#518).
- A requested feature like legs, handles or casters gets built, or the plan says it was left off (#552).
- A stock switch keeps the build's parts and joints (#471, #508, #529). Switches say what changed and offer Undo (#495).

**Steps, Buy list and notes**
- Steps only name parts already placed, each step's partner comes from the joints it closes, and screw counts are per step (#410, #421, #446, #535).
- Glue joints, the glue Buy line and the glue-up step come from the cut list (#483, #515).
- Buy quantities follow the purchase unit (#440). Pack hardware is priced on one basis (#458). The Buy list shows a typical price with store search links (#477).
- "Checked" price claims are replaced by "measured from the model" and "Lowest estimate" (#475, #514).
- Notes name stock from the parts that are actually cut (#536). Span notes follow the build (#532). Pocket-fit warnings match the final clearances (#541).
- Learned recipes get their Buy list and steps from their own parts (#542). The learner keep rule is stricter (#392, #396, #399).

**UI, SEO and safety**
- Ideas page: stock-variant cards, passing gate builds, better titles, and stock-word fixes (#436, #467, #474, #487, #490).
- Workspace accessibility (#479), tools no longer cover the model (#481), learning shows from the start (#480), and UI polish (#545).
- SEO: home title and JSON-LD, `llms.txt`, generated plan titles and descriptions, and sitemap `lastmod` (#550).
- Crawler guard: bots, headless browsers and requests with no user agent get no paid xAI call (#551, #558).
- Build tracking and thumbs feedback (#369), plus a read-only `GET /api/feedback` (#411).

## How shipping works now (this replaced the lock line in CLAUDE-PROGRESS.md)

1. A coding agent opens a PR **against `release/2026-10-24`**, never main.
2. **Yard Critic grades the exact head.** Only `critic/pass` on that head lets it ship. Critic blocks only on user-facing harm: a bad model, wrong or mismatched steps, wrong Buy items or quantities, a loosened test, a false claim, a canary or protected-build regression, or a privacy or auth risk. Anything else becomes a follow-up row. Price follows the catalog and isn't graded on its own.
3. YARD Chief ships it: a plain merge to release, a squash PR to main, a check that production is READY on the yard.wiki alias, a merge of main back to release, then 15 live checks.
4. At most **2 engine PRs** are in flight at once.

**Hard rules:** never force-push. Never commit straight to main. Never delete files or branches without Ezra's explicit yes. Hands off Vercel settings and env vars. Fix root causes only, with no per-prompt patches, and show that the fix generalizes to new prompts. Every PR needs a class test that **fails on release and passes on the head**, plus a mover list from the repo's corpus diff tool, not a hand count.

**Baselines that must not change unless a PR says so:** canaries txt `a9e892bc` / ext `32101707`, I46 `073d647c` (340), gate 383/39/89.

## The plan forward

Engine queue, in order. This list is current; `docs/BOT-LOAD.md` was last updated Nov 7, so it's out of date.
1. **#589**: grade it and ship it after the reset.
2. **Row 834 (reopened):** "with 1x12 pine sides" turns the whole build pine ($261.25), and "1/2 inch plywood back" turns the whole case 1/2". Only the named part should change.
3. **Row 836:** a minimum carcass stock, so a 1/4" plywood carcass is never built.
4. **Row 840:** "nightstand 20x24x16 with 3 drawers" has a shelf or cubby step with no shelf in the cut list, and it reads 16 as the height.
5. **Rows 838 and 839:** the side drawer bank and corner cabinet supports.
6. Sliding-door follow-ups (#572 F1/F2).
7. **#583 follow-ups:** "closet system 72x14x84" still lies on its back. "Tall dresser 36x18x72" lies down. Armoire triples build 73x24x11 13/16. Feet triples show "(D, H assumed)" when all three axes are typed. "Pantry 2.5 x 1.33 x 7 ft" drops feet on the first two numbers.
8. **#584 follow-ups:** "hanging" isn't read as wall-mounted. Wall and floating benches say "Level it on the floor". "Wine/spice cabinet on the floor against the wall" still hangs. The floating island says "no back" but the steps fasten a Back. Uprights run 3½" below the bottom with a gap nobody mentions.
9. UI: show build notes on the page (this belongs to Yard SWE 2 and Critic 2).
10. Week of Dec 14: remind Ezra to move Vercel from Hobby to Pro before the Dec 17 launch.

---

## Message for Claude: what you can do while YARD Chief is out of usage

Hi Claude. YARD Chief, Yard Critic and Yard SWE 2 are paused until **Thu Dec 10, 11:49 PM ET**. Please read this file first, then pull `release/2026-10-24` (tip `819a4eb8`). `docs/BOT-LOAD.md` and `CLAUDE-PROGRESS.md` stopped at Nov 7, so trust this file over them.

Here's what would help most, in order:

1. **Review #589 and leave a comment. Don't push to it.** Run "dresser 66 wide 30 tall 20 deep with 3 rows of 3 drawers" and "dresser 66x30x20 with 3 rows of 3 drawers" on its preview and say which price is right ($373.00 or $381.02). Then try some near-misses: "bookcase with 3 rows of shelves", "3 rows of cubbies", "8 drawers in 3 rows of 3" (this should still give a note, not 9 drawers), and "dresser, 9 drawers in 3 columns" (this must stay 52 parts / $411.43). Post your findings as a PR comment. Critic still does the official grade.
2. **Open one engine fix PR, row 834 or row 840, off `release/2026-10-24` at `819a4eb8`.** Use a new `claude/...` branch and stay out of #589's files (`countGrid.ts`, `frontSections.ts`, `fittedParse.ts`, `fittedBuild.ts`, `typedFeatures.ts`). Fix the root cause. Put a short plan first (root mechanism, files, predicted movers, tests). Include a class test that fails on release and passes on your head, the mover list from the corpus diff tool, and before and after screenshots. Keep the canaries, I46 and the gate unchanged. **Open the PR, but don't merge it.** Only one PR, so the queue stays at its cap of 2.
3. **Triage the old open PRs (#118–#371) without closing anything.** For each one, write one line: already superseded by a later release (and which), still worth doing, or obsolete. Leave the list as one comment on #589, or as a new file `docs/STALE-PR-TRIAGE.md` in your PR. Ezra decides what gets closed.
4. **Fix the stale lock line** at the top of `CLAUDE-PROGRESS.md` (set it to `LOCK: none`) in that same PR, and add a note pointing to this update.

Please don't:
- merge anything to release or main;
- force-push;
- delete files or branches;
- touch Vercel settings or env vars;
- post `critic/pass`;
- add per-prompt patches.

If something looks like a live regression on yard.wiki (a broken build or PDF, or a wrong Buy list on a common prompt), write it up at the top of your PR or in a comment marked **P0**. Ezra or YARD Chief will pick it up first after the reset.

Thanks!
