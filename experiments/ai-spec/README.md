# Parts-spec planner (experiment)

## Plan

The engine already has two plans, and this prototype compiles into them.

- **FittedSpec** (`buildFitted`) is the family plan: carcass, shelves, dividers (`unit.bays`), drawer banks, doors, a table's legs and aprons, stock, and overall size. Templates `bookcase`, `cabinet`, `wall-cabinet`, `closet`, `wardrobe`, `desk`, `table`, `bench`, `vanity`, `media`, and `storage` fill that spec and call `buildFitted` with a canonical prompt so the family builder sees the same counts.
- **Recipe** (`buildRecipe`, `validateRecipe`) is the learned-recipe plan: parts as shares of the overall box. `custom` is compiled here. A box is sides, top, bottom, an optional back, shelves, dividers, and doors. A frame is four legs, a top, and aprons. Shares are computed from the overall size and the stock thickness. The model does not emit a length.
- **YardSpec** in `spec.ts` is a reading of a finished build, not an input plan, so it is not the compile target.

Checks that go back to the model: schema errors, `validateRecipe`, overall size, shelf/divider/door/drawer/leg counts, empty cut list or Buy, zero cuts, and invariants I1, I7, and I13. I37 and other notes do not block or trigger a repair. Step-writer misses (I3, I6) are recorded and not sent back. A repair includes the previous spec and does not ask the model to decline. Three repairs. `--hybrid` then serves `generateFromPrompt` on a decline, a failed check, or an uncovered ask. If the engine already passes the gate, the hybrid serves that build and does not call the model.

Moves added in round 2: a mid-support under a wide top or shelf, legs under a box, hooks and a rail on a wall board, slatted backs, a hinged lid, and outdoor framing lumber instead of interior plywood. Typed 2x4, 1x10, and 1/2 inch plywood are read from the prompt. False, 0, and null on an optional feature mean none.

Files: `src/lib/yard/aiSpec/{schema,compile,check,plan}.ts`, `scripts/ai-spec-bakeoff.ts`, `scripts/ai-spec.test.ts`. Nothing in the live prompt path imports them.

An LLM writes a small parts spec. Yard's existing engine checks it, places the parts, nests, prices, and writes the steps. This does not run on the live prompt path.

`generateFromPrompt` is unchanged. Nothing in the app imports `src/lib/yard/aiSpec`. The planner stays off unless `YARD_AI_SPEC=1`.

## What the spec compiles into

- A named template (`bookcase`, `cabinet`, `desk`, `table`, …) becomes a `FittedSpec` and goes through `buildFitted`.
- `custom` becomes a `Recipe` of box shares computed from the overall size and the stock thickness, then `buildRecipe` and `validateRecipe`.

The model picks the template, the size, the stock, the joinery, and the counts. It does not emit part lengths.

Failures from `validateRecipe`, the honesty size check, and invariants I1, I7, and I13 go back to the model. I37 does not. It gets three repairs. `--hybrid` falls back to today's engine instead of returning a decline.

## Run

```bash
YARD_AI_SPEC=1 npx tsx scripts/ai-spec-bakeoff.ts --hybrid
```

The run stops at $9 of model spend. `results.json` stores each row's spec, parts, and Buy list. `RESULTS.md` is computed from those rows.

`scripts/ai-spec-gate.ts` grades the hybrid on the eval corpus with the repo's grader. The model runs only on rows the engine does not already pass, six at a time, and stops at `YARD_AI_SPEND_CAP` dollars. `--ai-only --sample N --seed S` samples passing rows instead. An AI build is served only when its grade is at least the engine's and a judge call says the parts are the asked object.

Needs the xAI key. The call goes through `xaiFetch` in `src/lib/ai/xai.server.ts` (model `grok-4.5`, JSON object). A missing key, or HTTP 401 or 402, stops the model calls. No mock numbers are written into `results.json` as if they were model output.

`scripts/ai-spec.test.ts` runs the compiler and the repair loop on recorded JSON. That file is the dry run. It does not call xAI.
