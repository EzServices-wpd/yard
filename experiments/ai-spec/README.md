# Parts-spec planner (experiment)

## Plan

The engine already has two plans, and this prototype compiles into them.

- **FittedSpec** (`buildFitted`) is the family plan: carcass, shelves, dividers (`unit.bays`), drawer banks, doors, a table's legs and aprons, stock, and overall size. Templates `bookcase`, `cabinet`, `wall-cabinet`, `closet`, `wardrobe`, `desk`, `table`, `bench`, `vanity`, `media`, and `storage` fill that spec and call `buildFitted` with a canonical prompt so the family builder sees the same counts.
- **Recipe** (`buildRecipe`, `validateRecipe`) is the learned-recipe plan: parts as shares of the overall box. `custom` is compiled here. A box is sides, top, bottom, an optional back, shelves, dividers, and doors. A frame is four legs, a top, and aprons. Shares are computed from the overall size and the stock thickness. The model does not emit a length.
- **YardSpec** in `spec.ts` is a reading of a finished build, not an input plan, so it is not the compile target.

Checks that go back to the model: schema errors, `validateRecipe`, overall size, shelf/divider/door/drawer/leg counts, empty cut list or Buy, zero cuts, and invariants I1, I7, I13, I37. Step-writer misses (I3, I6) are recorded and not sent back. Three repairs. After that, "can't build that, closest is X", and no project.

Files: `src/lib/yard/aiSpec/{schema,compile,check,plan}.ts`, `scripts/ai-spec-bakeoff.ts`, `scripts/ai-spec.test.ts`. Nothing in the live prompt path imports them.

An LLM writes a small parts spec. Yard's existing engine checks it, places the parts, nests, prices, and writes the steps. This does not run on the live prompt path.

`generateFromPrompt` is unchanged. Nothing in the app imports `src/lib/yard/aiSpec`. The planner stays off unless `YARD_AI_SPEC=1`.

## What the spec compiles into

- A named template (`bookcase`, `cabinet`, `desk`, `table`, …) becomes a `FittedSpec` and goes through `buildFitted`.
- `custom` becomes a `Recipe` of box shares computed from the overall size and the stock thickness, then `buildRecipe` and `validateRecipe`.

The model picks the template, the size, the stock, the joinery, and the counts. It does not emit part lengths.

Failures from `validateRecipe`, the honesty size check, and invariants I1, I7, I13, and I37 go back to the model. It gets three repairs. If it still fails, the result is "can't build that, closest is X" and no project.

## Run

```bash
YARD_AI_SPEC=1 npx tsx scripts/ai-spec-bakeoff.ts
```

Needs `XAI_API_KEY`. The call goes through `xaiFetch` in `src/lib/ai/xai.server.ts` (model `grok-4.5`, JSON object). A missing key, or HTTP 401 or 402, stops the bakeoff. No mock numbers are written into `results.json` as if they were model output.

`scripts/ai-spec.test.ts` runs the compiler and the repair loop on recorded JSON. That file is the dry run. It does not call xAI.
