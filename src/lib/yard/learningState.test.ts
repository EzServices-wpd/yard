/**
 * The learner wait is its own state: while the lookup is held, the bench carries the "Yard is learning" block, and
 * the pending flag (lamp, Building pill, 0-parts dock) is off, even on a first ?q= run that is not ready yet.
 * Everything that is not the learner wait keeps today's pending rule and STALL_MS.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

(globalThis as { window?: unknown }).window = { setTimeout, clearTimeout, atob, btoa, location: { search: "" } };
const { runYardPrompt } = await import("../../components/workspace/run-prompt");
const { isLearning, workspacePending } = await import("../../components/workspace/learning-state");
const { useYard } = await import("./store");

/** Runs `typed` with a lookup that is held; returns what the bench shows while it is held, then finishes the run. */
async function whileHeld(typed: string) {
  let release!: (v: unknown) => void;
  const held = new Promise((r) => (release = r));
  let reached!: () => void;
  const inLookup = new Promise<void>((r) => (reached = r));
  const ai = {
    lookupRecipe: async () => (reached(), held),
    hintSubject: async () => ({ summary: "", subject: "" }),
    interpretPrompt: async () => ({ ok: false }),
    briefHousePrompt: async () => ({ ok: false }),
    proposeRecipeFn: async () => ({ status: "quiet" }),
  };
  const run = runYardPrompt(typed, { fresh: true, ai: ai as never, boundMs: 2000 });
  const calledLookup = await Promise.race([inLookup.then(() => true), new Promise((r) => setTimeout(() => r(false), 500))]);
  const s = useYard.getState();
  const seen = { calledLookup, learning: isLearning(s.project), name: s.project.name, note: s.project.notes?.[0], busy: s.building || s.grokBusy };
  release({ ok: false, error: "bad" });
  await run;
  return seen;
}
// What shell.tsx passes on a first ?q= load: the run has not resolved, so `ready` is false.
const pendingFirstQ = (busy: boolean, learning: boolean) => workspacePending({ building: busy, grokBusy: busy, initialPrompt: "x", ready: false, learning });

describe("learner wait: show learning, not Building", () => {
  // Words that stay on the learner after the unreadable guard: nonsense that looks like words, a purpose only, an unseen noun.
  for (const typed of ["flurbleglarp", "hello", "something nice for my plants", "ukulele wall hanger", "something for my DVDs"]) {
    it(`"${typed}": block + note while the lookup is held; not pending on ?q=`, async () => {
      const r = await whileHeld(typed);
      assert.equal(r.calledLookup, true, "still asks the learner (no behaviour change)");
      assert.equal(r.learning, true);
      assert.match(r.note ?? "", /^Yard is learning the /);
      assert.equal(r.busy, true, "the store is still busy: the 22 s timer and the lookup are untouched");
      assert.equal(pendingFirstQ(r.busy, r.learning), false, "no lamp, no Building pill, no 0-parts dock");
    });
  }
  it("a held lookup on a first ?q= load (not ready) is not pending once the block is up, and was pending before", () => {
    assert.equal(pendingFirstQ(true, false), true, "before the block: the lamp, as today");
    assert.equal(pendingFirstQ(false, false), true, "a first ?q= run that has not resolved is pending, as today");
    assert.equal(pendingFirstQ(true, true), false);
    assert.equal(pendingFirstQ(false, true), false);
  });
  it("the prompt bar rule is unchanged for every non-learning wait", () => {
    for (const [building, grokBusy, want] of [[true, false, true], [false, true, true], [false, false, false]] as const) {
      assert.equal(workspacePending({ building, grokBusy, ready: true, learning: false }), want);
    }
  });
});

describe("near-misses: a real build keeps the Building lamp", () => {
  for (const typed of ["small shelf", "bookcase", "toy chest"]) {
    it(`"${typed}" is not learning`, async () => {
      await runYardPrompt(typed, { fresh: true, ai: { lookupRecipe: async () => ({ ok: false, error: "bad" }), hintSubject: async () => ({ summary: "", subject: "" }), interpretPrompt: async () => ({ ok: false }), briefHousePrompt: async () => ({ ok: false }), proposeRecipeFn: async () => ({ status: "quiet" }) } as never });
      assert.equal(isLearning(useYard.getState().project), false);
    });
  }
  it("the unreadable guard still wins: mash and placeholders are Nothing built, never learning", async () => {
    for (const typed of ["asdf qwer", "something cool"]) {
      const r = await whileHeld(typed);
      assert.equal(r.calledLookup, false);
      assert.equal(r.learning, false);
      assert.ok(useYard.getState().project.refused);
    }
  });
  it("a refused or empty project is not learning", () => {
    assert.equal(isLearning({ displayOnly: false, notes: ["Yard is learning the x"] }), false);
    assert.equal(isLearning({ displayOnly: true, notes: ["Yard couldn't learn this yet."] }), false);
    assert.equal(isLearning({ displayOnly: true, notes: [] }), false);
  });
});

describe("shell wiring", () => {
  const shell = fs.readFileSync("src/components/workspace/shell.tsx", "utf8");
  it("STALL_MS stays 45 s and pending comes from workspacePending", () => {
    assert.match(shell, /export const STALL_MS = 45_000;/);
    assert.match(shell, /const pending = workspacePending\(\{ building, grokBusy, initialPrompt, ready, learning \}\);/);
    assert.match(shell, /if \(learning\) setReady\(true\);/);
  });
  it("the main button stays busy while learning the same words: no Build press that restarts the lookup", () => {
    assert.match(shell, /<MorphButton\s+pending=\{pending \|\| \(learning && !promptDirty\)\}/);
  });
  it("the lamp rule is untouched, and the canvas reads the same learning flag", () => {
    assert.match(shell, /const lampOn = pending && !stalled && \(building \|\| !priced\);/);
    assert.match(fs.readFileSync("src/components/workspace/canvas.tsx", "utf8"), /const pending = \(building \|\| grokBusy\) && !isLearning\(project\);/);
  });
});
