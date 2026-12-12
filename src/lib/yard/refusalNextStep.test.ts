/**
 * A build that is refused or too small to use never exits as "nothing built" at $0 with empty notes.
 * The note says why, and names the smallest usable size on each offending axis. Near-miss builds that
 * are already usable (a shallow spice rack, a stick box, a jewelry box, a 16 3/4" closet) stay builds.
 */
import { it } from "node:test";
import assert from "node:assert/strict";
import { generateFromPrompt } from "./promptMain";
import { buildPlan } from "./report";
import { headerTitle } from "./pdf";

const cost = (q: string) => {
  const p = generateFromPrompt(q);
  return { p, usd: buildPlan(p).totals.estCostUsd, pieces: buildPlan(p).totals.pieces };
};

const MIN = /needs at least [\d /]+"(?: wide| deep| tall|,| and)/;

function refusedWithNextStep(q: string, mins: string[]) {
  const { p, usd, pieces } = cost(q);
  const note = (p.notes ?? []).join("\n");
  assert.equal(headerTitle(p), `${p.name} · nothing built`, q);
  assert.equal(pieces, 0, q);
  assert.equal(usd, 0, q);
  assert.ok(p.refused, `${q} names a reason`);
  assert.ok(note.length > 0, `${q} notes are empty`);
  assert.match(note, MIN, note);
  assert.match(note, /Nothing is built at/, note);
  assert.ok(note.includes(p.refused), `${q} note is the refusal`);
  for (const m of mins) assert.ok(note.includes(m), `${q}: ${note} names ${m}`);
}

it("a too-small carcass refuses with why and the usable size, in the notes", () => {
  refusedWithNextStep("cabinet 1 inch wide 2 inches tall", [`5 1/4" wide`, `5 1/4" tall`]);
  refusedWithNextStep("bookcase 2 inches wide", [`2 1/2" wide`]);
  refusedWithNextStep("bookshelf 2 inches wide", [`2 1/2" wide`]);
  refusedWithNextStep("shelf 1 inch wide", [`2 1/2" wide`]);
  refusedWithNextStep("dresser 3x3x3", [`5 1/4" wide`, `3 1/2" deep`, `5 1/4" tall`]);
  refusedWithNextStep("nightstand 3 inches wide 3 inches deep 3 inches tall", [`5 1/4" wide`, `3 1/2" deep`, `5 1/4" tall`]);
  refusedWithNextStep("vanity 4 inches wide 5 inches tall", [`5 1/4" wide`, `5 1/4" tall`]);
});

it("the sizes the note names are the nearest ones that build", () => {
  for (const q of [
    "cabinet 5 1/4 inch wide 5 1/4 inches tall",
    "bookcase 2 1/2 wide",
    "bookshelf 2 1/2 wide",
    "shelf 2 1/2 wide",
    "dresser 5 1/4 wide 3 1/2 deep 5 1/4 tall",
    "vanity 5 1/4 inches wide 5 1/4 inches tall",
  ]) {
    const { p, pieces } = cost(q);
    assert.ok(!p.refused && pieces > 0, `${q}: ${p.refused ?? p.cardNote}`);
  }
});

it("a refusal that is not a storage carcass still puts the reason and the next step in the notes", () => {
  for (const q of ["table 1/2 tall", "stool 1 wide", "abacus 1/2 tall", "dollhouse 3 wide"]) {
    const { p } = cost(q);
    const note = (p.notes ?? []).join("\n");
    assert.ok(p.refused, q);
    assert.ok(note.includes(p.refused), `${q} notes: ${note}`);
    assert.match(note, /Nothing is built/, note);
    assert.match(note, /needs at least|Type /, note);
  }
});

it("near-miss small builds are not refused", () => {
  for (const q of ['spice rack 12x4x18', "small box 8x6x4", "jewelry box 10x6x4", "closet 16.75 deep", "shelf 4 wide", "bookcase 2 1/2 wide", "console table 48 long 11 deep 29 tall", "bookshelf 3 across 4 high with 2 drawers", "shelf 3.625 wide 24 tall 3.625 deep", "keepsake box 5x3x4", "planter 5x3x5", "toy box 4x3x4"]) {
    const { p, pieces, usd } = cost(q);
    assert.ok(!p.refused && pieces > 0 && usd > 0, `${q} refused or empty: ${p.refused ?? ""} pieces=${pieces}`);
    assert.ok((p.notes ?? []).length > 0, q);
  }
});
