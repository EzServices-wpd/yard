import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt, ignoredTypedWords } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { namedLumberFromPrompt, negatedSpeciesWords, speciesOfSheetPhrase } from "./namedLumberSpecies.ts";

/**
 * A species the prompt rules out is never read, titled or bought, however the no is said:
 * "don't use", "never use", "without any", "instead of", "not made of", "is not wanted", a list ("no birch or pine plywood"),
 * a bare species ("no walnut", "no pine boards"), and a typed noun that echoes the words ("no birch plywood cabinet").
 * A negation that sits on something else ("no doors in birch plywood") still lets the later species through.
 */
function built(prompt: string) {
  const project = generateFromPrompt(prompt);
  const plan = buildPlan(project);
  const buy = plan.bom.map((b) => `${b.name} ${b.offers?.find((o) => o.best)?.title ?? b.offers?.[0]?.title ?? ""}`).join("\n");
  const blob = [project.name, ...(project.notes ?? []), ...plan.bom.map((b) => `${b.name} ${b.notes ?? ""}`), buy].join("\n");
  const sum = Math.round(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0) * 100) / 100;
  return { project, plan, buy, blob, sum };
}
const word = (s: string) => new RegExp("\\b" + s + "\\b", "i");

describe("a ruled-out species is not read, titled or bought", () => {
  for (const host of ["bookcase 36x12x72", "cabinet 36x24x36", "wardrobe 36x22x72"]) {
    for (const [lead, species] of [
      ["don't use birch plywood", "birch"],
      ["do not use pine plywood", "pine"],
      ["never use oak plywood", "oak"],
      ["without any maple plywood", "maple"],
      ["instead of birch plywood", "birch"],
      ["not made of pine plywood", "pine"],
      ["I don't want oak plywood", "oak"],
      ["no birch, plywood only", "birch"],
      ["no pine boards, use plywood", "pine"],
      ["without oak lumber", "oak"],
      ["no walnut", "walnut"],
      ["avoid maple wood", "maple"],
    ] as const) {
      it(`${host} ${lead} is not ${species}`, () => {
        const prompt = `${host} ${lead}`;
        const { project, buy, blob, plan, sum } = built(prompt);
        assert.notEqual(namedLumberFromPrompt(prompt)?.id, species);
        assert.deepEqual(speciesOfSheetPhrase(prompt).map((s) => s.id), []);
        assert.doesNotMatch(project.name, word(species));
        assert.doesNotMatch(buy, word(species));
        assert.doesNotMatch(blob, new RegExp("instead of the " + species + " plywood", "i"));
        assert.equal(Math.round(plan.totals.estCostUsd * 100) / 100, sum);
      });
    }
  }

  it("a list is ruled out as a list", () => {
    for (const prompt of ["bookcase 36x12x72 no birch or pine plywood", "bookcase 36x12x72 without birch plywood or pine plywood", "bookcase 36x12x72 no birch and oak plywood", "bookcase 36x12x72 not birch, or oak plywood"]) {
      const { project, buy } = built(prompt);
      assert.deepEqual(speciesOfSheetPhrase(prompt).map((s) => s.id), [], prompt);
      assert.doesNotMatch(project.name, /birch|pine|oak/i, prompt);
      assert.doesNotMatch(buy, /birch|pine|oak/i, prompt);
    }
  });

  it("a typed noun that echoes the words does not title the ruled-out species", () => {
    for (const prompt of ["no birch plywood cabinet 36x24x36", "no pine plywood storage cabinet 30x18x60", "cabinet 36x24x36 don't use oak plywood"]) {
      const { project } = built(prompt);
      assert.doesNotMatch(project.name, /birch|pine|oak/i, prompt);
      assert.match(project.name, /cabinet/i, prompt);
    }
  });

  it("the words a negation reaches are reported as typed", () => {
    assert.deepEqual(negatedSpeciesWords("bookcase no birch or pine plywood"), ["birch", "pine"]);
    assert.deepEqual(negatedSpeciesWords("pine plywood bookcase, not birch"), ["birch"]);
    assert.deepEqual(negatedSpeciesWords("bookcase with no doors in birch plywood"), []);
  });
});

describe("a negation that does not reach the species leaves it asked", () => {
  it("the species after the negation stays", () => {
    for (const [prompt, species] of [
      ["bookcase 36x12x72 no birch, use pine plywood", "pine"],
      ["bookcase 36x12x72 no birch, oak plywood", "oak"],
      ["bookcase 36x12x72 not pine, cedar", "cedar"],
      ["bookcase 36x12x72 instead of birch plywood, use pine plywood", "pine"],
      ["bookcase 36x12x72 pine plywood instead of birch plywood", "pine"],
      ["bookcase 36x12x72 pine plywood, no birch plywood", "pine"],
      ["bookcase 36x12x72 with no doors in birch plywood", "birch"],
      ["cabinet 36x24x36 without a back in oak plywood", "oak"],
      ["bookcase 36x12x72 without doors in pine plywood", "pine"],
      ["cedar chest 48x20x20, not painted", "cedar"],
      ["walnut desk 48x24x30 without keyboard tray", "walnut"],
    ] as const) {
      const { project, blob } = built(prompt);
      assert.match(`${project.name}\n${blob}`, word(species), prompt);
      assert.equal(namedLumberFromPrompt(prompt)?.id ?? speciesOfSheetPhrase(prompt)[0]?.id, species, prompt);
    }
  });
});

describe("a ruled-out species is a read word, not an ignored one", () => {
  it("the live path does not hand it to the learner as a word the build left out", () => {
    for (const prompt of ["no birch plywood desk 48x24x30", "no birch plywood table 60x30x30", "no birch plywood bench 48x16x18", "desk 48x24x30 don't use birch plywood"]) {
      assert.deepEqual(ignoredTypedWords(generateFromPrompt(prompt), prompt), [], prompt);
    }
  });
});
