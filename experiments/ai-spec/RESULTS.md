# Parts-spec bakeoff

The model path did not run. XAI_API_KEY is not set. xaiFetch returns "AI is not available in this environment". No request was sent.

Old-engine columns are real (`generateFromPrompt` on this commit, grade from evals/gate.json when the prompt is in the gate).
New-path columns are empty when the model did not run. Recorded-spec engine output is in mock-dry-run.json and is labeled MOCK.

Fail set: 50 of 50 still fail or are the wrong object on this commit.
Holdout: 20 of 20 still pass the gate.
Canaries: 7 of 7 still build (live name, not the price freeze).
New path: not run. No median latency and no cost, because no model call was made.

Recorded specs in mock-dry-run.json, engine output real, model not involved:
- checks passed: bookcase 36 wide 12 deep 72 tall with 4 shelves
- checks failed: garage shelving 48 wide 72 tall 18 deep (I7: Top spans 47" (limit 33"))
- checks passed: garage shelving 48 wide 72 tall 18 deep with 1 divider
- checks failed: 8 foot folding table (This ask needs a folding or murphy mechanism. These moves cannot build it. Set decline to true and name the closest box, table, or frame.)

## Fail set

| Prompt | Old engine | New path |
| --- | --- | --- |
| 8 foot folding table | fail · table/table · I3: cut list has 9 pieces, model 13 | not run |
| Andersen 100 Series 36 by 48 double hung window, frame the rough opening | fail · opening · I3: cut list has 14 pieces, model 15; I6: step 10 "Foam, then interio… | not run |
| PVC marshmallow launcher | fail · frame · noun "PVC marshmallow launcher" | not run |
| Taj Mahal | fail · custom · I1: Back iwan reaches neither the floor nor a wall; I1: Back wall rea… | not run |
| a roller coaster | fail · floor-carcase/storage · H-standin | not run |
| a thing to raise my laptop | fail · custom · H-standin | not run |
| bar stools 30 inch seat height pair | fail · seat · noun "bar stools"; I23: the engine builds this form, but the live pat… | not run |
| barn birdhouse | fail · custom · I13: Floor is interior plywood on the ground outdoors | not run |
| bathroom medicine cabinet 16 wide 24 high 4 deep | fail · hung-cabinet/storage · I3: cut list has 8 pieces, model 9 | not run |
| beehive box | fail · custom · I1: Left side reaches neither the floor nor a wall; I1: Right side re… | not run |
| bread box | fail · floor-carcase/storage · H-standin | not run |
| butcher block countertop 6 foot | fail · floor-carcase/storage · noun "butcher block countertop" | not run |
| candle holder | fail · hung-open/storage · H-standin | not run |
| cardboard rocket ship | fail · custom · noun "rocket ship" | not run |
| chicken coop 4 by 6 | fail · custom · size "4 by 6" W=48; size "4 by 6" D=72; C15: step "Stand the legs and… | not run |
| chicken tractor | fail · vehicle · H-craft | not run |
| coat rack 36 wide 12 high 4 deep | fail · hung-open/storage · I3: cut list has 2 pieces, model 8 | not run |
| cold frame | fail · frame · H-craft, H-standin | not run |
| cornhole boards set | fail · custom · H-craft, H-standin | not run |
| deck stairs | fail · custom · I1: Tread 1 reaches neither the floor nor a wall; I1: Tread 2 reaches… | not run |
| desk organizer | fail · hung-open/storage · I22: names "Table" but built a simple stand-in | not run |
| dog bed frame | fail · furniture · noun "dog bed frame"; I23: the engine builds this form, but the live … | not run |
| dual monitor stand | fail · table/table · H-standin | not run |
| ferris wheel | fail · custom · I1: Axle reaches neither the floor nor a wall; I1: Back spoke 1 reach… | not run |
| floor guitar stand | fail · table/table · I22: names "Guitar" but built a simple stand-in | not run |
| garage shelving 48 wide 72 tall 18 deep | fail · floor-carcase/storage · noun "garage shelving" | not run |
| garden bench 48 inch | fail · seat/bench · I13: Center support 1 is interior plywood on the ground outdoors; I13… | not run |
| jewelry chest | fail · floor-carcase · noun "jewelry chest" | not run |
| key holder wall mounted | fail · hung-open/storage · noun "key holder"; I6: step 4 "Clear wall mount — PDF states mount he… | not run |
| kids play kitchen | fail · custom · H-craft, H-standin | not run |
| murphy bed | fail · custom · I1: Bed face reaches neither the floor nor a wall; I1: Bed frame left… | not run |
| napkin holder | fail · hung-open/storage · H-standin | not run |
| outdoor cabinet | fail · floor-carcase/storage · I13: Back is interior plywood on the ground outdoors; I13: Bottom is … | not run |
| over toilet cabinet | fail · straddle/storage · noun "over toilet cabinet" | not run |
| phone stand | fail · table/table · H-standin | not run |
| plant stand for a bay window | fail · table/table · H-standin | not run |
| porch swing | fail · seat/bench · I1: Back post reaches neither the floor nor a wall; I1: Back slat 1 r… | not run |
| sandbox with a lid | fail · furniture · H-craft, H-standin | not run |
| somewhere to put my shoes by the door | fail · floor-carcase/storage · noun "somewhere to put my shoes" | not run |
| storage cubby 3x3 | fail · floor-carcase/storage · noun "cubby" | not run |
| queen crib with a drawer underneath | fail · floor-carcase/storage · built "Storage unit 36" × 16" × 30"", not the asked object | not run |
| coat bench | fail · seat/bench · I3: cut list has 12 pieces, model 20; I7: Hat shelf spans 45" (limit … | not run |
| step ladder 3 steps | fail · ladder · count "3 steps" steps=3 | not run |
| room divider screen 72 tall 60 wide three panels | fail · closet/storage · stand-in | not run |
| peg rack | fail · hung-open/storage · H-standin | not run |
| drafting table 48 wide 30 deep that tilts | fail · table/table · tilt was not built; this is a fixed table | not run |
| kids playhouse for a 5 year old | fail · floor-carcase/storage · I22: names "House" but built a simple stand-in | not run |
| treehouse | fail · floor-carcase/storage · I22: names "House" but built a simple stand-in | not run |
| quilt rack 36 wide for folded quilts | fail · hung-open/storage · stand-in | not run |
| pot rack to hang over a 36 inch range | fail · hung-open/storage · stand-in | not run |

## Canaries

| Prompt | Old engine | New path |
| --- | --- | --- |
| linen closet 31.5 wide 78 tall 16 deep | canary-pass · floor-carcase/closet · Linen 31 1/2" × 16" × 78" | not run |
| bathroom pocket vanity (original trapezoid, POCKET_DREAM) | canary-pass · floor-carcase · Bathroom pocket vanity | not run |
| Andersen 100 Series 36 by 48 double hung window, frame the rough opening | canary-pass · opening · Andersen 100 Series 36×48 double hung | not run |
| desk 60 inches wide by 30 deep by 29 high with drawers and 24 inch knee space | canary-pass · floor-carcase/desk · Desk 60" × 30" × 29" | not run |
| 3 foot Eiffel Tower from popsicle sticks | canary-pass · eiffel · Eiffel Tower | not run |
| cat tree | canary-pass · figure · Cat tree | not run |
| step stool | canary-pass · custom · Step stool with 2 steps | not run |

## Holdout (gate pass)

| Prompt | Old engine | New path |
| --- | --- | --- |
| 3 drawer dresser | pass · floor-carcase/storage · pass | not run |
| 4 foot bookshelf | pass · floor-carcase/bookcase · pass | not run |
| 60" desk | pass · floor-carcase/desk · pass | not run |
| TV console 55 inch walnut | pass · floor-carcase/media · pass | not run |
| adirondack chair | pass · furniture · pass | not run |
| armoire with doors 36 wide 24 deep 72 tall | pass · floor-carcase/wardrobe · pass | not run |
| bathroom vanity 30 inch | pass · floor-carcase/vanity · pass | not run |
| bookcase 36 wide 72 tall 12 deep | pass · floor-carcase/bookcase · pass | not run |
| bookshelf 36 wide 72 tall out of 1x10 pine | pass · floor-carcase/bookcase · pass | not run |
| bunk bed twin over twin | pass · bunk/storage · pass | not run |
| chest of drawers 30 wide 44 tall 18 deep with 5 drawers | pass · floor-carcase/storage · pass | not run |
| closet 72 wide 96 tall 24 deep | pass · floor-carcase/closet · pass | not run |
| coffee table made from 2x4s | pass · table/table · pass | not run |
| dining table 72 by 36 | pass · table/table · pass | not run |
| dresser 36 wide 34 tall 18 deep with 4 drawers | pass · floor-carcase/storage · pass | not run |
| file cabinet 20 wide 30 tall 24 deep with 1 door and 1 drawer | pass · floor-carcase/storage · pass | not run |
| craft cabinet 30 wide 60 tall 16 deep with 2 doors and 2 drawers | pass · floor-carcase/storage · pass | not run |
| console table 48 long 12 deep | pass · table/table · pass | not run |
| black nightstand | pass · floor-carcase/storage · pass | not run |
| entry shoe rack 24 wide | pass · floor-carcase/storage · pass | not run |

## Mock dry run

See mock-dry-run.json. Those specs were typed by hand.
