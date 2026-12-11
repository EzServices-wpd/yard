# P0: one pull per front, of the front's own type

Rule: a drawer front buys one cup pull (drawer hardware, `report.ts`). A door leaf buys one bar pull (`hingedBuy`, `hingedLeaf.ts`). Both lines are counted from the fronts once. A typed knob is a pull (`featureContract.ts`), so it never adds a second line.

Caused by `56d2b61b` (Oct 4, "Bar pulls and cup pulls are counted per door or drawer"). It made the bar-pull count doors + drawer fronts while the cup-pull line already counted the drawer fronts. It moved to `hingedLeaf.ts` in #23 and was copied into the sliding-door branch in #465. Probes on dresser with 3 drawers and 2 doors: `56d2b61b~1` bought 1 cup + 1 bar line, `56d2b61b` 3 cup + 5 bar, `767af573` (#23) 3 cup + 5 bar, release `819a4eb8` 3 cup + 5 bar.

```bash
npx tsx --test src/lib/yard/onePullPerFront.test.ts
```

The pin retarget is applied (Chief, standing authority t1507u). The pocket-vanity canary is $493.45 (bar pulls 8 → 2, one 5-pack). `classI51` sink bases that also drop one pack: `sink base cabinet 51 wide` $285.60, `sink base cabinet 88 wide` $349.01. The Buy note is `One bar pull on each door (N pulls).`
