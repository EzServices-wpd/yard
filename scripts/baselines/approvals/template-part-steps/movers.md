# Movers: template steps name only parts on the cut list (row 840)

Corpus: 2036 unique prompts (`corpus-prompts.ts`: supportOrder.prompts.json, hunter-corpus, gate, PVC rack, evals/prompts.json).
Release `819a4eb8` vs this head. Tool: `dump.ts` + `diff.ts` in this folder (not a hand count).

```
prompts 2036
movers 21
errors 0
```

Every mover is **steps only**: the model, the Buy list (names and quantities), price and part count are the same on all 21.
Each loses exactly one step: the template step whose own part list was empty. The five nightstands also lose
the line "One drawer over an open shelf — not a mini dresser." from step 1, because they have 2 or 3 drawers and no shelf.

| prompt | model | Buy | price | steps | removed step |
|---|---|---|---|---|---|
| 3 drawer nightstand 28 wide 16 1/2 deep 28 tall | same | same | $192.2 → $192.2 | 11 → 10 | Glue in the shelf |
| jewellery box | same | same | $78.07 → $78.07 | 13 → 12 | Stand the main box — sides, back, front, bottom only |
| jewelry box 12 inches wide | same | same | $78.07 → $78.07 | 13 → 12 | Stand the main box — sides, back, front, bottom only |
| jewelry box from 2x2 | same | same | $73.39 → $73.39 | 14 → 13 | Stand the main box — sides, back, front, bottom only |
| jewelry box from 3/4 inch dowel | same | same | $33.94 → $33.94 | 12 → 11 | Stand the main box — sides, back, front, bottom only |
| jewelry box from pvc | same | same | $71.68 → $71.68 | 14 → 13 | Stand the main box — sides, back, front, bottom only |
| jewelry box with dividers | same | same | $78.07 → $78.07 | 13 → 12 | Stand the main box — sides, back, front, bottom only |
| jewelry box | same | same | $78.07 → $78.07 | 13 → 12 | Stand the main box — sides, back, front, bottom only |
| jewelry chest | same | same | $78.07 → $78.07 | 13 → 12 | Stand the main box — sides, back, front, bottom only |
| modern 2 drawer nightstand 23 wide 16 deep | same | same | $130.8 → $130.8 | 10 → 9 | Glue in the shelf |
| nightstand 18 wide 24 tall 16 deep with 2 drawers | same | same | $130.8 → $130.8 | 10 → 9 | Glue in the shelf |
| nightstand with 2 drawers walnut | same | same | $501.39 → $501.39 | 10 → 9 | Glue in the shelf |
| nightstand with 2 drawers | same | same | $130.8 → $130.8 | 10 → 9 | Glue in the shelf |
| small jewelry box | same | same | $78.07 → $78.07 | 13 → 12 | Stand the main box — sides, back, front, bottom only |
| small rolling kitchen island with drawer 33 wide 25 deep 36 tall | same | same | $240.18 → $240.18 | 13 → 12 | Glue in the middle shelf |
| treasure chest from 2x2 | same | same | $62.89 → $62.89 | 13 → 12 | Stand the main box — sides, back, front, bottom only |
| treasure chest from 3/4 inch dowel | same | same | $43.92 → $43.92 | 10 → 9 | Stand the main box — sides, back, front, bottom only |
| treasure chest from pvc | same | same | $51.7 → $51.7 | 13 → 12 | Stand the main box — sides, back, front, bottom only |
| treasure chest | same | same | $63.9 → $63.9 | 12 → 11 | Stand the main box — sides, back, front, bottom only |
| walnut jewelry box | same | same | $123.1 → $123.1 | 13 → 12 | Stand the main box — sides, back, front, bottom only |
| wooden jewelry box | same | same | $78.07 → $78.07 | 13 → 12 | Stand the main box — sides, back, front, bottom only |

Predicted before the change (placeholder scan of the same corpus on release): 5 "Shelf." nightstands, 15 "Sides, back, front, and bottom." lid chests, 1 "Middle shelf." island = 21. The run matched: 21.
