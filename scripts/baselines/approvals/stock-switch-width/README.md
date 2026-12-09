# #231: a 1/2" stock switch keeps the width the header states

Approved in principle by Ezra on Nov 1 (rows 705/706). This PR is the width half only.

Rule: on a stock switch at 1/2" or thicker, the right-hand face holds when the 3/4" build is its stated width. The parts that met a side meet it again. A part set a typed 1/16" off a side keeps that 1/16". Height and depth thin in place as before. A 1/4" switch is unchanged: it still goes through the thin-sheet path.

```bash
npx tsx --test src/lib/yard/stockSwitchWidth.test.ts src/lib/yard/restockSpec.test.ts
# mover list: see diff.ts for the commands; pass plywood-1-2-4x8 as dump.ts's 4th argument for the switched run
```
