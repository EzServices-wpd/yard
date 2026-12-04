/**
 * A step names only parts already placed, in the maker's words.
 *   npx tsx --test src/lib/yard/placedPublish.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { supportPromptSet } from "../../../scripts/support-order-prompts.ts";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { countPlural } from "./shopPlural.ts";
import { bareLetterLabels, mentionedFamilies, sharedNames, spokenNames, unplacedFamilies } from "./placedPublish.ts";

describe("part words", () => {
  it("synonym: shelves names the shelf", () => {
    assert.ok(mentionedFamilies("Set the shelves on the pins.").includes("shelf"));
  });

  it("near-miss: a back edge and top-to-top do not name the Back or the Top", () => {
    assert.deepEqual(mentionedFamilies("Line the back edge up with the marks."), []);
    assert.ok(!mentionedFamilies("That is 9 inches apart, measured top to top.").includes("top"));
  });

  it("near-miss: the article before a lowercase word is not a plate letter", () => {
    assert.deepEqual(bareLetterLabels("A short jack drops the header."), []);
    assert.deepEqual(bareLetterLabels("Mark A, B, C on the first of each size."), []);
    assert.ok(bareLetterLabels("attach the B, E and G Aprons to the Legs").length > 0);
  });
});

describe("published steps", () => {
  it("sloped bookcase: the back is nailed onto the standing case", () => {
    const plan = buildPlan(generateFromPrompt("bookcase under the stairs 48 wide"));
    const text = plan.instructions.map((s) => s.description).join("\n");
    assert.equal((text.match(/flat on the bench, square to the marks: the base/g) ?? []).length, 0);
    const back = plan.instructions.find((s) => /sloped top and back/i.test(s.title));
    assert.ok(back);
    assert.match(back!.description, /nail the Sloped back on/);
    assert.doesNotMatch(back!.description, /the base the next parts fasten to/);
  });

  it("step stool: user-facing names, and the leg step says to stand the legs", () => {
    const stool = generateFromPrompt("step stool 2 steps");
    const plan = buildPlan(stool);
    const text = plan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
    // Front and back legs are different lengths: "both C legs" keeps the letter that says which two.
    assert.equal(bareLetterLabels(text, undefined, sharedNames(stool)).length, 0);
    assert.doesNotMatch(text, /\bStep\s+\d+\b/);
    assert.doesNotMatch(text, /\bE tops\b/);
    const legs = plan.instructions.find((s) => s.title === "Stand the legs");
    assert.match(legs?.description ?? "", /Stand the legs/);
    assert.match(legs?.description ?? "", /plumb/);
    assert.match(text, /lower back rail/);
    assert.match(text, /treads/);
  });

  it("popsicle dog: one body and four legs, not the stick tally", () => {
    const plan = buildPlan(generateFromPrompt("popsicle dog"));
    const text = plan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
    assert.doesNotMatch(text, /142 bodies/);
    assert.doesNotMatch(text, /36 legs/);
    assert.match(text, /Stand the 4 legs/);
    assert.match(text, /1 body/);
    assert.match(text, /Set the body on the 4 legs/);
  });

  it("a shoe rack does not screw into the back before the back is on", () => {
    const plan = buildPlan(generateFromPrompt('shoe rack 36x18x12'));
    const back = plan.instructions.findIndex((s) => /back of the box/.test(s.title));
    assert.ok(back > 0);
    const early = plan.instructions.slice(0, back).map((s) => s.description).join("\n");
    assert.doesNotMatch(early, /into (?:the )?back\b/i);
    assert.deepEqual(unplacedFamilies(generateFromPrompt('shoe rack 36x18x12'), plan.instructions), []);
  });

  it("every corpus build: no bare letter label, no part named before it is placed", { timeout: 300_000 }, () => {
    const bad: string[] = [];
    const prompts = supportPromptSet();
    assert.ok(prompts.length > 1000);
    for (const prompt of prompts) {
      let project;
      try {
        project = generateFromPrompt(prompt);
      } catch {
        continue;
      }
      let plan;
      try {
        plan = buildPlan(project);
      } catch {
        continue;
      }
      for (const step of plan.instructions) {
        const letters = bareLetterLabels(`${step.title} ${step.description ?? ""}`, spokenNames(project), sharedNames(project));
        if (letters.length) bad.push(`${prompt} — ${step.title} letter ${letters[0]}`);
      }
      for (const fault of unplacedFamilies(project, plan.instructions)) bad.push(`${prompt} — ${fault}`);
      for (const part of project.shape?.parts ?? []) {
        const seen = project.instances.filter((i) => (i.role ?? "member") === part.name).length;
        if (!(seen > part.count)) continue;
        const phrase = `${seen} ${countPlural(part.name, seen)}`;
        const text = plan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
        if (text.includes(phrase)) bad.push(`${prompt} — counts ${phrase}`);
      }
    }
    assert.deepEqual(bad, []);
  });
});
