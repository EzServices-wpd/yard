/**
 * Fail fast: words no build can start from (keyboard mash, a placeholder with no noun) show "Nothing built" at once
 * and never reach the recipe lookup. Real, vague-but-buildable words are untouched.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

(globalThis as { window?: unknown }).window = { setTimeout, clearTimeout, atob, btoa, location: { search: "" } };
const { runYardPrompt } = await import("../../components/workspace/run-prompt");
const { unreadablePrompt, UNREADABLE_NOTE } = await import("../../components/workspace/unreadable-prompt");
const { useYard } = await import("./store");

async function run(prompt: string) {
  const calls: string[] = [];
  const ai = {
    lookupRecipe: async () => (calls.push("lookupRecipe"), { ok: false, error: "not available" }),
    hintSubject: async () => (calls.push("hint"), { summary: "", subject: "" }),
    interpretPrompt: async () => (calls.push("interpret"), { ok: false }),
    briefHousePrompt: async () => (calls.push("briefHouse"), { ok: false }),
    proposeRecipeFn: async () => ({ status: "quiet" }),
  };
  await runYardPrompt(prompt, { fresh: true, ai: ai as never, boundMs: 500 });
  return { calls, project: useYard.getState().project, busy: useYard.getState().grokBusy };
}

describe("unreadable prompts fail fast", () => {
  for (const [typed, kind] of [
    ["asdf qwer", "mash"], ["ASDFGH", "mash"], ["qwertyuiop", "mash"], ["zzzz", "mash"], ["hjkl 36 wide", "mash"], // synonyms of one class: mash
    ["something cool", "vague"], ["anything", "vague"], ["make me something", "vague"], ["bcdfg", "mash"],
  ] as const) {
    it(`"${typed}" is ${kind}: nothing built, no lookup`, async () => {
      assert.equal(unreadablePrompt(typed), kind);
      const r = await run(typed);
      assert.deepEqual(r.calls, [], "no AI call, so no wait");
      assert.equal(r.project.refused, UNREADABLE_NOTE[kind]);
      assert.equal(r.project.panels.length, 0);
      assert.equal(r.project.name.toLowerCase(), typed.toLowerCase());
    });
  }
  // Near misses: a mash word or a placeholder next to a real noun still builds or still learns.
  for (const typed of ["small shelf", "qwerty keyboard tray", "property line fence", "wet bar", "something to hold my yarn", "something nice for my plants"]) {
    it(`"${typed}" is not gated`, () => assert.equal(unreadablePrompt(typed), null));
  }
  // Critic 2 #470 r1: a vowel-less acronym is a real thing to store, not mash ("something for my DVDs" learned on release).
  for (const typed of ["something for my DVDs", "dvds", "something for my dslr", "something for my hdtv", "something nice for my SSDs", "somewhere for my dslrs"]) {
    it(`"${typed}" is not gated`, () => assert.equal(unreadablePrompt(typed), null));
  }
  it('"something for my DVDs" still goes to the lookup', async () => {
    const r = await run("something for my DVDs");
    assert.deepEqual(r.calls, ["lookupRecipe"]);
    assert.equal(r.project.refused, undefined);
  });
  // A purpose noun is something to build from: it still goes to the learner, as before.
  it('"something nice for my plants" still goes to the lookup', async () => {
    assert.equal(unreadablePrompt("something nice for my plants"), null);
    const r = await run("something nice for my plants");
    assert.deepEqual(r.calls, ["lookupRecipe"]);
    assert.equal(r.project.refused, undefined);
  });
  it("small shelf still builds", async () => {
    const r = await run("small shelf");
    assert.equal(r.project.refused, undefined);
    assert.ok(r.project.panels.length > 0);
  });
  it("an unseen real noun still goes to the lookup", async () => {
    const r = await run("ukulele wall hanger");
    assert.deepEqual(r.calls, ["lookupRecipe"]);
  });
});
