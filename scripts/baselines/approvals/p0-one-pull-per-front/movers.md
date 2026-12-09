# Movers: one pull per front (P0)

Corpus: 2036 unique prompts (`corpus-prompts.ts`). Release `819a4eb8` vs this head, using `dump.ts` + `diff.ts` in this folder.

```
prompts 2036
movers 27
errors 0
```

**All 27 are a Buy-quantity change on one line, "Cabinet bar pulls".** No model, step, part-count or other Buy-line changes.
Predicted 27 before the fix: a release scan found 27 corpus builds where cup + bar pulls > drawer fronts + doors. Every drawer front still buys its one cup pull, and no build has more drawer fronts than drawer boxes, so no front is left without a pull.

Price moves only where the bar-pull count crosses a 5-pack: `pocket vanity`, `bathroom pocket vanity (original trapezoid, POCKET_DREAM)` (canary) and `pocket vanity from 2x2` each drop one pack (-$12.98). Outside this corpus, `sink base cabinet 51 wide` and `sink base cabinet 88 wide` (pinned in classI51) also drop one pack.

| prompt | Buy change | price |
|---|---|---|
| bathroom cabinet 24 wide 32 tall 18 deep with 1 drawer and 2 doors | Cabinet bar pulls 3→2 | $193.69 → $193.69 |
| bathroom pocket vanity (original trapezoid, POCKET_DREAM) | Cabinet bar pulls 8→2 | $506.43 → $493.45 |
| butcher block island 48 by 24 | Cabinet bar pulls 4→2 | $241.13 → $241.13 |
| butcher block island on wheels 42 by 30 | Cabinet bar pulls 4→2 | $274.17 → $274.17 |
| craft cabinet 30 wide 60 tall 16 deep with 2 doors and 2 drawers | Cabinet bar pulls 4→2 | $225.65 → $225.65 |
| dresser 48 wide 40 tall 20 deep with 3 drawers and 2 doors | Cabinet bar pulls 5→2 | $237.63 → $237.63 |
| file cabinet 20 wide 30 tall 24 deep with 1 door and 1 drawer | Cabinet bar pulls 2→1 | $198.68 → $198.68 |
| file cabinet | Cabinet bar pulls 5→2 | $229.65 → $229.65 |
| filing cabinet 30x30x24 2 doors 2 drawers | Cabinet bar pulls 4→2 | $253.11 → $253.11 |
| filing cabinet | Cabinet bar pulls 5→2 | $229.65 → $229.65 |
| hall cabinet 36 wide 34 tall 14 deep with 2 doors and 2 drawers | Cabinet bar pulls 4→2 | $216.66 → $216.66 |
| island with doors on casters | Cabinet bar pulls 3→2 | $228.71 → $228.71 |
| kitchen island 48 long 22 deep 36 tall with slat shelf | Cabinet bar pulls 4→2 | $251.09 → $251.09 |
| kitchen island 48 wide 36 tall 24 deep with 2 drawers and 2 doors | Cabinet bar pulls 4→2 | $255.09 → $255.09 |
| kitchen island 60x36x36 from 2x2 | Cabinet bar pulls 4→2 | $663.8 → $663.8 |
| kitchen island 60x36x36 | Cabinet bar pulls 4→2 | $340.42 → $340.42 |
| kitchen island on casters 60 long | Cabinet bar pulls 4→2 | $288.6 → $288.6 |
| kitchen island on casters | Cabinet bar pulls 3→2 | $228.71 → $228.71 |
| kitchen island | Cabinet bar pulls 3→2 | $195.67 → $195.67 |
| nightstand with a drawer and a door | Cabinet bar pulls 2→1 | $139.78 → $139.78 |
| pocket vanity from 2x2 | Cabinet bar pulls 8→2 | $777.66 → $764.68 |
| pocket vanity | Cabinet bar pulls 8→2 | $506.43 → $493.45 |
| rolling kitchen island | Cabinet bar pulls 3→2 | $228.71 → $228.71 |
| sideboard 60 wide 34 tall 18 deep with 2 doors and 3 drawers | Cabinet bar pulls 5→2 | $278.53 → $278.53 |
| tool cabinet 24 wide 36 tall 12 deep with 2 doors and 3 drawers | Cabinet bar pulls 5→2 | $191.22 → $191.22 |
| utility cabinet 30 wide 72 tall 16 deep with 2 drawers 2 doors and 3 shelves | Cabinet bar pulls 4→2 | $225.65 → $225.65 |
| wardrobe with drawers | Cabinet bar pulls 5→2 | $347 → $347 |
