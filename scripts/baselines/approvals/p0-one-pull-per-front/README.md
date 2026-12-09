# P0: one pull per front, of the front's own type

Rule: a drawer front buys one cup pull (drawer hardware, `report.ts`). A door leaf buys one bar pull (`hingedBuy`, `hingedLeaf.ts`). Both lines are counted from the fronts once. A typed knob is a pull (`featureContract.ts`), so it never adds a second line.

Caused by `56d2b61b` (Oct 4, "Bar pulls and cup pulls are counted per door or drawer"). It made the bar-pull count doors + drawer fronts while the cup-pull line already counted the drawer fronts. It moved to `hingedLeaf.ts` in #23 and was copied into the sliding-door branch in #465. Probes on dresser with 3 drawers and 2 doors: `56d2b61b~1` bought 1 cup + 1 bar line, `56d2b61b` 3 cup + 5 bar, `767af573` (#23) 3 cup + 5 bar, release `819a4eb8` 3 cup + 5 bar.

```bash
npx tsx --test src/lib/yard/onePullPerFront.test.ts
```

`pin-retarget.NEEDS-EZRA-YES.patch` is **not applied**. It retargets the pocket-vanity canary and five existing pinned prices that move because the vanity and two sink bases now buy one 5-pack of bar pulls fewer. Those are edits to tests that pin old behaviour, plus a canary, so they wait for Ezra's yes. Apply it with `git apply` after the yes.
