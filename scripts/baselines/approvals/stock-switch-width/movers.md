# Movers: a 1/2" stock switch keeps the width (#231)

Release `819a4eb8` vs this head, using `dump.ts` + `diff.ts` in this folder over the 2036-prompt corpus (`corpus-prompts.ts`).

## Plain builds (no switch): 0 movers

```
prompts 2036
movers 0
errors 0
```

Every default build, every canary and every gate row is unchanged. The change only runs on a stock switch (`generateFromPrompt(prompt, stock)`, the stock chip).

## The same corpus switched to 1/2" plywood (`plywood-1-2-4x8`): 1212 movers

```
prompts 2036
movers 1212
errors 0
```

- **1141** builds are back to the width their header states. 981 had lost 1/4", and 160 door builds had lost 1/16" (35 15/16 → 36). After the switch, **no mover's drawn width differs from its header width.**
- **71** builds keep their width, because a top or a front already set it, but the parts inside now meet the right-hand side, which was left 1/4" inside the top's edge.
- **83** change the Buy list. **8 prices go up** (listed below). 69 go down, because of sheet nesting and screw packs at the new sizes.
- **1** gains a part: `maple 1x10 record console 54 wide` (9 → 10). Its inside span is 1/4" longer now, so the span rule stands one more support.

### Price-ups (each needs Ezra's yes)

| prompt (switched to 1/2" plywood) | Buy change | price |
|---|---|---|
| bathroom vanity with a pocket for the trash can | 1/2" Plywood 4×8 1→2 | $110.89 → $152.89 |
| hall tree | #8 x 1" wood screws 1→2 | $82.92 → $90.89 |
| linen cupboard in the hallway alcove 28 wide 80 tall 15 deep with 2 doors | 1/2" Plywood 4×8 2→3 | $196.33 → $238.33 |
| maple 1x10 record console 54 wide | #8 x 1" wood screws 1→2 | $79.93 → $87.9 |
| pine wine rack for 20 bottles 30 inches tall from pvc | 1/2" Plywood 4×8 1→2; #8 x 1" wood screws 4→3 | $101.11 → $135.14 |
| pine wine rack for 20 bottles 30 inches tall | 1/2" Plywood 4×8 1→2; #8 x 1" wood screws 4→3 | $101.11 → $135.14 |
| pvc pine wine rack for 20 bottles 30 inches tall | 1/2" Plywood 4×8 1→2; #8 x 1" wood screws 4→3 | $101.11 → $135.14 |
| pvc pipe pine wine rack for 20 bottles 30 inches tall | 1/2" Plywood 4×8 1→2; #8 x 1" wood screws 4→3 | $101.11 → $135.14 |

Each sheet increase is the extra 1/4" of width that no longer nests on the sheets the narrower build used.

### Every mover

| prompt | header W | drawn W | parts | Buy change | price |
|---|---|---|---|---|---|
| 10 drawer dresser 72 wide 15 deep 30 tall | 72 | 71.75 → 72 | 56 | — | $369.73 → $369.73 |
| 12 bottle wine rack from pvc | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| 12 bottle wine rack | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| 2 tier shoe rack 32 wide from pvc | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| 2 tier shoe rack 32 wide | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| 28 inch wide shoe rack to fit a 32 inch gap from pvc | 28 | 27.75 → 28 | 7 | — | $88.4 → $88.4 |
| 28 inch wide shoe rack to fit a 32 inch gap | 28 | 27.75 → 28 | 7 | — | $88.4 → $88.4 |
| 2x2 shoe rack from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| 2x2 shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| 3 drawer dresser | 36 | 35.75 → 36 | 20 | — | $198.84 → $198.84 |
| 3 drawer nightstand 28 wide 16 1/2 deep 28 tall | 28 | 27.75 → 28 | 20 | — | $198.84 → $198.84 |
| 3 shelf bookshelf 42 wide 14 deep 42 tall | 42 | 41.75 → 42 | 16 | — | $138.4 → $138.4 |
| 3 tier pvc bike rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| 3 tier pvc dish rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| 3 tier pvc drying rack | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| 3 tier pvc kayak rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| 3 tier pvc magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| 3 tier pvc plate rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| 3 tier pvc shoe rack | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| 3 tier pvc spice rack | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| 3 tier pvc spool rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| 3 tier pvc towel rack | 36 | 35.75 → 36 | 8 | — | $86.42 → $86.42 |
| 3 tier pvc wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| 3-bin laundry sorter | 36 | 35.75 → 36 | 34 | — | $188.92 → $188.92 |
| 3-drawer filing cabinet | 36 | 35.75 → 36 | 20 | — | $198.84 → $198.84 |
| 30 inch range hood from 2x2 | 30 | 29.75 → 30 | 10 | — | $73.92 → $73.92 |
| 30 inch range hood from 3/4 inch dowel | 30 | 29.75 → 30 | 10 | — | $73.92 → $73.92 |
| 30 inch range hood from pvc | 30 | 29.75 → 30 | 10 | — | $73.92 → $73.92 |
| 30 inch range hood | 30 | 29.75 → 30 | 10 | — | $73.92 → $73.92 |
| 32 inch tv stand | 34 | 33.75 → 34 | 14 | — | $91.18 → $91.18 |
| 4 foot bookshelf | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| 5 foot cabinet | 36 | 35.938 → 36 | 12 | — | $178.35 → $178.35 |
| 5 shelf bookshelf 42 wide 14 1/4 deep 75 1/2 tall | 42 | 41.75 → 42 | 22 | — | $186.89 → $186.89 |
| 6 drawer cubby dresser no drawer slides 50 wide 21 deep 32 tall | 50 | 49.75 → 50 | 7 | — | $139.88 → $139.88 |
| 60" desk | 60 | 60 (same; inside parts meet the side) | 42 | — | $314.78 → $314.78 |
| 7 drawer dresser 48 wide 20 deep 37 tall | 48 | 47.75 → 48 | 41 | — | $344.76 → $344.76 |
| 8 drawer dresser on tapered legs 48 wide 20 deep 44 tall | 48 | 47.75 → 48 | 46 | — | $359.75 → $359.75 |
| Bike rack from pvc | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| Bike rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| Dish rack from pvc | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| Dish rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| Drying rack 36" × 30" × 12" from pvc | 36 | 35.75 → 36 | 6 | — | $91.97 → $91.97 |
| Drying rack 36" × 30" × 12" | 36 | 35.75 → 36 | 6 | — | $91.97 → $91.97 |
| Drying rack 6" × 30" × 12" from pvc | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| Drying rack 6" × 30" × 12" | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| Drying rack from pvc | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| Drying rack | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| Drying rack · 36" W × 12" D × 30" H (size assumed) from pvc | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| Drying rack · 36" W × 12" D × 30" H (size assumed) | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| Drying rack · 6" W × 12" D × 30" H (D, H assumed) from pvc | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| Drying rack · 6" W × 12" D × 30" H (D, H assumed) | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| EMT shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| EMT shoe racks | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Firewood rack · 96" W × 24" D × 48" H (size assumed) from pvc | 96 | 95.75 → 96 | 46 | — | $285.35 → $285.35 |
| Firewood rack · 96" W × 24" D × 48" H (size assumed) | 96 | 95.75 → 96 | 46 | — | $285.35 → $285.35 |
| L-shaped corner desk 60 by 48 30 tall from 2x2 | 60 | 60 (same; inside parts meet the side) | 8 | — | $115.44 → $115.44 |
| L-shaped corner desk 60 by 48 30 tall from 3/4 inch dowel | 60 | 60 (same; inside parts meet the side) | 8 | — | $115.44 → $115.44 |
| L-shaped corner desk 60 by 48 30 tall from pvc | 60 | 60 (same; inside parts meet the side) | 8 | — | $115.44 → $115.44 |
| L-shaped corner desk 60 by 48 30 tall | 60 | 60 (same; inside parts meet the side) | 8 | — | $115.44 → $115.44 |
| Magazine rack from pvc | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| Magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| PVC shoe rack 36 wide 12 deep 30 tall | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| Plate rack 36" × 30" × 12" from pvc | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| Plate rack 36" × 30" × 12" | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| Plate rack from pvc | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| Plate rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| Plate rack · 36" W × 12" D × 30" H (size assumed) from pvc | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| Plate rack · 36" W × 12" D × 30" H (size assumed) | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| Quick & Easy 2-Tier Shoe Rack from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Quick & Easy 2-Tier Shoe Rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Shoe rack 24" wide from pvc | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| Shoe rack 24" wide | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| Shoe rack 24" wide · 24" W × 12" D × 18" H (D, H assumed) from pvc | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| Shoe rack 24" wide · 24" W × 12" D × 18" H (D, H assumed) | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| Shoe rack 30" wide from pvc | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| Shoe rack 30" wide | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| Shoe rack 30" wide · 30" W × 12" D × 24" H (D, H assumed) from pvc | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| Shoe rack 30" wide · 30" W × 12" D × 24" H (D, H assumed) | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| Shoe rack 32" wide 32×12×16.25 from pvc | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| Shoe rack 32" wide 32×12×16.25 | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| Shoe rack 32" wide 32×12×18 from pvc | 32 | 31.75 → 32 | 8 | — | $96.37 → $96.37 |
| Shoe rack 32" wide 32×12×18 | 32 | 31.75 → 32 | 8 | — | $96.37 → $96.37 |
| Shoe rack from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Shoe rack with cubbies from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Shoe rack with cubbies | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Shoe rack · 36" W × 12" D × 18" H (size assumed) from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Shoe rack · 36" W × 12" D × 18" H (size assumed) | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Shoe rack · 36" W × 12" D × 18" H (size assumed) · 3 cubbies from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Shoe rack · 36" W × 12" D × 18" H (size assumed) · 3 cubbies | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Shoe rack · 36" W × 12" D × 21" H (size assumed) from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Shoe rack · 36" W × 12" D × 21" H (size assumed) | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Spice rack 18" × 24" × 4" from pvc | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| Spice rack 18" × 24" × 4" | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| Spice rack 30" × 24" × 4" from pvc | 30 | 29.75 → 30 | 10 | #8 x 1" wood screws 2→1 | $85.17 → $77.2 |
| Spice rack 30" × 24" × 4" | 30 | 29.75 → 30 | 10 | #8 x 1" wood screws 2→1 | $85.17 → $77.2 |
| Spice rack 36" × 24" × 4" from pvc | 36 | 35.75 → 36 | 10 | — | $85.17 → $85.17 |
| Spice rack 36" × 24" × 4" | 36 | 35.75 → 36 | 10 | — | $85.17 → $85.17 |
| Spice rack from pvc | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| Spice rack | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| Spice rack · 18" W × 4" D × 24" H (D, H assumed) from pvc | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| Spice rack · 18" W × 4" D × 24" H (D, H assumed) | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| Spice rack · 30" W × 4" D × 24" H (D, H assumed) from pvc | 30 | 29.75 → 30 | 9 | — | $81.89 → $81.89 |
| Spice rack · 30" W × 4" D × 24" H (D, H assumed) | 30 | 29.75 → 30 | 9 | — | $81.89 → $81.89 |
| Spice rack · 36" W × 4" D × 24" H (W, D assumed) from pvc | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| Spice rack · 36" W × 4" D × 24" H (W, D assumed) | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| Spice rack · 36" W × 4" D × 24" H (size assumed) from pvc | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| Spice rack · 36" W × 4" D × 24" H (size assumed) | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| Stackable 1x Board Shoe Rack from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Stackable 1x Board Shoe Rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| Stanley Quencher 40 oz shelf | 36 | 35.75 → 36 | 8 | — | $86.42 → $86.42 |
| TV console 55 inch walnut | 55 | 54.75 → 55 | 24 | — | $152.4 → $152.4 |
| TV console 70 wide 30 tall 16 deep from 2x2 | 70 | 69.75 → 70 | 22 | — | $144.43 → $144.43 |
| TV console 70 wide 30 tall 16 deep from 3/4 inch dowel | 70 | 69.75 → 70 | 22 | — | $144.43 → $144.43 |
| TV console 70 wide 30 tall 16 deep from pvc | 70 | 69.75 → 70 | 22 | — | $144.43 → $144.43 |
| TV console 70 wide 30 tall 16 deep | 70 | 69.75 → 70 | 22 | — | $144.43 → $144.43 |
| TV stand 55 inch | 55 | 54.75 → 55 | 24 | — | $152.4 → $152.4 |
| TV stand for 65 inch screen | 65 | 64.75 → 65 | 24 | — | $152.4 → $152.4 |
| This is a wall spice rack, not a floor box. If a number disagrees with the cut list, trust the cut list. from pvc | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| This is a wall spice rack, not a floor box. If a number disagrees with the cut list, trust the cut list. | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| This is a wine rack, not a bookcase. Bottles lie on their sides. If a number disagrees with the cut list, trust the cut list. from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| This is a wine rack, not a bookcase. Bottles lie on their sides. If a number disagrees with the cut list, trust the cut list. | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| Wine rack 24" × 14 1/4" × 12" from pvc | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| Wine rack 24" × 14 1/4" × 12" | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| Wine rack 24" × 36" × 12" from pvc | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| Wine rack 24" × 36" × 12" | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| Wine rack from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| Wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| Wine rack · 24" W × 12" D × 14 1/4" H (size assumed) · 12 bottles from pvc | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| Wine rack · 24" W × 12" D × 14 1/4" H (size assumed) · 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| Wine rack · 24" W × 12" D × 36" H from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| Wine rack · 24" W × 12" D × 36" H | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| a holder for 6 fishing rods | 36 | 36 (same; inside parts meet the side) | 13 | — | $73.92 → $73.92 |
| about waist high console | 60 | 59.75 → 60 | 24 | — | $162.38 → $162.38 |
| armoire with doors 36 wide 24 deep 72 tall | 36 | 35.938 → 36 | 8 | — | $230.82 → $230.82 |
| b35 protect magazine rack from pvc | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| b35 protect magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| ball rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| banquette for dining nook 60 inches | 60 | 59.75 → 60 | 9 | — | $87.9 → $87.9 |
| bar height stool | 18 | 18 (same; inside parts meet the side) | 14 | — | $71.92 → $71.92 |
| bar stool 30 tall | 18 | 18 (same; inside parts meet the side) | 14 | — | $71.92 → $71.92 |
| bar stool from plywood | 18 | 18 (same; inside parts meet the side) | 14 | — | $71.92 → $71.92 |
| bar stool | 18 | 18 (same; inside parts meet the side) | 14 | — | $71.92 → $71.92 |
| bar stools 30 inch seat height pair | 24 | 23.75 → 24 | 5 | — | $80.41 → $80.41 |
| bathroom cabinet 24 wide 32 tall 18 deep with 1 drawer and 2 doors | 24 | 23.938 → 24 | 18 | — | $200.33 → $200.33 |
| bathroom medicine cabinet 16 wide 24 high 4 deep from 2x2 | 16 | 15.938 → 16 | 8 | — | $144.86 → $144.86 |
| bathroom medicine cabinet 16 wide 24 high 4 deep from 3/4 inch dowel | 16 | 15.938 → 16 | 8 | — | $144.86 → $144.86 |
| bathroom medicine cabinet 16 wide 24 high 4 deep from pvc | 16 | 15.938 → 16 | 8 | — | $144.86 → $144.86 |
| bathroom medicine cabinet 16 wide 24 high 4 deep | 16 | 15.938 → 16 | 8 | — | $144.86 → $144.86 |
| bathroom shelf | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| bathroom vanity 30 inch | 30 | 29.75 → 30 | 11 | — | $152.89 → $152.89 |
| bathroom vanity with a pocket for the trash can | 36 | 35.75 → 36 | 13 | 1/2" Plywood 4×8 1→2 | $110.89 → $152.89 |
| bathroom vanity with no doors 30 wide | 30 | 29.75 → 30 | 8 | — | $79.93 → $79.93 |
| bench with 3 drawers | 48 | 47.75 → 48 | 23 | — | $196.83 → $196.83 |
| bench with drawers | 48 | 47.75 → 48 | 18 | — | $183.84 → $183.84 |
| bike rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| black bookcase | 36 | 35.75 → 36 | 16 | — | $189.34 → $189.34 |
| black bookshelf 36x12x72 | 36 | 35.75 → 36 | 16 | — | $172.36 → $172.36 |
| black nightstand | 20 | 19.75 → 20 | 11 | — | $137.86 → $137.86 |
| black rolling bar cart | 36 | 35.75 → 36 | 6 | — | $137.92 → $137.92 |
| black walnut bookshelf | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| blanket chest with a lift-off lid, no lid actually, 36 wide | 36 | 35.75 → 36 | 5 | — | $54.95 → $54.95 |
| blanket chest with dovetails 40 wide | 40 | 40 (same; inside parts meet the side) | 7 | — | $129.88 → $129.88 |
| bookcase 1 ft 2 in deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 1' 1/2" deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 1' 6 1/2" wide 30 tall 8 deep | 18.5 | 18.25 → 18.5 | 10 | — | $86.42 → $86.42 |
| bookcase 1'2" deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 11.5 deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 12 1/2 deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 12-1/2 deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 12.5 deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 12½ deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 14in deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 18 1/2 wide 30 tall 8 deep | 18.5 | 18.25 → 18.5 | 10 | — | $86.42 → $86.42 |
| bookcase 18 1/2x8 1/2x30 1/2 | 18.5 | 18.25 → 18.5 | 10 | — | $96.4 → $96.4 |
| bookcase 18-1/2 wide 30 tall 8 deep | 18.5 | 18.25 → 18.5 | 10 | — | $86.42 → $86.42 |
| bookcase 18½ wide 30 tall 8 deep | 18.5 | 18.25 → 18.5 | 10 | — | $86.42 → $86.42 |
| bookcase 1ft2 deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 1ft2in deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 2 ft 6 in tall | 36 | 35.75 → 36 | 16 | — | $86.42 → $86.42 |
| bookcase 2 ft 6 in wide | 30 | 29.75 → 30 | 16 | — | $138.4 → $138.4 |
| bookcase 2 ft 6 in x 12 x 30 | 30 | 29.75 → 30 | 16 | — | $86.42 → $86.42 |
| bookcase 2 tall | 36 | 35.75 → 36 | 5 | — | $79.93 → $79.93 |
| bookcase 2' 1/2" wide | 24.5 | 24.25 → 24.5 | 16 | — | $138.4 → $138.4 |
| bookcase 2' 1/2" x 12 x 30 | 24.5 | 24.25 → 24.5 | 16 | — | $86.42 → $86.42 |
| bookcase 2' 6 1/2" tall | 36 | 35.75 → 36 | 16 | — | $96.4 → $96.4 |
| bookcase 2'6" tall | 36 | 35.75 → 36 | 16 | — | $86.42 → $86.42 |
| bookcase 2'6" wide | 30 | 29.75 → 30 | 16 | — | $138.4 → $138.4 |
| bookcase 2'6" x 12 x 30 | 30 | 29.75 → 30 | 16 | — | $86.42 → $86.42 |
| bookcase 2'6" x 12 x 60 | 30 | 29.75 → 30 | 16 | — | $138.4 → $138.4 |
| bookcase 24 1/2 wide | 24.5 | 24.25 → 24.5 | 16 | — | $138.4 → $138.4 |
| bookcase 24 1/2 x 12 x 30 | 24.5 | 24.25 → 24.5 | 16 | — | $86.42 → $86.42 |
| bookcase 24 1/2 x 12 x 60 | 24.5 | 24.25 → 24.5 | 16 | — | $96.4 → $96.4 |
| bookcase 24 x 1 ft 2 in x 30 | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 1' 1/2" x 30 | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 1'2" x 30 | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 12 1/2 x 30 | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 12 x 2 ft 6 in | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 12 x 2' 6 1/2" | 24 | 23.75 → 24 | 16 | — | $96.4 → $96.4 |
| bookcase 24 x 12 x 2'6" | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 12 x 2ft6 | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 12 x 2ft6in | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 12 x 30 1/2 | 24 | 23.75 → 24 | 16 | — | $96.4 → $96.4 |
| bookcase 24 x 12 x 30-1/2 | 24 | 23.75 → 24 | 16 | — | $96.4 → $96.4 |
| bookcase 24 x 12 x 30.5 | 24 | 23.75 → 24 | 16 | — | $96.4 → $96.4 |
| bookcase 24 x 12 x 30in | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 12 x 30½ | 24 | 23.75 → 24 | 16 | — | $96.4 → $96.4 |
| bookcase 24 x 12-1/2 x 30 | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 12.5 x 30 | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 12½ x 30 | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 14in x 30 | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 1ft2 x 30 | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24 x 1ft2in x 30 | 24 | 23.75 → 24 | 16 | — | $86.42 → $86.42 |
| bookcase 24-1/2 wide | 24.5 | 24.25 → 24.5 | 16 | — | $138.4 → $138.4 |
| bookcase 24-1/2 x 12 x 30 | 24.5 | 24.25 → 24.5 | 16 | — | $86.42 → $86.42 |
| bookcase 24.5 wide | 24.5 | 24.25 → 24.5 | 16 | — | $138.4 → $138.4 |
| bookcase 24.5 x 12 x 30 | 24.5 | 24.25 → 24.5 | 16 | — | $86.42 → $86.42 |
| bookcase 24½ wide | 24.5 | 24.25 → 24.5 | 16 | — | $138.4 → $138.4 |
| bookcase 24½ x 12 x 30 | 24.5 | 24.25 → 24.5 | 16 | — | $86.42 → $86.42 |
| bookcase 2ft6 tall | 36 | 35.75 → 36 | 16 | — | $86.42 → $86.42 |
| bookcase 2ft6 wide | 30 | 29.75 → 30 | 16 | — | $138.4 → $138.4 |
| bookcase 2ft6 x 12 x 30 | 30 | 29.75 → 30 | 16 | — | $86.42 → $86.42 |
| bookcase 2ft6in tall | 36 | 35.75 → 36 | 16 | — | $86.42 → $86.42 |
| bookcase 2ft6in wide | 30 | 29.75 → 30 | 16 | — | $138.4 → $138.4 |
| bookcase 2ft6in x 12 x 30 | 30 | 29.75 → 30 | 16 | — | $86.42 → $86.42 |
| bookcase 30 1/2 tall | 36 | 35.75 → 36 | 16 | — | $96.4 → $96.4 |
| bookcase 30 wide 12 1/2 deep 72 tall | 30 | 29.75 → 30 | 16 | — | $138.4 → $138.4 |
| bookcase 30 wide 12 deep 75 1/2 tall | 30 | 29.75 → 30 | 16 | — | $138.4 → $138.4 |
| bookcase 30 wide | 30 | 29.75 → 30 | 16 | — | $138.4 → $138.4 |
| bookcase 30-1/2 tall | 36 | 35.75 → 36 | 16 | — | $96.4 → $96.4 |
| bookcase 30.5 tall | 36 | 35.75 → 36 | 16 | — | $96.4 → $96.4 |
| bookcase 30in tall | 36 | 35.75 → 36 | 16 | — | $86.42 → $86.42 |
| bookcase 30in wide | 30 | 29.75 → 30 | 16 | — | $138.4 → $138.4 |
| bookcase 30in x 12 x 30 | 30 | 29.75 → 30 | 16 | — | $86.42 → $86.42 |
| bookcase 30x12x72 | 30 | 29.75 → 30 | 16 | — | $138.4 → $138.4 |
| bookcase 30½ tall | 36 | 35.75 → 36 | 16 | — | $96.4 → $96.4 |
| bookcase 36 wide 72 tall 12 deep from 2x2 | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 36 wide 72 tall 12 deep from 3/4 inch dowel | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 36 wide 72 tall 12 deep from pvc | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 36 wide 72 tall 12 deep | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 36 x 12½ x 60 | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 36 x 14 x 30 1/2 | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 39.5 wide 63.5 tall 12.5 deep | 39.5 | 39.25 → 39.5 | 16 | — | $138.4 → $138.4 |
| bookcase 45.5 wide 88 tall 10.5 deep | 45.5 | 45.25 → 45.5 | 22 | — | $144.89 → $144.89 |
| bookcase 48 wide with 3 shelves | 48 | 47.75 → 48 | 16 | — | $138.4 → $138.4 |
| bookcase 5ft6 tall | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 5ft6in tall | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookcase 60 wide with 4 shelves | 60 | 59.75 → 60 | 20 | — | $171.35 → $171.35 |
| bookcase with doors 36 wide 72 tall | 36 | 35.938 → 36 | 18 | — | $187.34 → $187.34 |
| bookcase with doors | 36 | 35.938 → 36 | 18 | — | $238.33 → $238.33 |
| bookcase with drawers | 36 | 35.75 → 36 | 32 | — | $255.3 → $255.3 |
| bookcase with no doors 30 wide | 30 | 29.75 → 30 | 16 | — | $138.4 → $138.4 |
| bookcase | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookshelf 30x10x60 | 30 | 29.75 → 30 | 16 | — | $96.4 → $96.4 |
| bookshelf 36 wide 72 tall from 2x4 | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookshelf 36 wide 72 tall out of 1x10 pine | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookshelf 36x12x72 | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookshelf 38x12x72 | 38 | 37.75 → 38 | 16 | — | $138.4 → $138.4 |
| bookshelf 42 wide with 5 shelves | 42 | 41.75 → 42 | 22 | — | $144.89 → $144.89 |
| bookshelf 48x12x60 | 48 | 47.75 → 48 | 22 | — | $144.89 → $144.89 |
| bookshelf 75 1/2 tall | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookshelf from 1x10 | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| bookshelf to fit a 30 inch nook | 30 | 29.75 → 30 | 16 | — | $147.39 → $147.39 |
| bookshelf with 2 shelves on short legs 37 1/2 wide 12 deep 40 tall | 37.5 | 37.25 → 37.5 | 10 | — | $96.4 → $96.4 |
| bookshelf with doors painted white 30 wide | 30 | 29.938 → 30 | 18 | — | $247.27 → $247.27 |
| bookshelf | 36 | 35.75 → 36 | 16 | — | $138.4 → $138.4 |
| boot tray | 36 | 35.75 → 36 | 6 | — | $79.93 → $79.93 |
| bottles lie in a wine rack from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| bottles lie in a wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| broom cabinet | 24 | 23.938 → 24 | 11 | — | $188.35 → $188.35 |
| broom closet 20 wide 80 tall 14 deep | 20 | 19.938 → 20 | 7 | — | $176.86 → $176.86 |
| broom closet cabinet to fit a 22 inch gap 80 tall 14 deep | 22 | 21.938 → 22 | 9 | — | $179.36 → $179.36 |
| built in dresser with 10 drawers and cubbies above 62 wide 16 deep | 62 | 61.75 → 62 | 56 | — | $369.73 → $369.73 |
| butcher block countertop 6 foot | 72 | 71.75 → 72 | 16 | — | $129.43 → $129.43 |
| butcher block island 48 by 24 | 48 | 48 (same; inside parts meet the side) | 25 | — | $251.84 → $251.84 |
| butcher block island on wheels 42 by 30 | 42 | 42 (same; inside parts meet the side) | 24 | — | $326.88 → $326.88 |
| cabinet 1 ft 2 in deep | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cabinet 1' 1/2" deep | 36 | 35.938 → 36 | 12 | — | $117.38 → $117.38 |
| cabinet 1'2" deep | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cabinet 12 1/2 deep | 36 | 35.938 → 36 | 12 | — | $117.38 → $117.38 |
| cabinet 12-1/2 deep | 36 | 35.938 → 36 | 12 | — | $117.38 → $117.38 |
| cabinet 12.5 deep | 36 | 35.938 → 36 | 12 | — | $117.38 → $117.38 |
| cabinet 12½ deep | 36 | 35.938 → 36 | 12 | — | $117.38 → $117.38 |
| cabinet 14in deep | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cabinet 1ft2 deep | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cabinet 1ft2in deep | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cabinet 2 ft 6 in deep | 36 | 35.938 → 36 | 16 | — | $159.38 → $159.38 |
| cabinet 2 ft 6 in tall | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cabinet 2 ft 6 in wide | 30 | 29.938 → 30 | 12 | — | $117.38 → $117.38 |
| cabinet 2 ft 6 in x 12 x 30 | 30 | 29.938 → 30 | 12 | — | $117.38 → $117.38 |
| cabinet 2' 1/2" wide | 24.5 | 24.438 → 24.5 | 11 | — | $108.39 → $108.39 |
| cabinet 2' 1/2" x 12 x 30 | 24.5 | 24.438 → 24.5 | 11 | — | $108.39 → $108.39 |
| cabinet 2' 6 1/2" tall | 36 | 35.938 → 36 | 12 | — | $169.36 → $169.36 |
| cabinet 2'6" tall | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cabinet 2'6" wide | 30 | 29.938 → 30 | 12 | — | $117.38 → $117.38 |
| cabinet 2'6" x 12 x 30 | 30 | 29.938 → 30 | 12 | — | $117.38 → $117.38 |
| cabinet 22 1/2 tall | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cabinet 24 1/2 wide | 24.5 | 24.438 → 24.5 | 11 | — | $108.39 → $108.39 |
| cabinet 24 1/2 x 12 x 30 | 24.5 | 24.438 → 24.5 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 1 ft 2 in x 30 | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 1' 1/2" x 30 | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 1'2" x 30 | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 12 1/2 x 30 | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 12 x 2 ft 6 in | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 12 x 2' 6 1/2" | 24 | 23.938 → 24 | 11 | — | $118.37 → $118.37 |
| cabinet 24 x 12 x 2'6" | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 12 x 2ft6 | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 12 x 2ft6in | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 12 x 30 1/2 | 24 | 23.938 → 24 | 11 | — | $118.37 → $118.37 |
| cabinet 24 x 12 x 30-1/2 | 24 | 23.938 → 24 | 11 | — | $118.37 → $118.37 |
| cabinet 24 x 12 x 30.5 | 24 | 23.938 → 24 | 11 | — | $118.37 → $118.37 |
| cabinet 24 x 12 x 30in | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 12 x 30½ | 24 | 23.938 → 24 | 11 | — | $118.37 → $118.37 |
| cabinet 24 x 12-1/2 x 30 | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 12.5 x 30 | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 12½ x 30 | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 14in x 30 | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 1ft2 x 30 | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24 x 1ft2in x 30 | 24 | 23.938 → 24 | 11 | — | $108.39 → $108.39 |
| cabinet 24-1/2 wide | 24.5 | 24.438 → 24.5 | 11 | — | $108.39 → $108.39 |
| cabinet 24-1/2 x 12 x 30 | 24.5 | 24.438 → 24.5 | 11 | — | $108.39 → $108.39 |
| cabinet 24.5 wide | 24.5 | 24.438 → 24.5 | 11 | — | $108.39 → $108.39 |
| cabinet 24.5 x 12 x 30 | 24.5 | 24.438 → 24.5 | 11 | — | $108.39 → $108.39 |
| cabinet 24½ wide | 24.5 | 24.438 → 24.5 | 11 | — | $108.39 → $108.39 |
| cabinet 24½ x 12 x 30 | 24.5 | 24.438 → 24.5 | 11 | — | $108.39 → $108.39 |
| cabinet 2ft3in wide | 27 | 26.938 → 27 | 11 | — | $108.39 → $108.39 |
| cabinet 2ft6 tall | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cabinet 2ft6 wide | 30 | 29.938 → 30 | 12 | — | $117.38 → $117.38 |
| cabinet 2ft6 x 12 x 30 | 30 | 29.938 → 30 | 12 | — | $117.38 → $117.38 |
| cabinet 2ft6in tall | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cabinet 2ft6in wide | 30 | 29.938 → 30 | 12 | — | $117.38 → $117.38 |
| cabinet 2ft6in x 12 x 30 | 30 | 29.938 → 30 | 12 | — | $117.38 → $117.38 |
| cabinet 30 1/2 tall | 36 | 35.938 → 36 | 12 | — | $169.36 → $169.36 |
| cabinet 30-1/2 tall | 36 | 35.938 → 36 | 12 | — | $169.36 → $169.36 |
| cabinet 30.5 tall | 36 | 35.938 → 36 | 12 | — | $169.36 → $169.36 |
| cabinet 30in tall | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cabinet 30in wide | 30 | 29.938 → 30 | 12 | — | $117.38 → $117.38 |
| cabinet 30in x 12 x 30 | 30 | 29.938 → 30 | 12 | — | $117.38 → $117.38 |
| cabinet 30½ tall | 36 | 35.938 → 36 | 12 | — | $169.36 → $169.36 |
| cabinet with a lid | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| cedar planter 30 long 14 wide 12 tall | 30 | 29.75 → 30 | 5 | — | $67.93 → $67.93 |
| cedar planter box 36 long 12 wide 12 tall | 36 | 35.75 → 36 | 5 | — | $67.93 → $67.93 |
| chest high cabinet | 36 | 35.938 → 36 | 12 | — | $178.35 → $178.35 |
| chest of drawers 30 wide 44 tall 18 deep with 5 drawers | 30 | 29.75 → 30 | 30 | — | $224.82 → $224.82 |
| chest with a lid | 36 | 36 (same; inside parts meet the side) | 7 | — | $129.88 → $129.88 |
| chest with doors | 36 | 36 (same; inside parts meet the side) | 7 | — | $129.88 → $129.88 |
| closet 72 wide 96 tall 24 deep | 72 | 71.938 → 72 | 43 | — | $452.26 → $452.26 |
| closet with drawers | 36 | 35.75 → 36 | 30 | — | $280.28 → $280.28 |
| coat closet 36 wide 80 tall 24 deep with a rod | 36 | 35.75 → 36 | 8 | — | $161.86 → $161.86 |
| coat closet | 36 | 35.75 → 36 | 14 | — | $139.88 → $139.88 |
| conduit shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| conduit shoe racks | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| counter height stool | 18 | 18 (same; inside parts meet the side) | 14 | — | $71.92 → $71.92 |
| craft cabinet 30 wide 60 tall 16 deep with 2 doors and 2 drawers | 30 | 29.938 → 30 | 23 | — | $232.29 → $232.29 |
| craft stick bird feeder | 10 | 9.75 → 10 | 5 | — | $54.95 → $54.95 |
| dark stained bookshelf | 36 | 35.75 → 36 | 16 | — | $166.36 → $166.36 |
| deck box outdoor 4 foot | 48 | 48 (same; inside parts meet the side) | 7 | — | $172.44 → $172.44 |
| deck box | 36 | 36 (same; inside parts meet the side) | 7 | — | $172.44 → $172.44 |
| desk 24.5 deep | 48 | 48 (same; inside parts meet the side) | 42 | — | $314.78 → $314.78 |
| desk 30 1/2 tall | 48 | 48 (same; inside parts meet the side) | 42 | — | $314.78 → $314.78 |
| desk 37 wide 29 tall 31.5 deep | 37 | 37 (same; inside parts meet the side) | 42 | — | $314.78 → $314.78 |
| desk 48 wide 30 tall 24 deep | 48 | 48 (same; inside parts meet the side) | 42 | — | $314.78 → $314.78 |
| desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space from 2x2 | 60 | 60 (same; inside parts meet the side) | 42 | — | $381.76 → $381.76 |
| desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space from 3/4 inch dowel | 60 | 60 (same; inside parts meet the side) | 42 | — | $381.76 → $381.76 |
| desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space from pvc | 60 | 60 (same; inside parts meet the side) | 42 | — | $381.76 → $381.76 |
| desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space | 60 | 60 (same; inside parts meet the side) | 42 | — | $381.76 → $381.76 |
| desk 60 x 30 x 29 with 24 inch knee | 60 | 60 (same; inside parts meet the side) | 42 | — | $381.76 → $381.76 |
| desk 68.5 wide 30 tall 23.5 deep | 68.5 | 68.5 (same; inside parts meet the side) | 42 | — | $381.76 → $381.76 |
| desk organizer | 48 | 48 (same; inside parts meet the side) | 42 | — | $314.78 → $314.78 |
| desk with shelves | 48 | 48 (same; inside parts meet the side) | 42 | — | $314.78 → $314.78 |
| dining banquette 72 inches | 72 | 71.75 → 72 | 13 | — | $137.87 → $137.87 |
| dining chair | 18 | 18 (same; inside parts meet the side) | 13 | — | $63.95 → $63.95 |
| dish rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| display cabinet | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| does not divide a shallow spice rack or run a divider through a jar lip from pvc | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| does not divide a shallow spice rack or run a divider through a jar lip | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| dog crate 36 long | 36 | 35.75 → 36 | 20 | — | $73.88 → $73.88 |
| dog crate 36 wide from 2x2 | 36 | 35.75 → 36 | 20 | — | $73.88 → $73.88 |
| dog crate 36 wide from 3/4 inch dowel | 36 | 35.75 → 36 | 20 | — | $73.88 → $73.88 |
| dog crate 36 wide from pvc | 36 | 35.75 → 36 | 20 | — | $73.88 → $73.88 |
| dog crate 36 wide | 36 | 35.75 → 36 | 20 | — | $73.88 → $73.88 |
| dog house for a large dog | 36 | 35.75 → 36 | 20 | — | $126.67 → $126.67 |
| dowel drying rack 12 wide | 12 | 11.75 → 12 | 6 | — | $49.97 → $49.97 |
| dowel drying rack 6 wide | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| dowel drying rack | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| dowel magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| dowel shoe rack 6 wide | 6 | 5.75 → 6 | 6 | — | $88.4 → $88.4 |
| dowel shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| dowel wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| dresser 36 wide 34 tall 18 deep with 4 drawers | 36 | 35.75 → 36 | 25 | — | $211.83 → $211.83 |
| dresser 36 wide 34 tall 18 deep | 36 | 35.75 → 36 | 20 | — | $198.84 → $198.84 |
| dresser 48 wide 40 tall 20 deep with 3 drawers and 2 doors | 48 | 47.938 → 48 | 24 | — | $243.77 → $243.77 |
| dresser 60 wide from 2x2 | 60 | 59.75 → 60 | 24 | — | $248.81 → $248.81 |
| dresser 60 wide from 3/4 inch dowel | 60 | 59.75 → 60 | 24 | — | $248.81 → $248.81 |
| dresser 60 wide from pvc | 60 | 59.75 → 60 | 24 | — | $248.81 → $248.81 |
| dresser 60 wide | 60 | 59.75 → 60 | 24 | — | $248.81 → $248.81 |
| dresser on casters | 36 | 35.75 → 36 | 20 | — | $229.87 → $229.87 |
| dresser with no drawers 36 wide | 36 | 35.75 → 36 | 6 | — | $89.91 → $89.91 |
| dresser | 36 | 35.75 → 36 | 20 | — | $198.84 → $198.84 |
| drinking straw spice rack | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| drying rack 36x18x60 with four rungs from pvc | 36 | 35.75 → 36 | 6 | — | $59.95 → $59.95 |
| drying rack 36x18x60 with four rungs | 36 | 35.75 → 36 | 6 | — | $59.95 → $59.95 |
| drying rack 6 wide from pvc | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| drying rack 6 wide | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| drying rack from pvc | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| drying rack title from pvc | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| drying rack title | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| drying rack | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| drying racks | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| entry bench with shoe storage | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| entry shoe rack 24 wide from pvc | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| entry shoe rack 24 wide | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| entryway bench with doors | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| file cabinet 20 wide 30 tall 24 deep with 1 door and 1 drawer | 20 | 19.938 → 20 | 14 | — | $205.32 → $205.32 |
| file cabinet | 36 | 35.938 → 36 | 28 | — | $236.29 → $236.29 |
| filing cabinet 2 drawers | 36 | 35.75 → 36 | 15 | — | $185.85 → $185.85 |
| filing cabinet 30x30x24 2 doors 2 drawers | 30 | 29.938 → 30 | 27 | — | $221.32 → $221.32 |
| filing cabinet 4 drawers 18 wide 52 tall 24 deep | 18 | 17.75 → 18 | 25 | — | $227.83 → $227.83 |
| filing cabinet | 36 | 35.938 → 36 | 28 | — | $236.29 → $236.29 |
| firewood rack outdoor from pvc | 36 | 35.938 → 36 | 14 | — | $160.98 → $160.98 |
| firewood rack outdoor | 36 | 35.938 → 36 | 14 | — | $160.98 → $160.98 |
| firewood rack: base rails before the uprights screwed to them from pvc | 36 | 35.75 → 36 | 6 | — | $79.93 → $79.93 |
| firewood rack: base rails before the uprights screwed to them | 36 | 35.75 → 36 | 6 | — | $79.93 → $79.93 |
| floating shelf for vinyl records | 36 | 35.75 → 36 | 6 | — | $98.9 → $98.9 |
| freestanding 2x4 garage shelves 72 tall | 36 | 35.75 → 36 | 12 | — | $138.4 → $138.4 |
| garage shelving 48 wide 72 tall 18 deep | 48 | 47.75 → 48 | 16 | — | $188.37 → $188.37 |
| garage storage shelves | 36 | 35.75 → 36 | 12 | — | $128.42 → $128.42 |
| garage wall cabinet no doors 48 wide 30 tall 12 deep | 48 | 47.75 → 48 | 12 | — | $127.17 → $127.17 |
| garden planter box | 36 | 35.75 → 36 | 5 | — | $96.7 → $96.7 |
| garment rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| gray bookshelf | 36 | 35.75 → 36 | 16 | — | $189.34 → $189.34 |
| half a sheet of plywood shelf | 48 | 47.75 → 48 | 16 | — | $86.42 → $86.42 |
| half sheet of plywood desk | 48 | 48 (same; inside parts meet the side) | 42 | — | $314.78 → $314.78 |
| hall cabinet 30x36x12 | 30 | 29.938 → 30 | 20 | — | $167.35 → $167.35 |
| hall cabinet 36 wide 34 tall 14 deep with 2 doors and 2 drawers | 36 | 35.938 → 36 | 23 | — | $223.3 → $223.3 |
| hall closet 36 wide 84 tall 24 deep | 36 | 35.938 → 36 | 24 | — | $286.82 → $286.82 |
| hall pantry 24 wide 84 tall 14 deep 5 shelves | 24 | 23.938 → 24 | 17 | — | $178.35 → $178.35 |
| hall tree | 36 | 36 (same; inside parts meet the side) | 15 | #8 x 1" wood screws 1→2 | $82.92 → $90.89 |
| hanging planter | 36 | 35.75 → 36 | 5 | — | $67.93 → $67.93 |
| hat rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| house: drying rack 36″ wide × 18″ deep × 60″ tall with four rungs from pvc | 36 | 35.75 → 36 | 6 | — | $59.95 → $59.95 |
| house: drying rack 36″ wide × 18″ deep × 60″ tall with four rungs | 36 | 35.75 → 36 | 6 | — | $59.95 → $59.95 |
| house: magazine rack 18″ wide × 12″ deep × 24″ tall with four slots from pvc | 18 | 17.75 → 18 | 8 | — | $54.95 → $54.95 |
| house: magazine rack 18″ wide × 12″ deep × 24″ tall with four slots | 18 | 17.75 → 18 | 8 | — | $54.95 → $54.95 |
| house: plate rack 36″ wide × 12″ deep × 24″ tall with three slots from pvc | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| house: plate rack 36″ wide × 12″ deep × 24″ tall with three slots | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| house: wine rack 24″ wide × 12″ deep × 36″ tall with twelve slots from pvc | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| house: wine rack 24″ wide × 12″ deep × 36″ tall with twelve slots | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| house: wine rack 30″ wide × 12″ deep × 42″ tall with sixteen slots from pvc | 30 | 29.75 → 30 | 20 | — | $143.11 → $143.11 |
| house: wine rack 30″ wide × 12″ deep × 42″ tall with sixteen slots | 30 | 29.75 → 30 | 20 | — | $143.11 → $143.11 |
| island with doors on casters | 36 | 36 (same; inside parts meet the side) | 20 | — | $234.85 → $234.85 |
| jar rack and spice rack: the top lip is flush with the uprights, shelves evenly spaced, one size on every label from pvc | 72 | 71.75 → 72 | 18 | — | $84.88 → $84.88 |
| jar rack and spice rack: the top lip is flush with the uprights, shelves evenly spaced, one size on every label | 72 | 71.75 → 72 | 18 | — | $84.88 → $84.88 |
| k-shoe rack from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| k-shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| kayak rack from pvc | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| kayak rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| kayak racks | 48 | 47.75 → 48 | 6 | — | $89.91 → $89.91 |
| keepsake box | 36 | 36 (same; inside parts meet the side) | 7 | — | $129.88 → $129.88 |
| key holder wall mounted | 36 | 36 (same; inside parts meet the side) | 7 | — | $73.92 → $73.92 |
| kids bookcase 30 wide 11 deep 48 high 4 shelves | 30 | 29.75 → 30 | 14 | — | $96.4 → $96.4 |
| kids oak stool | 18 | 18 (same; inside parts meet the side) | 10 | — | $59.45 → $59.45 |
| kids pine stool 12x12x12 | 18 | 18 (same; inside parts meet the side) | 10 | — | $59.45 → $59.45 |
| kids toy chest with lid | 36 | 36 (same; inside parts meet the side) | 7 | — | $129.88 → $129.88 |
| kitchen base cabinet 24 wide from 2x2 | 24 | 23.938 → 24 | 9 | — | $105.18 → $105.18 |
| kitchen base cabinet 24 wide from 3/4 inch dowel | 24 | 23.938 → 24 | 9 | — | $105.18 → $105.18 |
| kitchen base cabinet 24 wide from pvc | 24 | 23.938 → 24 | 9 | — | $105.18 → $105.18 |
| kitchen base cabinet 24 wide | 24 | 23.938 → 24 | 9 | — | $105.18 → $105.18 |
| kitchen cart with 2 doors on casters | 36 | 35.938 → 36 | 12 | — | $192.42 → $192.42 |
| kitchen cart with doors and wheels | 36 | 35.938 → 36 | 12 | — | $192.42 → $192.42 |
| kitchen cart with doors on casters | 36 | 35.938 → 36 | 12 | — | $192.42 → $192.42 |
| kitchen chair from 1x4 | 18 | 18 (same; inside parts meet the side) | 18 | — | $62.92 → $62.92 |
| kitchen island 48 long 22 deep 36 tall with slat shelf | 48 | 48 (same; inside parts meet the side) | 32 | — | $268.77 → $268.77 |
| kitchen island 48 wide 36 tall 24 deep with 2 drawers and 2 doors | 48 | 48 (same; inside parts meet the side) | 32 | — | $272.77 → $272.77 |
| kitchen island 60x36x36 from 2x2 | 60 | 60 (same; inside parts meet the side) | 33 | — | $406.74 → $406.74 |
| kitchen island 60x36x36 from 3/4 inch dowel | 60 | 60 (same; inside parts meet the side) | 33 | — | $406.74 → $406.74 |
| kitchen island 60x36x36 from pvc | 60 | 60 (same; inside parts meet the side) | 33 | — | $406.74 → $406.74 |
| kitchen island 60x36x36 | 60 | 60 (same; inside parts meet the side) | 33 | — | $406.74 → $406.74 |
| kitchen island on casters 60 long | 60 | 60 (same; inside parts meet the side) | 28 | — | $297.81 → $297.81 |
| kitchen island on casters | 36 | 36 (same; inside parts meet the side) | 20 | — | $234.85 → $234.85 |
| kitchen island | 36 | 36 (same; inside parts meet the side) | 20 | — | $201.81 → $201.81 |
| kitchen upper cabinet 30 wide from 2x2 | 30 | 29.938 → 30 | 11 | — | $116.13 → $116.13 |
| kitchen upper cabinet 30 wide from 3/4 inch dowel | 30 | 29.938 → 30 | 11 | — | $116.13 → $116.13 |
| kitchen upper cabinet 30 wide from pvc | 30 | 29.938 → 30 | 11 | — | $116.13 → $116.13 |
| kitchen upper cabinet 30 wide | 30 | 29.938 → 30 | 11 | — | $116.13 → $116.13 |
| kitchen wall cabinet 30 wide 30 tall | 30 | 29.938 → 30 | 14 | — | $158.13 → $158.13 |
| laundry fold-down 48 wide 36 high 6 deep from 2x2 | 48 | 47.938 → 48 | 9 | — | $163.83 → $163.83 |
| laundry fold-down 48 wide 36 high 6 deep from 3/4 inch dowel | 48 | 47.938 → 48 | 9 | — | $163.83 → $163.83 |
| laundry fold-down 48 wide 36 high 6 deep from pvc | 48 | 47.938 → 48 | 9 | — | $163.83 → $163.83 |
| laundry fold-down 48 wide 36 high 6 deep | 48 | 47.938 → 48 | 9 | — | $163.83 → $163.83 |
| laundry sorter 3 bins | 36 | 35.75 → 36 | 34 | — | $188.92 → $188.92 |
| linen closet 31 1/2 wide 78 tall 16 deep | 31.5 | 31.438 → 31.5 | 16 | — | $229.34 → $229.34 |
| linen closet 31 1/2x78x16 | 31.5 | 31.438 → 31.5 | 16 | — | $229.34 → $229.34 |
| linen closet 31.5 wide 78 tall 16 deep | 31.5 | 31.438 → 31.5 | 16 | — | $229.34 → $229.34 |
| linen closet for a 31.5 inch bathroom alcove, 78 tall, 16 deep from 2x2 | 31.5 | 31.438 → 31.5 | 16 | — | $238.33 → $238.33 |
| linen closet for a 31.5 inch bathroom alcove, 78 tall, 16 deep from 3/4 inch dowel | 31.5 | 31.438 → 31.5 | 16 | — | $238.33 → $238.33 |
| linen closet for a 31.5 inch bathroom alcove, 78 tall, 16 deep from pvc | 31.5 | 31.438 → 31.5 | 16 | — | $238.33 → $238.33 |
| linen closet for a 31.5 inch bathroom alcove, 78 tall, 16 deep | 31.5 | 31.438 → 31.5 | 16 | — | $238.33 → $238.33 |
| linen closet with 2 drawers | 36 | 35.75 → 36 | 25 | — | $267.29 → $267.29 |
| linen closet | 36 | 35.938 → 36 | 16 | — | $229.34 → $229.34 |
| linen cupboard in the hallway alcove 28 wide 80 tall 15 deep with 2 doors | 28 | 27.938 → 28 | 16 | 1/2" Plywood 4×8 2→3 | $196.33 → $238.33 |
| litter box cabinet 30 wide 20 deep 28 tall | 30 | 30 (same; inside parts meet the side) | 8 | — | $143.9 → $143.9 |
| living room console 60 long painted white | 60 | 59.75 → 60 | 24 | — | $186.36 → $186.36 |
| low 3 drawer dresser with cubbies 66 wide 22 1/2 deep 28 tall | 66 | 65.75 → 66 | 21 | — | $277.82 → $277.82 |
| magazine rack from pvc | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| maple 1x10 record console 54 wide | 54 | 53.75 → 54 | 9 → 10 | #8 x 1" wood screws 1→2 | $79.93 → $87.9 |
| media console 60 wide 16 deep 24 high two doors open center | 60 | 59.938 → 60 | 26 | — | $183.36 → $183.36 |
| media console 60 wide 24 tall 18 deep | 60 | 59.75 → 60 | 24 | — | $152.4 → $152.4 |
| media console for a 75 inch TV | 69 | 68.75 → 69 | 24 | — | $152.4 → $152.4 |
| media console no doors 60 wide | 60 | 59.75 → 60 | 24 | — | $152.4 → $152.4 |
| media console with 2 doors 58 wide 16 deep 30 tall | 58 | 57.938 → 58 | 26 | — | $183.36 → $183.36 |
| medicine cabinet 20 wide 26 tall 5 deep | 20 | 19.938 → 20 | 8 | — | $135.88 → $135.88 |
| medicine cabinet wall mounted 16 deep | 16 | 15.938 → 16 | 8 | — | $144.86 → $144.86 |
| modern 2 drawer nightstand 23 wide 16 deep | 23 | 22.75 → 23 | 15 | — | $133.87 → $133.87 |
| modern 6 drawer dresser 47 wide 18 deep | 47 | 46.75 → 47 | 36 | — | $292.79 → $292.79 |
| modern nightstand with drawer and shelf 27 wide 16 deep 20 tall | 47 | 46.75 → 47 | 23 | — | $165.87 → $165.87 |
| mudroom bench 35.5 wide 19 tall 16.5 deep | 35.5 | 35.25 → 35.5 | 9 | — | $87.9 → $87.9 |
| mudroom bench 48 wide 18 deep 18 high with 3 cubbies | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| mudroom bench 48 wide 18 high 16 deep from 2x2 | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| mudroom bench 48 wide 18 high 16 deep from 3/4 inch dowel | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| mudroom bench 48 wide 18 high 16 deep from pvc | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| mudroom bench 48 wide 18 high 16 deep | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| mudroom bench 57 wide 18.5 tall 15.5 deep | 57 | 56.75 → 57 | 9 | — | $87.9 → $87.9 |
| mudroom bench with cubbies | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| narrow media console with flip down doors on casters 72 wide | 72 | 71.938 → 72 | 23 | — | $225.39 → $225.39 |
| narrow nightstand with drawer 16 wide 18 deep 20 tall | 16 | 15.75 → 16 | 11 | — | $120.88 → $120.88 |
| navy blue bookcase | 36 | 35.75 → 36 | 16 | — | $189.34 → $189.34 |
| nightstand 15.5 wide 29 tall 17.5 deep | 15.5 | 15.25 → 15.5 | 11 | — | $130.86 → $130.86 |
| nightstand 18 wide 24 tall 16 deep with 2 drawers | 18 | 17.75 → 18 | 15 | — | $133.87 → $133.87 |
| nightstand 18 wide from 2x2 | 18 | 17.75 → 18 | 11 | — | $120.88 → $120.88 |
| nightstand 18 wide from 3/4 inch dowel | 18 | 17.75 → 18 | 11 | — | $120.88 → $120.88 |
| nightstand 18 wide from pvc | 18 | 17.75 → 18 | 11 | — | $120.88 → $120.88 |
| nightstand 18 wide | 18 | 17.75 → 18 | 11 | — | $120.88 → $120.88 |
| nightstand 20 wide 24 tall 16 deep | 20 | 19.75 → 20 | 11 | — | $120.88 → $120.88 |
| nightstand 20 wide 29 tall 18 deep | 20 | 19.75 → 20 | 11 | — | $130.86 → $130.86 |
| nightstand 22 1/2 wide 22 1/2 deep 22 tall | 22.5 | 22.25 → 22.5 | 11 | — | $124.88 → $124.88 |
| nightstand 22 1/2 wide | 22.5 | 22.25 → 22.5 | 11 | — | $120.88 → $120.88 |
| nightstand 22 1/2" wide | 22.5 | 22.25 → 22.5 | 11 | — | $120.88 → $120.88 |
| nightstand 22-1/2 wide | 22.5 | 22.25 → 22.5 | 11 | — | $120.88 → $120.88 |
| nightstand 24 1/2 tall | 20 | 19.75 → 20 | 11 | — | $120.88 → $120.88 |
| nightstand on wheels | 20 | 19.75 → 20 | 11 | — | $153.92 → $153.92 |
| nightstand with 2 drawers walnut | 20 | 19.75 → 20 | 15 | — | $133.87 → $133.87 |
| nightstand with 2 drawers | 20 | 19.75 → 20 | 15 | — | $133.87 → $133.87 |
| nightstand with a drawer and a door | 20 | 19.938 → 20 | 12 | — | $142.85 → $142.85 |
| nightstand with drawer 30 wide 21 3/4 deep 20 tall | 30 | 29.75 → 30 | 11 | — | $122.88 → $122.88 |
| nightstand with drawer | 20 | 19.75 → 20 | 11 | — | $120.88 → $120.88 |
| nightstand with no drawers and 1 drawer 18 wide | 18 | 17.75 → 18 | 11 | — | $120.88 → $120.88 |
| nightstand | 20 | 19.75 → 20 | 11 | — | $120.88 → $120.88 |
| noun "dowel drying rack" | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| noun "drying rack" from pvc | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| noun "drying rack" | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| noun "firewood rack" from pvc | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| noun "firewood rack" | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| noun "plate rack" from pvc | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| noun "plate rack" | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| noun "shoe rack" from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| noun "shoe rack" | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| noun "spice rack" from pvc | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| noun "spice rack" | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| noun "wall plate rack" from pvc | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| noun "wall plate rack" | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| noun "wine rack bottles" from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| noun "wine rack bottles" | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| noun "wine rack" from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| noun "wine rack" | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| oak wine rack for 10 bottles 18 inches tall from pvc | 18 | 17.75 → 18 | 14 | — | $81.89 → $81.89 |
| oak wine rack for 10 bottles 18 inches tall | 24 | 23.75 → 24 | 15 | — | $85.17 → $85.17 |
| oak wine rack for 10 bottles, 18 inches tall from pvc | 18 | 17.75 → 18 | 14 | — | $81.89 → $81.89 |
| oak wine rack for 10 bottles, 18 inches tall | 24 | 23.75 → 24 | 15 | — | $85.17 → $85.17 |
| oak wine rack for 10 bottles, 18 inches wide from pvc | 18 | 17.75 → 18 | 15 | — | $81.89 → $81.89 |
| oak wine rack for 10 bottles, 18 inches wide | 18 | 17.75 → 18 | 15 | — | $81.89 → $81.89 |
| oak wine rack for 12 bottles, 36 inches tall from pvc | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| oak wine rack for 12 bottles, 36 inches tall | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| office bookcase with doors 42 wide | 42 | 41.938 → 42 | 24 | — | $244.82 → $244.82 |
| open shelf tv stand 60 wide 14 deep 28 tall | 60 | 59.75 → 60 | 24 | — | $152.4 → $152.4 |
| organize my tools | 36 | 36 (same; inside parts meet the side) | 6 | — | $68.94 → $68.94 |
| outdoor cabinet | 36 | 35.938 → 36 | 12 | — | $203.76 → $203.76 |
| outdoor deck box 5 ft | 60 | 60 (same; inside parts meet the side) | 8 | — | $187.42 → $187.42 |
| outdoor deck storage box 6 foot | 72 | 72 (same; inside parts meet the side) | 8 | — | $230.2 → $230.2 |
| outdoor hanging shelf | 36 | 35.938 → 36 | 14 | — | $152.99 → $152.99 |
| outdoor planter box | 36 | 35.75 → 36 | 5 | — | $96.7 → $96.7 |
| outdoor toy box | 36 | 36 (same; inside parts meet the side) | 7 | — | $172.44 → $172.44 |
| outdoor wall planter box | 36 | 35.75 → 36 | 5 | — | $96.7 → $96.7 |
| over the toilet cabinet 27 wide 68 high 9 deep from 2x2 | 27 | 26.75 → 27 | 7 | — | $105.39 → $105.39 |
| over the toilet cabinet 27 wide 68 high 9 deep from 3/4 inch dowel | 27 | 26.75 → 27 | 7 | — | $105.39 → $105.39 |
| over the toilet cabinet 27 wide 68 high 9 deep from pvc | 27 | 26.75 → 27 | 7 | — | $105.39 → $105.39 |
| over the toilet cabinet 27 wide 68 high 9 deep | 27 | 26.75 → 27 | 7 | — | $105.39 → $105.39 |
| over toilet cabinet | 27 | 26.75 → 27 | 7 | — | $105.39 → $105.39 |
| over-toilet shelf | 27 | 26.75 → 27 | 7 | — | $105.39 → $105.39 |
| over-toilet storage shelf | 27 | 26.75 → 27 | 7 | — | $105.39 → $105.39 |
| painted toy box | 36 | 36 (same; inside parts meet the side) | 7 | — | $163.84 → $163.84 |
| pantry 24 wide 84 tall 16 deep from 2x2 | 24 | 23.938 → 24 | 15 | — | $178.35 → $178.35 |
| pantry 24 wide 84 tall 16 deep from 3/4 inch dowel | 24 | 23.938 → 24 | 15 | — | $178.35 → $178.35 |
| pantry 24 wide 84 tall 16 deep from pvc | 24 | 23.938 → 24 | 15 | — | $178.35 → $178.35 |
| pantry 24 wide 84 tall 16 deep | 24 | 23.938 → 24 | 15 | — | $178.35 → $178.35 |
| pantry cabinet 24 wide 84 tall 16 deep | 24 | 23.938 → 24 | 15 | — | $178.35 → $178.35 |
| pantry cabinet with doors in the kitchen recess 24 wide 84 tall 14 deep | 24 | 23.938 → 24 | 15 | — | $187.34 → $187.34 |
| pantry | 36 | 35.938 → 36 | 16 | — | $238.33 → $238.33 |
| paper towel roll rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| patio planter 24 wide | 24 | 23.75 → 24 | 5 | — | $96.7 → $96.7 |
| peg rack | 36 | 36 (same; inside parts meet the side) | 7 | — | $73.92 → $73.92 |
| pine wine rack 30 wide with 20 slots from pvc | 30 | 29.75 → 30 | 17 | — | $93.14 → $93.14 |
| pine wine rack 30 wide with 20 slots | 30 | 29.75 → 30 | 17 | — | $93.14 → $93.14 |
| pine wine rack for 12 bottles from pvc | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pine wine rack for 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pine wine rack for 12 bottles, 24 inches tall from pvc | 24 | 23.75 → 24 | 16 | — | $93.14 → $93.14 |
| pine wine rack for 12 bottles, 24 inches tall | 24 | 23.75 → 24 | 16 | — | $93.14 → $93.14 |
| pine wine rack for 15 bottles 20 inches tall from pvc | 20 | 19.75 → 20 | 16 | — | $89.86 → $89.86 |
| pine wine rack for 15 bottles 20 inches tall | 24 | 23.75 → 24 | 16 | — | $93.14 → $93.14 |
| pine wine rack for 20 bottles 12 inches tall from pvc | 12 | 11.75 → 12 | 10 | — | $73.92 → $73.92 |
| pine wine rack for 20 bottles 12 inches tall | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pine wine rack for 20 bottles 30 inches tall from pvc | 24 | 23.75 → 24 | 19 | 1/2" Plywood 4×8 1→2; #8 x 1" wood screws 4→3 | $101.11 → $135.14 |
| pine wine rack for 20 bottles 30 inches tall | 24 | 23.75 → 24 | 19 | 1/2" Plywood 4×8 1→2; #8 x 1" wood screws 4→3 | $101.11 → $135.14 |
| pine wine rack for 20 bottles, 12 inches tall from pvc | 12 | 11.75 → 12 | 10 | — | $73.92 → $73.92 |
| pine wine rack for 20 bottles, 12 inches tall | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pine wine rack with 15 slots, 20 inches wide from pvc | 20 | 19.75 → 20 | 16 | #8 x 1" wood screws 3→2 | $89.86 → $81.89 |
| pine wine rack with 15 slots, 20 inches wide | 20 | 19.75 → 20 | 16 | #8 x 1" wood screws 3→2 | $89.86 → $81.89 |
| plate rack 36 wide × 12 deep × 24 tall with three slots from pvc | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| plate rack 36 wide × 12 deep × 24 tall with three slots | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| plate rack bays unequal from pvc | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| plate rack bays unequal | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| plate rack from pvc | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| plate rack wall mounted from pvc | 36 | 35.75 → 36 | 7 | — | $73.92 → $73.92 |
| plate rack wall mounted | 36 | 35.75 → 36 | 7 | — | $73.92 → $73.92 |
| plate rack with 6 slots from pvc | 36 | 35.75 → 36 | 10 | — | $104.92 → $104.92 |
| plate rack with 6 slots | 36 | 35.75 → 36 | 10 | — | $104.92 → $104.92 |
| plate rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| plywood desk 48 wide 24 deep | 48 | 48 (same; inside parts meet the side) | 42 | — | $314.78 → $314.78 |
| plywood wine rack from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| plywood wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| porch planter 16x16x30 | 16 | 15.75 → 16 | 5 | — | $96.7 → $96.7 |
| pvc 12 bottle wine rack | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc 2 tier shoe rack 32 wide | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| pvc 28 inch wide shoe rack to fit a 32 inch gap | 28 | 27.75 → 28 | 7 | — | $88.4 → $88.4 |
| pvc 2x2 shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc Bike rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| pvc Dish rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc Drying rack 36" × 30" × 12" | 36 | 35.75 → 36 | 6 | — | $91.97 → $91.97 |
| pvc Drying rack 6" × 30" × 12" | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| pvc Drying rack | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| pvc Drying rack · 36" W × 12" D × 30" H (size assumed) | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| pvc Drying rack · 6" W × 12" D × 30" H (D, H assumed) | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| pvc Firewood rack · 96" W × 24" D × 48" H (size assumed) | 96 | 95.75 → 96 | 46 | — | $285.35 → $285.35 |
| pvc Magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| pvc Plate rack 36" × 30" × 12" | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc Plate rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc Plate rack · 36" W × 12" D × 30" H (size assumed) | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc Quick & Easy 2-Tier Shoe Rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc Shoe rack 24" wide | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| pvc Shoe rack 24" wide · 24" W × 12" D × 18" H (D, H assumed) | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| pvc Shoe rack 30" wide | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| pvc Shoe rack 30" wide · 30" W × 12" D × 24" H (D, H assumed) | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| pvc Shoe rack 32" wide 32×12×16.25 | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| pvc Shoe rack 32" wide 32×12×18 | 32 | 31.75 → 32 | 8 | — | $96.37 → $96.37 |
| pvc Shoe rack with cubbies | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc Shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc Shoe rack · 36" W × 12" D × 18" H (size assumed) | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc Shoe rack · 36" W × 12" D × 18" H (size assumed) · 3 cubbies | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc Shoe rack · 36" W × 12" D × 21" H (size assumed) | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc Spice rack 18" × 24" × 4" | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc Spice rack 30" × 24" × 4" | 30 | 29.75 → 30 | 10 | #8 x 1" wood screws 2→1 | $85.17 → $77.2 |
| pvc Spice rack 36" × 24" × 4" | 36 | 35.75 → 36 | 10 | — | $85.17 → $85.17 |
| pvc Spice rack | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc Spice rack · 18" W × 4" D × 24" H (D, H assumed) | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc Spice rack · 30" W × 4" D × 24" H (D, H assumed) | 30 | 29.75 → 30 | 9 | — | $81.89 → $81.89 |
| pvc Spice rack · 36" W × 4" D × 24" H (W, D assumed) | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc Spice rack · 36" W × 4" D × 24" H (size assumed) | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc Stackable 1x Board Shoe Rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc This is a wall spice rack, not a floor box. If a number disagrees with the cut list, trust the cut list. | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc This is a wine rack, not a bookcase. Bottles lie on their sides. If a number disagrees with the cut list, trust the cut list. | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc Wine rack 24" × 14 1/4" × 12" | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| pvc Wine rack 24" × 36" × 12" | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| pvc Wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc Wine rack · 24" W × 12" D × 14 1/4" H (size assumed) · 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc Wine rack · 24" W × 12" D × 36" H | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc b35 protect magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| pvc bike rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| pvc bottles lie in a wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc cart | 36 | 35.75 → 36 | 6 | — | $79.93 → $79.93 |
| pvc does not divide a shallow spice rack or run a divider through a jar lip | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc dowel drying rack 12 wide | 12 | 11.75 → 12 | 6 | — | $49.97 → $49.97 |
| pvc drying rack 36x18x60 with four rungs | 36 | 35.75 → 36 | 6 | — | $59.95 → $59.95 |
| pvc drying rack 6 wide | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| pvc drying rack title | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| pvc drying rack | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| pvc drying racks | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| pvc entry shoe rack 24 wide | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| pvc firewood rack outdoor | 36 | 35.938 → 36 | 14 | — | $160.98 → $160.98 |
| pvc firewood rack: base rails before the uprights screwed to them | 36 | 35.75 → 36 | 6 | — | $79.93 → $79.93 |
| pvc house: drying rack 36″ wide × 18″ deep × 60″ tall with four rungs | 36 | 35.75 → 36 | 6 | — | $59.95 → $59.95 |
| pvc house: magazine rack 18″ wide × 12″ deep × 24″ tall with four slots | 18 | 17.75 → 18 | 8 | — | $54.95 → $54.95 |
| pvc house: plate rack 36″ wide × 12″ deep × 24″ tall with three slots | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc house: wine rack 24″ wide × 12″ deep × 36″ tall with twelve slots | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| pvc house: wine rack 30″ wide × 12″ deep × 42″ tall with sixteen slots | 30 | 29.75 → 30 | 20 | — | $143.11 → $143.11 |
| pvc jar rack and spice rack: the top lip is flush with the uprights, shelves evenly spaced, one size on every label | 72 | 71.75 → 72 | 18 | — | $84.88 → $84.88 |
| pvc k-shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc kayak rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| pvc kayak racks | 48 | 47.75 → 48 | 6 | — | $89.91 → $89.91 |
| pvc magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| pvc noun "drying rack" | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| pvc noun "firewood rack" | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| pvc noun "plate rack" | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc noun "shoe rack" | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc noun "spice rack" | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc noun "wall plate rack" | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc noun "wine rack bottles" | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc noun "wine rack" | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc oak wine rack for 10 bottles 18 inches tall | 24 | 23.75 → 24 | 15 | — | $85.17 → $85.17 |
| pvc oak wine rack for 10 bottles, 18 inches tall | 24 | 23.75 → 24 | 15 | — | $85.17 → $85.17 |
| pvc oak wine rack for 10 bottles, 18 inches wide | 18 | 17.75 → 18 | 15 | — | $81.89 → $81.89 |
| pvc oak wine rack for 12 bottles, 36 inches tall | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| pvc pine wine rack 30 wide with 20 slots | 30 | 29.75 → 30 | 17 | — | $93.14 → $93.14 |
| pvc pine wine rack for 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pine wine rack for 12 bottles, 24 inches tall | 24 | 23.75 → 24 | 16 | — | $93.14 → $93.14 |
| pvc pine wine rack for 15 bottles 20 inches tall | 24 | 23.75 → 24 | 16 | — | $93.14 → $93.14 |
| pvc pine wine rack for 20 bottles 12 inches tall | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pine wine rack for 20 bottles 30 inches tall | 24 | 23.75 → 24 | 19 | 1/2" Plywood 4×8 1→2; #8 x 1" wood screws 4→3 | $101.11 → $135.14 |
| pvc pine wine rack for 20 bottles, 12 inches tall | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pine wine rack with 15 slots, 20 inches wide | 20 | 19.75 → 20 | 16 | #8 x 1" wood screws 3→2 | $89.86 → $81.89 |
| pvc pipe 12 bottle wine rack | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pipe 2 tier shoe rack 32 wide | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| pvc pipe 28 inch wide shoe rack to fit a 32 inch gap | 28 | 27.75 → 28 | 7 | — | $88.4 → $88.4 |
| pvc pipe 2x2 shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe Bike rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| pvc pipe Dish rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe Drying rack 36" × 30" × 12" | 36 | 35.75 → 36 | 6 | — | $91.97 → $91.97 |
| pvc pipe Drying rack 6" × 30" × 12" | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| pvc pipe Drying rack | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| pvc pipe Drying rack · 36" W × 12" D × 30" H (size assumed) | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| pvc pipe Drying rack · 6" W × 12" D × 30" H (D, H assumed) | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| pvc pipe Firewood rack · 96" W × 24" D × 48" H (size assumed) | 96 | 95.75 → 96 | 46 | — | $285.35 → $285.35 |
| pvc pipe Magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| pvc pipe Plate rack 36" × 30" × 12" | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe Plate rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe Plate rack · 36" W × 12" D × 30" H (size assumed) | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe Quick & Easy 2-Tier Shoe Rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe Shoe rack 24" wide | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| pvc pipe Shoe rack 24" wide · 24" W × 12" D × 18" H (D, H assumed) | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| pvc pipe Shoe rack 30" wide | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| pvc pipe Shoe rack 30" wide · 30" W × 12" D × 24" H (D, H assumed) | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| pvc pipe Shoe rack 32" wide 32×12×16.25 | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| pvc pipe Shoe rack 32" wide 32×12×18 | 32 | 31.75 → 32 | 8 | — | $96.37 → $96.37 |
| pvc pipe Shoe rack with cubbies | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe Shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe Shoe rack · 36" W × 12" D × 18" H (size assumed) | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe Shoe rack · 36" W × 12" D × 18" H (size assumed) · 3 cubbies | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe Shoe rack · 36" W × 12" D × 21" H (size assumed) | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe Spice rack 18" × 24" × 4" | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc pipe Spice rack 30" × 24" × 4" | 30 | 29.75 → 30 | 10 | #8 x 1" wood screws 2→1 | $85.17 → $77.2 |
| pvc pipe Spice rack 36" × 24" × 4" | 36 | 35.75 → 36 | 10 | — | $85.17 → $85.17 |
| pvc pipe Spice rack | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc pipe Spice rack · 18" W × 4" D × 24" H (D, H assumed) | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc pipe Spice rack · 30" W × 4" D × 24" H (D, H assumed) | 30 | 29.75 → 30 | 9 | — | $81.89 → $81.89 |
| pvc pipe Spice rack · 36" W × 4" D × 24" H (W, D assumed) | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc pipe Spice rack · 36" W × 4" D × 24" H (size assumed) | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc pipe Stackable 1x Board Shoe Rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe This is a wall spice rack, not a floor box. If a number disagrees with the cut list, trust the cut list. | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc pipe This is a wine rack, not a bookcase. Bottles lie on their sides. If a number disagrees with the cut list, trust the cut list. | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe Wine rack 24" × 14 1/4" × 12" | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| pvc pipe Wine rack 24" × 36" × 12" | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| pvc pipe Wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe Wine rack · 24" W × 12" D × 14 1/4" H (size assumed) · 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pipe Wine rack · 24" W × 12" D × 36" H | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe b35 protect magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| pvc pipe bike rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| pvc pipe bottles lie in a wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe dish rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe does not divide a shallow spice rack or run a divider through a jar lip | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc pipe drying rack 36x18x60 with four rungs | 36 | 35.75 → 36 | 6 | — | $59.95 → $59.95 |
| pvc pipe drying rack 6 wide | 6 | 5.75 → 6 | 6 | — | $49.97 → $49.97 |
| pvc pipe drying rack title | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| pvc pipe drying rack | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| pvc pipe entry shoe rack 24 wide | 24 | 23.75 → 24 | 7 | — | $88.4 → $88.4 |
| pvc pipe firewood rack outdoor | 36 | 35.938 → 36 | 14 | — | $160.98 → $160.98 |
| pvc pipe firewood rack: base rails before the uprights screwed to them | 36 | 35.75 → 36 | 6 | — | $79.93 → $79.93 |
| pvc pipe house: drying rack 36″ wide × 18″ deep × 60″ tall with four rungs | 36 | 35.75 → 36 | 6 | — | $59.95 → $59.95 |
| pvc pipe house: magazine rack 18″ wide × 12″ deep × 24″ tall with four slots | 18 | 17.75 → 18 | 8 | — | $54.95 → $54.95 |
| pvc pipe house: plate rack 36″ wide × 12″ deep × 24″ tall with three slots | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe house: wine rack 24″ wide × 12″ deep × 36″ tall with twelve slots | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| pvc pipe house: wine rack 30″ wide × 12″ deep × 42″ tall with sixteen slots | 30 | 29.75 → 30 | 20 | — | $143.11 → $143.11 |
| pvc pipe jar rack and spice rack: the top lip is flush with the uprights, shelves evenly spaced, one size on every label | 72 | 71.75 → 72 | 18 | — | $84.88 → $84.88 |
| pvc pipe k-shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe kayak rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| pvc pipe magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| pvc pipe noun "drying rack" | 36 | 35.75 → 36 | 6 | — | $49.97 → $49.97 |
| pvc pipe noun "firewood rack" | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| pvc pipe noun "plate rack" | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe noun "shoe rack" | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe noun "spice rack" | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc pipe noun "wall plate rack" | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe noun "wine rack bottles" | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe noun "wine rack" | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe oak wine rack for 10 bottles 18 inches tall | 24 | 23.75 → 24 | 15 | — | $85.17 → $85.17 |
| pvc pipe oak wine rack for 10 bottles, 18 inches tall | 24 | 23.75 → 24 | 15 | — | $85.17 → $85.17 |
| pvc pipe oak wine rack for 10 bottles, 18 inches wide | 18 | 17.75 → 18 | 15 | — | $81.89 → $81.89 |
| pvc pipe oak wine rack for 12 bottles, 36 inches tall | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| pvc pipe pine wine rack 30 wide with 20 slots | 30 | 29.75 → 30 | 17 | — | $93.14 → $93.14 |
| pvc pipe pine wine rack for 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pipe pine wine rack for 12 bottles, 24 inches tall | 24 | 23.75 → 24 | 16 | — | $93.14 → $93.14 |
| pvc pipe pine wine rack for 15 bottles 20 inches tall | 24 | 23.75 → 24 | 16 | — | $93.14 → $93.14 |
| pvc pipe pine wine rack for 20 bottles 12 inches tall | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pipe pine wine rack for 20 bottles 30 inches tall | 24 | 23.75 → 24 | 19 | 1/2" Plywood 4×8 1→2; #8 x 1" wood screws 4→3 | $101.11 → $135.14 |
| pvc pipe pine wine rack for 20 bottles, 12 inches tall | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pipe pine wine rack with 15 slots, 20 inches wide | 20 | 19.75 → 20 | 16 | #8 x 1" wood screws 3→2 | $89.86 → $81.89 |
| pvc pipe plate rack 36 wide × 12 deep × 24 tall with three slots | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe plate rack bays unequal | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe plate rack wall mounted | 36 | 35.75 → 36 | 7 | — | $73.92 → $73.92 |
| pvc pipe plate rack with 6 slots | 36 | 35.75 → 36 | 10 | — | $104.92 → $104.92 |
| pvc pipe plate rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe plywood wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe rolling shoe rack | 36 | 35.75 → 36 | 8 | — | $129.41 → $129.41 |
| pvc pipe shoe rack 3 tiers 30 wide | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| pvc pipe shoe rack 3 x two shelves | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| pvc pipe shoe rack 30 wide 3 shelves | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| pvc pipe shoe rack 30 wide | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| pvc pipe shoe rack 30x12x18 for a 28 inch gap | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| pvc pipe shoe rack 36 inches | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe shoe rack 36 wide 12 deep 18 tall | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe shoe rack 36 wide 18 tall with 4 shelves | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe shoe rack 36 wide 24 high 12 deep | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| pvc pipe shoe rack 36 wide 30 tall 12 deep | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| pvc pipe shoe rack 36 wide | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe shoe rack 36x18x12 | 36 | 35.75 → 36 | 7 | — | $79.93 → $79.93 |
| pvc pipe shoe rack for a 26 inch entry | 26 | 25.75 → 26 | 7 | — | $88.4 → $88.4 |
| pvc pipe shoe rack from 2x2 | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe shoe rack tiers clear 6 in+ | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe shoe rack with 4 shelves | 36 | 35.75 → 36 | 10 | — | $148.35 → $148.35 |
| pvc pipe shoe rack with cubbies from 2x2 | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe shoe rack with cubbies | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc pipe spice rack 18 wide 24 high 4 deep from 2x2 | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc pipe spice rack 18 wide 24 high 4 deep | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc pipe spice rack 18 wide 3 deep 24 tall | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc pipe spice rack for kitchen wall 30 inches | 30 | 29.75 → 30 | 9 | — | $81.89 → $81.89 |
| pvc pipe spice rack wall mounted 24 inches | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc pipe spice rack | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc pipe spool rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| pvc pipe stackable shoe rack 32 wide | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| pvc pipe still builds a wine rack, not a single bottle | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe thin magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| pvc pipe towel rack 10 wide | 10 | 9.75 → 10 | 8 | — | $86.42 → $86.42 |
| pvc pipe towel rack | 36 | 35.75 → 36 | 8 | — | $86.42 → $86.42 |
| pvc pipe twelve-slot wine rack | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pipe wall mounted plate rack | 36 | 35.75 → 36 | 7 | — | $73.92 → $73.92 |
| pvc pipe wall mounted spice rack 18 inches | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc pipe wall mounted spice rack | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc pipe wall mounted wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe wall plate rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc pipe white shoe rack | 36 | 35.75 → 36 | 8 | — | $113.35 → $113.35 |
| pvc pipe wine rack 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pipe wine rack 12 wide 30 tall for 20 bottles | 12 | 11.75 → 12 | 18 | — | $81.89 → $81.89 |
| pvc pipe wine rack 24 wide 12 tall 12 deep with 30 slots | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pipe wine rack 24 wide 36 high 12 deep from 2x2 | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe wine rack 24 wide 36 high 12 deep with twelve slots | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| pvc pipe wine rack 24 wide 36 high 12 deep | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe wine rack 24 wide 36 tall 12 deep with 12 slots as many as fit | 24 | 23.75 → 24 | 24 | — | $151.08 → $151.08 |
| pvc pipe wine rack 24 wide 36 tall 12 deep with twelve slots | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| pvc pipe wine rack 24 wide 36 tall 12 deep, as many bottles as fit | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe wine rack 36 tall as many bottles as fit | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc pipe wine rack for 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc pipe wine rack that holds 12 bottles, 30 inches wide | 30 | 29.75 → 30 | 14 | — | $85.17 → $85.17 |
| pvc pipe wine rack that holds 8 bottles | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| pvc pipe wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc plate rack 36 wide × 12 deep × 24 tall with three slots | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc plate rack bays unequal | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc plate rack wall mounted | 36 | 35.75 → 36 | 7 | — | $73.92 → $73.92 |
| pvc plate rack with 6 slots | 36 | 35.75 → 36 | 10 | — | $104.92 → $104.92 |
| pvc plate rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc plywood wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc rolling shoe rack | 36 | 35.75 → 36 | 8 | — | $129.41 → $129.41 |
| pvc shoe rack 3 tiers 30 wide | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| pvc shoe rack 3 x two shelves | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| pvc shoe rack 30 wide 3 shelves | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| pvc shoe rack 30 wide | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| pvc shoe rack 30x12x18 for a 28 inch gap | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| pvc shoe rack 36 inches | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc shoe rack 36 wide 12 deep 18 tall | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc shoe rack 36 wide 18 tall with 4 shelves | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc shoe rack 36 wide 24 high 12 deep | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| pvc shoe rack 36 wide 30 tall 12 deep | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| pvc shoe rack 36 wide | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc shoe rack 36x18x12 | 36 | 35.75 → 36 | 7 | — | $79.93 → $79.93 |
| pvc shoe rack for a 26 inch entry | 26 | 25.75 → 26 | 7 | — | $88.4 → $88.4 |
| pvc shoe rack from 2x2 | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc shoe rack tiers clear 6 in+ | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc shoe rack with 4 shelves | 36 | 35.75 → 36 | 10 | — | $148.35 → $148.35 |
| pvc shoe rack with cubbies from 2x2 | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc shoe rack with cubbies | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc shoe racks rail | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc shoe racks | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| pvc spice rack 18 wide 24 high 4 deep from 2x2 | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc spice rack 18 wide 24 high 4 deep | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc spice rack 18 wide 3 deep 24 tall | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc spice rack for kitchen wall 30 inches | 30 | 29.75 → 30 | 9 | — | $81.89 → $81.89 |
| pvc spice rack wall mounted 24 inches | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc spice rack | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc spice racks | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc spool rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| pvc stackable shoe rack 32 wide | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| pvc still builds a wine rack, not a single bottle | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc thin magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| pvc towel rack 10 wide | 10 | 9.75 → 10 | 8 | — | $86.42 → $86.42 |
| pvc towel rack | 36 | 35.75 → 36 | 8 | — | $86.42 → $86.42 |
| pvc towel racks | 36 | 35.75 → 36 | 8 | — | $86.42 → $86.42 |
| pvc twelve-slot wine rack | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc wall mounted plate rack | 36 | 35.75 → 36 | 7 | — | $73.92 → $73.92 |
| pvc wall mounted spice rack 18 inches | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| pvc wall mounted spice rack | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| pvc wall mounted wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc wall plate rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| pvc white shoe rack | 36 | 35.75 → 36 | 8 | — | $113.35 → $113.35 |
| pvc wine rack 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc wine rack 12 wide 30 tall for 20 bottles | 12 | 11.75 → 12 | 18 | — | $81.89 → $81.89 |
| pvc wine rack 24 wide 12 tall 12 deep with 30 slots | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc wine rack 24 wide 36 high 12 deep from 2x2 | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc wine rack 24 wide 36 high 12 deep with twelve slots | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| pvc wine rack 24 wide 36 high 12 deep | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc wine rack 24 wide 36 tall 12 deep with 12 slots as many as fit | 24 | 23.75 → 24 | 24 | — | $151.08 → $151.08 |
| pvc wine rack 24 wide 36 tall 12 deep with twelve slots | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| pvc wine rack 24 wide 36 tall 12 deep, as many bottles as fit | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc wine rack 36 tall as many bottles as fit | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc wine rack for 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| pvc wine rack that holds 12 bottles, 30 inches wide | 30 | 29.75 → 30 | 14 | — | $85.17 → $85.17 |
| pvc wine rack that holds 8 bottles | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| pvc wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| pvc wine racks | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| radiator cover 36 wide 30 high 10 deep from 2x2 | 36 | 35.75 → 36 | 14 | — | $54.95 → $54.95 |
| radiator cover 36 wide 30 high 10 deep from 3/4 inch dowel | 36 | 35.75 → 36 | 14 | — | $54.95 → $54.95 |
| radiator cover 36 wide 30 high 10 deep from pvc | 36 | 35.75 → 36 | 14 | — | $54.95 → $54.95 |
| radiator cover 36 wide 30 high 10 deep | 36 | 35.75 → 36 | 14 | — | $54.95 → $54.95 |
| raised bed from cedar 1x6 | 36 | 35.75 → 36 | 4 | — | $67.93 → $67.93 |
| raised cedar planter box 36 long 18 wide 24 tall | 36 | 35.75 → 36 | 5 | — | $67.93 → $67.93 |
| raised planter box with shelf 48 wide 24 deep 36 tall | 84 | 83.75 → 84 | 30 | — | $192.88 → $192.88 |
| raised planter with bottom shelf 47 long 22 wide 30 tall | 47 | 46.75 → 47 | 5 | — | $109.93 → $109.93 |
| record shelf 24 wide | 24 | 23.75 → 24 | 10 | — | $106.35 → $106.35 |
| record storage shelf 30 wide | 30 | 29.75 → 30 | 10 | — | $106.35 → $106.35 |
| red toy box | 36 | 36 (same; inside parts meet the side) | 7 | — | $163.84 → $163.84 |
| rolling bar cart painted black | 36 | 35.75 → 36 | 6 | — | $137.92 → $137.92 |
| rolling bookshelf | 36 | 35.75 → 36 | 16 | — | $169.43 → $169.43 |
| rolling kitchen cart | 36 | 35.75 → 36 | 10 | — | $119.46 → $119.46 |
| rolling kitchen island | 36 | 36 (same; inside parts meet the side) | 20 | — | $234.85 → $234.85 |
| rolling shoe rack from pvc | 36 | 35.75 → 36 | 8 | — | $129.41 → $129.41 |
| rolling shoe rack | 36 | 35.75 → 36 | 8 | — | $129.41 → $129.41 |
| rolling toy chest | 36 | 36 (same; inside parts meet the side) | 7 | — | $162.92 → $162.92 |
| rustic bookshelf 26 wide 15 deep 63 1/2 tall | 26 | 25.75 → 26 | 16 | — | $138.4 → $138.4 |
| shelf 1 ft 2 in deep | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 1' 1/2" deep | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 1'2" deep | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 12 1/2 deep | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 12-1/2 deep | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 12.5 deep | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 12½ deep | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 14in deep | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 1ft2 deep | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 1ft2in deep | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 2 ft 6 in tall | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 2 ft 6 in wide | 30 | 29.75 → 30 | 12 | — | $86.42 → $86.42 |
| shelf 2 ft 6 in x 12 x 30 | 30 | 29.75 → 30 | 12 | — | $86.42 → $86.42 |
| shelf 2' 1/2" wide | 24.5 | 24.25 → 24.5 | 12 | — | $86.42 → $86.42 |
| shelf 2' 1/2" x 12 x 30 | 24.5 | 24.25 → 24.5 | 12 | — | $86.42 → $86.42 |
| shelf 2' 6 1/2" tall | 36 | 35.75 → 36 | 12 | — | $96.4 → $96.4 |
| shelf 2'6" tall | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 2'6" wide | 30 | 29.75 → 30 | 12 | — | $86.42 → $86.42 |
| shelf 2'6" x 12 x 30 | 30 | 29.75 → 30 | 12 | — | $86.42 → $86.42 |
| shelf 24 1/2 wide | 24.5 | 24.25 → 24.5 | 12 | — | $86.42 → $86.42 |
| shelf 24 1/2 x 12 x 30 | 24.5 | 24.25 → 24.5 | 12 | — | $86.42 → $86.42 |
| shelf 24 1/2" wide | 24.5 | 24.25 → 24.5 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 1 ft 2 in x 30 | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 1' 1/2" x 30 | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 1'2" x 30 | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 12 1/2 x 30 | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 12 x 2 ft 6 in | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 12 x 2' 6 1/2" | 24 | 23.75 → 24 | 12 | — | $96.4 → $96.4 |
| shelf 24 x 12 x 2'6" | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 12 x 2ft6 | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 12 x 2ft6in | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 12 x 30 1/2 | 24 | 23.75 → 24 | 12 | — | $96.4 → $96.4 |
| shelf 24 x 12 x 30-1/2 | 24 | 23.75 → 24 | 12 | — | $96.4 → $96.4 |
| shelf 24 x 12 x 30.5 | 24 | 23.75 → 24 | 12 | — | $96.4 → $96.4 |
| shelf 24 x 12 x 30in | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 12 x 30½ | 24 | 23.75 → 24 | 12 | — | $96.4 → $96.4 |
| shelf 24 x 12-1/2 x 30 | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 12.5 x 30 | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 12½ x 30 | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 14in x 30 | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 1ft2 x 30 | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24 x 1ft2in x 30 | 24 | 23.75 → 24 | 12 | — | $86.42 → $86.42 |
| shelf 24-1/2 wide | 24.5 | 24.25 → 24.5 | 12 | — | $86.42 → $86.42 |
| shelf 24-1/2 x 12 x 30 | 24.5 | 24.25 → 24.5 | 12 | — | $86.42 → $86.42 |
| shelf 24.5 wide | 24.5 | 24.25 → 24.5 | 12 | — | $86.42 → $86.42 |
| shelf 24.5 x 12 x 30 | 24.5 | 24.25 → 24.5 | 12 | — | $86.42 → $86.42 |
| shelf 24½ wide | 24.5 | 24.25 → 24.5 | 12 | — | $86.42 → $86.42 |
| shelf 24½ x 12 x 30 | 24.5 | 24.25 → 24.5 | 12 | — | $86.42 → $86.42 |
| shelf 2ft6 tall | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 2ft6 wide | 30 | 29.75 → 30 | 12 | — | $86.42 → $86.42 |
| shelf 2ft6 x 12 x 30 | 30 | 29.75 → 30 | 12 | — | $86.42 → $86.42 |
| shelf 2ft6in tall | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 2ft6in wide | 30 | 29.75 → 30 | 12 | — | $86.42 → $86.42 |
| shelf 2ft6in x 12 x 30 | 30 | 29.75 → 30 | 12 | — | $86.42 → $86.42 |
| shelf 30 1/2 tall | 36 | 35.75 → 36 | 12 | — | $96.4 → $96.4 |
| shelf 30-1/2 tall | 36 | 35.75 → 36 | 12 | — | $96.4 → $96.4 |
| shelf 30.5 tall | 36 | 35.75 → 36 | 12 | — | $96.4 → $96.4 |
| shelf 30in tall | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shelf 30in wide | 30 | 29.75 → 30 | 12 | — | $86.42 → $86.42 |
| shelf 30in x 12 x 30 | 30 | 29.75 → 30 | 12 | — | $86.42 → $86.42 |
| shelf 30½ tall | 36 | 35.75 → 36 | 12 | — | $96.4 → $96.4 |
| shelf for a 12 inch record | 36 | 35.75 → 36 | 8 | — | $86.42 → $86.42 |
| shelf for a Yeti 20 oz tumbler | 36 | 35.75 → 36 | 8 | — | $86.42 → $86.42 |
| shelf that fits under a 30 inch window | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| shoe bench 36 wide 11 1/4 deep 19 tall | 36 | 35.75 → 36 | 9 | — | $87.9 → $87.9 |
| shoe bench 36 wide from 2x2 | 36 | 35.75 → 36 | 9 | — | $87.9 → $87.9 |
| shoe bench 36 wide from 3/4 inch dowel | 36 | 35.75 → 36 | 9 | — | $87.9 → $87.9 |
| shoe bench 36 wide from pvc | 36 | 35.75 → 36 | 9 | — | $87.9 → $87.9 |
| shoe bench 36 wide | 36 | 35.75 → 36 | 9 | — | $87.9 → $87.9 |
| shoe bench from 2x2 | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| shoe bench from 3/4 inch dowel | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| shoe bench from pvc | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| shoe bench with slatted shelf 38 wide 18 tall | 38 | 37.75 → 38 | 9 | — | $87.9 → $87.9 |
| shoe bench | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| shoe rack 3 tiers 30 wide from pvc | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| shoe rack 3 tiers 30 wide | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| shoe rack 3 x two shelves from pvc | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| shoe rack 3 x two shelves | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| shoe rack 30 wide 3 shelves from pvc | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| shoe rack 30 wide 3 shelves | 30 | 29.75 → 30 | 9 | — | $96.37 → $96.37 |
| shoe rack 30 wide from pvc | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| shoe rack 30 wide | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| shoe rack 30x12x18 for a 28 inch gap from pvc | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| shoe rack 30x12x18 for a 28 inch gap | 30 | 29.75 → 30 | 8 | — | $88.4 → $88.4 |
| shoe rack 36 inches from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack 36 inches | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack 36 wide 12 deep 18 tall from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack 36 wide 12 deep 18 tall | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack 36 wide 18 tall with 4 shelves from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack 36 wide 18 tall with 4 shelves | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack 36 wide 24 high 12 deep from pvc | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| shoe rack 36 wide 24 high 12 deep | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| shoe rack 36 wide 30 tall 12 deep from pvc | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| shoe rack 36 wide 30 tall 12 deep | 36 | 35.75 → 36 | 9 | — | $96.37 → $96.37 |
| shoe rack 36 wide from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack 36 wide | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack 36x18x12 from pvc | 36 | 35.75 → 36 | 7 | — | $79.93 → $79.93 |
| shoe rack 36x18x12 | 36 | 35.75 → 36 | 7 | — | $79.93 → $79.93 |
| shoe rack for a 26 inch entry from pvc | 26 | 25.75 → 26 | 7 | — | $88.4 → $88.4 |
| shoe rack for a 26 inch entry | 26 | 25.75 → 26 | 7 | — | $88.4 → $88.4 |
| shoe rack from 2x2 from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack from 2x2 | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack tiers clear 6 in+ from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack tiers clear 6 in+ | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack with 4 shelves from pvc | 36 | 35.75 → 36 | 10 | — | $148.35 → $148.35 |
| shoe rack with 4 shelves | 36 | 35.75 → 36 | 10 | — | $148.35 → $148.35 |
| shoe rack with cubbies from 2x2 from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack with cubbies from 2x2 | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack with cubbies from 3/4 inch dowel | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack with cubbies from pvc | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack with cubbies | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe racks | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| shoe shelf entryway bench 30 1/2 wide 23 deep 18 tall | 30.5 | 30.25 → 30.5 | 7 | — | $79.93 → $79.93 |
| sideboard 60 wide 34 tall 18 deep with 2 doors and 3 drawers | 60 | 59.938 → 60 | 36 | — | $302.27 → $302.27 |
| simple bookshelf for my kids room | 36 | 35.75 → 36 | 16 | — | $96.4 → $96.4 |
| small 6 foot shelf | 36 | 35.75 → 36 | 12 | — | $138.4 → $138.4 |
| small kitchen cart 20 by 20 counter height with doors on casters | 20 | 19.938 → 20 | 8 | — | $141.43 → $141.43 |
| small media cabinet with 2 doors 25 wide 13 deep 27 tall | 25 | 24.938 → 25 | 12 | — | $122.14 → $122.14 |
| small rolling kitchen island with drawer 33 wide 25 deep 36 tall | 33 | 33 (same; inside parts meet the side) | 14 | — | $249.89 → $249.89 |
| something to hang my keys | 36 | 36 (same; inside parts meet the side) | 7 | — | $73.92 → $73.92 |
| something to hang my tools on the wall | 36 | 36 (same; inside parts meet the side) | 6 | — | $68.94 → $68.94 |
| somewhere to put my shoes by the door | 36 | 35.938 → 36 | 7 | — | $101.9 → $101.9 |
| spice cabinet | 12 | 11.938 → 12 | 8 | — | $120.87 → $120.87 |
| spice rack 18 wide 24 high 4 deep from 2x2 from pvc | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| spice rack 18 wide 24 high 4 deep from 2x2 | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| spice rack 18 wide 24 high 4 deep from 3/4 inch dowel | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| spice rack 18 wide 24 high 4 deep from pvc | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| spice rack 18 wide 24 high 4 deep | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| spice rack 18 wide 3 deep 24 tall from pvc | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| spice rack 18 wide 3 deep 24 tall | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| spice rack for kitchen wall 30 inches from pvc | 30 | 29.75 → 30 | 9 | — | $81.89 → $81.89 |
| spice rack for kitchen wall 30 inches | 30 | 29.75 → 30 | 9 | — | $81.89 → $81.89 |
| spice rack from pvc | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| spice rack wall mounted 24 inches from pvc | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| spice rack wall mounted 24 inches | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| spice rack | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| spice racks | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| spool rack from pvc | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| spool rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| square cedar planter 18 inch | 18 | 17.75 → 18 | 5 | — | $67.93 → $67.93 |
| stackable shoe rack 32 wide from pvc | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| stackable shoe rack 32 wide | 32 | 31.75 → 32 | 8 | — | $88.4 → $88.4 |
| stained nightstand | 20 | 19.75 → 20 | 11 | — | $134.86 → $134.86 |
| stand for a 65 inch TV | 61 | 60.75 → 61 | 24 | — | $152.4 → $152.4 |
| still builds a wine rack, not a single bottle from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| still builds a wine rack, not a single bottle | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| storage bench from 2x2 | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| storage bench from 3/4 inch dowel | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| storage bench from pvc | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| storage bench with drawers | 48 | 47.75 → 48 | 18 | — | $183.84 → $183.84 |
| storage bench | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| storage chest with hinged lid 48 wide 16 1/2 deep | 48 | 48 (same; inside parts meet the side) | 7 | — | $129.88 → $129.88 |
| storage cubby 3x3 | 3 | 2.75 → 3 | 5 | — | $79.93 → $79.93 |
| storage for board games | 36 | 35.75 → 36 | 6 | — | $79.93 → $79.93 |
| straw shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| straw shoe racks | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| thin magazine rack from pvc | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| thin magazine rack | 16 | 15.75 → 16 | 7 | — | $54.95 → $54.95 |
| tool cabinet 24 wide 36 tall 12 deep with 2 doors and 3 drawers | 24 | 23.938 → 24 | 28 | — | $194.29 → $194.29 |
| tool cabinet with drawers | 36 | 35.75 → 36 | 20 | — | $198.84 → $198.84 |
| tool rack | 36 | 35.75 → 36 | 12 | — | $86.42 → $86.42 |
| towel bar set | 36 | 35.75 → 36 | 6 | — | $79.93 → $79.93 |
| towel rack 10 wide from pvc | 10 | 9.75 → 10 | 8 | — | $86.42 → $86.42 |
| towel rack 10 wide | 10 | 9.75 → 10 | 6 | — | $86.42 → $86.42 |
| towel rack from pvc | 36 | 35.75 → 36 | 8 | — | $86.42 → $86.42 |
| towel rack | 36 | 35.75 → 36 | 8 | — | $86.42 → $86.42 |
| towel racks | 36 | 35.75 → 36 | 8 | — | $86.42 → $86.42 |
| toy box with a lid | 36 | 36 (same; inside parts meet the side) | 7 | — | $129.88 → $129.88 |
| toy box with drawers | 36 | 36 (same; inside parts meet the side) | 7 | — | $129.88 → $129.88 |
| toy box | 36 | 36 (same; inside parts meet the side) | 7 | — | $129.88 → $129.88 |
| toy chest | 36 | 36 (same; inside parts meet the side) | 7 | — | $129.88 → $129.88 |
| tv console 60 inch | 60 | 59.75 → 60 | 24 | — | $152.4 → $152.4 |
| tv console 70 wide 30 deep 16 tall | 70 | 69.75 → 70 | 22 | — | $194.4 → $194.4 |
| tv console | 60 | 59.75 → 60 | 24 | — | $152.4 → $152.4 |
| tv stand 60 wide 20 tall | 60 | 59.75 → 60 | 24 | — | $152.4 → $152.4 |
| tv stand | 60 | 59.75 → 60 | 24 | — | $152.4 → $152.4 |
| twelve-slot wine rack from pvc | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| twelve-slot wine rack | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| two-step kitchen stool | 18 | 18 (same; inside parts meet the side) | 10 | — | $59.45 → $59.45 |
| utility cabinet 30 wide 72 tall 16 deep with 2 drawers 2 doors and 3 shelves | 30 | 29.938 → 30 | 25 | — | $274.29 → $274.29 |
| utility cabinet 30 wide 72 tall 16 deep with 4 shelves and 2 doors | 30 | 29.938 → 30 | 16 | — | $229.34 → $229.34 |
| utility cabinet | 36 | 35.938 → 36 | 12 | — | $159.38 → $159.38 |
| vanity with drawers | 36 | 36 (same; inside parts meet the side) | 42 | — | $260.78 → $260.78 |
| vinyl record shelf 36 wide | 36 | 35.75 → 36 | 10 | — | $106.35 → $106.35 |
| wall cabinet 24 wide 30 high 12 deep from 2x2 | 24 | 23.938 → 24 | 10 | — | $99.17 → $99.17 |
| wall cabinet 24 wide 30 high 12 deep from 3/4 inch dowel | 24 | 23.938 → 24 | 10 | — | $99.17 → $99.17 |
| wall cabinet 24 wide 30 high 12 deep from pvc | 24 | 23.938 → 24 | 10 | — | $99.17 → $99.17 |
| wall cabinet 24 wide 30 high 12 deep | 24 | 23.938 → 24 | 10 | — | $99.17 → $99.17 |
| wall cabinet 26 wide 20.5 tall 11 deep | 26 | 25.938 → 26 | 10 | — | $107.14 → $107.14 |
| wall cabinet 30 wide 30 tall 12 deep | 30 | 29.938 → 30 | 14 | — | $158.13 → $158.13 |
| wall cabinet 31 wide 28.5 tall 9 deep | 31 | 30.938 → 31 | 12 | — | $112.85 → $112.85 |
| wall medicine cabinet 12 deep | 16 | 15.938 → 16 | 8 | — | $144.86 → $144.86 |
| wall mounted ironing board cabinet 48 high 16 wide 6 deep from 2x2 | 16 | 15.938 → 16 | 8 | — | $137.83 → $137.83 |
| wall mounted ironing board cabinet 48 high 16 wide 6 deep from 3/4 inch dowel | 16 | 15.938 → 16 | 8 | — | $137.83 → $137.83 |
| wall mounted ironing board cabinet 48 high 16 wide 6 deep from pvc | 16 | 15.938 → 16 | 8 | — | $137.83 → $137.83 |
| wall mounted ironing board cabinet 48 high 16 wide 6 deep | 16 | 15.938 → 16 | 8 | — | $137.83 → $137.83 |
| wall mounted outdoor planter | 36 | 35.75 → 36 | 5 | — | $115.67 → $115.67 |
| wall mounted plate rack from pvc | 36 | 35.75 → 36 | 7 | — | $73.92 → $73.92 |
| wall mounted plate rack | 36 | 35.75 → 36 | 7 | — | $73.92 → $73.92 |
| wall mounted spice rack 18 inches from pvc | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| wall mounted spice rack 18 inches | 18 | 17.75 → 18 | 9 | — | $73.92 → $73.92 |
| wall mounted spice rack from pvc | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| wall mounted spice rack | 36 | 35.75 → 36 | 9 | — | $81.89 → $81.89 |
| wall mounted wine rack from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wall mounted wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wall plate rack from pvc | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| wall plate rack | 36 | 35.75 → 36 | 7 | — | $54.95 → $54.95 |
| wall shelf for jars 24 wide from 2x2 | 24 | 23.75 → 24 | 9 | — | $73.92 → $73.92 |
| wall shelf for jars 24 wide from 3/4 inch dowel | 24 | 23.75 → 24 | 9 | — | $73.92 → $73.92 |
| wall shelf for jars 24 wide from pvc | 24 | 23.75 → 24 | 9 | — | $73.92 → $73.92 |
| wall shelf for jars 24 wide | 24 | 23.75 → 24 | 9 | — | $73.92 → $73.92 |
| walnut TV stand 60 inch | 60 | 59.75 → 60 | 24 | — | $152.4 → $152.4 |
| walnut dresser 6 drawers 60 wide | 60 | 59.75 → 60 | 36 | — | $317.77 → $317.77 |
| walnut dresser | 36 | 35.75 → 36 | 20 | — | $198.84 → $198.84 |
| wardrobe for a 7 ft ceiling | 36 | 35.938 → 36 | 18 | — | $272.24 → $272.24 |
| wardrobe with a rod | 36 | 35.938 → 36 | 18 | — | $272.24 → $272.24 |
| wardrobe with drawers | 36 | 35.938 → 36 | 26 | — | $398.71 → $398.71 |
| white bookshelf | 36 | 35.75 → 36 | 16 | — | $189.34 → $189.34 |
| white nightstand | 20 | 19.75 → 20 | 11 | — | $137.86 → $137.86 |
| white shoe rack from pvc | 36 | 35.75 → 36 | 8 | — | $113.35 → $113.35 |
| white shoe rack | 36 | 35.75 → 36 | 8 | — | $113.35 → $113.35 |
| white toy box | 36 | 36 (same; inside parts meet the side) | 7 | — | $163.84 → $163.84 |
| white tv stand | 60 | 59.75 → 60 | 24 | — | $186.36 → $186.36 |
| window seat 60 wide 18 high 20 deep from 2x2 | 60 | 59.75 → 60 | 9 | — | $129.9 → $129.9 |
| window seat 60 wide 18 high 20 deep from 3/4 inch dowel | 60 | 59.75 → 60 | 9 | — | $129.9 → $129.9 |
| window seat 60 wide 18 high 20 deep from pvc | 60 | 59.75 → 60 | 9 | — | $129.9 → $129.9 |
| window seat 60 wide 18 high 20 deep | 60 | 59.75 → 60 | 9 | — | $129.9 → $129.9 |
| window seat 60 wide | 60 | 59.75 → 60 | 9 | — | $87.9 → $87.9 |
| window seat with cubbies | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| window seat | 48 | 47.75 → 48 | 8 | — | $87.9 → $87.9 |
| wine cabinet | 36 | 35.938 → 36 | 14 | — | $183.11 → $183.11 |
| wine rack 12 bottles from pvc | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| wine rack 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| wine rack 12 wide 30 tall for 20 bottles from pvc | 12 | 11.75 → 12 | 18 | — | $81.89 → $81.89 |
| wine rack 12 wide 30 tall for 20 bottles | 12 | 11.75 → 12 | 18 | — | $81.89 → $81.89 |
| wine rack 24 wide 12 tall 12 deep with 30 slots from pvc | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| wine rack 24 wide 12 tall 12 deep with 30 slots | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| wine rack 24 wide 36 high 12 deep from 2x2 from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wine rack 24 wide 36 high 12 deep from 2x2 | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wine rack 24 wide 36 high 12 deep from 3/4 inch dowel | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wine rack 24 wide 36 high 12 deep from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wine rack 24 wide 36 high 12 deep with twelve slots from pvc | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| wine rack 24 wide 36 high 12 deep with twelve slots | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| wine rack 24 wide 36 high 12 deep | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wine rack 24 wide 36 tall 12 deep with 12 slots as many as fit from pvc | 24 | 23.75 → 24 | 24 | — | $151.08 → $151.08 |
| wine rack 24 wide 36 tall 12 deep with 12 slots as many as fit | 24 | 23.75 → 24 | 24 | — | $151.08 → $151.08 |
| wine rack 24 wide 36 tall 12 deep with twelve slots from pvc | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| wine rack 24 wide 36 tall 12 deep with twelve slots | 24 | 23.75 → 24 | 18 | — | $93.14 → $93.14 |
| wine rack 24 wide 36 tall 12 deep, as many bottles as fit from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wine rack 24 wide 36 tall 12 deep, as many bottles as fit | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wine rack 36 tall as many bottles as fit from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wine rack 36 tall as many bottles as fit | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wine rack for 12 bottles from pvc | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| wine rack for 12 bottles | 24 | 23.75 → 24 | 14 | — | $85.17 → $85.17 |
| wine rack from pvc | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wine rack that holds 12 bottles, 30 inches wide from pvc | 30 | 29.75 → 30 | 14 | — | $85.17 → $85.17 |
| wine rack that holds 12 bottles, 30 inches wide | 30 | 29.75 → 30 | 14 | — | $85.17 → $85.17 |
| wine rack that holds 8 bottles from pvc | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| wine rack that holds 8 bottles | 24 | 23.75 → 24 | 12 | — | $85.17 → $85.17 |
| wine rack | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wine racks | 24 | 23.75 → 24 | 27 | #8 x 1" wood screws 4→3 | $104.39 → $96.42 |
| wood shoe rack | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
| wood shoe racks | 36 | 35.75 → 36 | 8 | — | $96.37 → $96.37 |
