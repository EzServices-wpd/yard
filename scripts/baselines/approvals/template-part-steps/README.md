# Template steps name only parts on the cut list (row 840)

Not a CI gate. The grader reruns the class test and the mover diff.

Rule: a class template step that installs a list of parts (the nightstand's shelf, the island's middle shelf, the
lid chest's main box) is written only when the build has those parts. The template used to print a stand-in name
("Shelf.", "Middle shelf.", "Sides, back, front, and bottom.") and tell the builder to fit a part the cut list does
not have. The nightstand's "One drawer over an open shelf — not a mini dresser." line is kept only when the build is
one drawer with a shelf.

```bash
npx tsx --test src/lib/yard/templatePartSteps.test.ts
# mover list, see diff.ts for the four commands
```

`movers.md` lists the 21 corpus prompts that moved against release `819a4eb863ee322969e6ff2fc5d9f71c6af4d18f`.
