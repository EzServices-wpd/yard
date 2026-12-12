/**
 * #480 follow-up advisories. A1/A6: a reload mid-learn restores the block with no lookup behind it; it must read as
 * "couldn't learn" (and leave the header button free). A2: the overlay is a status region. A3: header hit areas are
 * 44 px. A4: a new prompt pressed over a learning block hides the old words until the new build lands.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const store: Record<string, string> = {};
(globalThis as { window?: unknown }).window = { setTimeout, clearTimeout, atob, btoa, location: { search: "" } };
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => void (store[k] = v),
  removeItem: (k: string) => void delete store[k],
};
const { runYardPrompt } = await import("../../components/workspace/run-prompt");
const { isLearning, overlaySuperseded } = await import("../../components/workspace/learning-state");
const { useYard, hydrateYard } = await import("./store");
const { saveProject } = await import("./persist");

async function learningBlockOnBench(typed: string) {
  let release!: (v: unknown) => void;
  const held = new Promise((r) => (release = r));
  let reached!: () => void;
  const inLookup = new Promise<void>((r) => (reached = r));
  const ai = { lookupRecipe: async () => (reached(), held), hintSubject: async () => ({ summary: "", subject: "" }), interpretPrompt: async () => ({ ok: false }), briefHousePrompt: async () => ({ ok: false }), proposeRecipeFn: async () => ({ status: "quiet" }) };
  const run = runYardPrompt(typed, { fresh: true, ai: ai as never, boundMs: 2000 });
  await inLookup;
  const block = useYard.getState().project;
  return { block, finish: async () => (release({ ok: false, error: "bad" }), run) };
}

describe("A1/A6: a restored learning block is not a live wait", () => {
  it("hydrate turns the saved \"Yard is learning\" block into the \"couldn't learn\" block", async () => {
    const { block, finish } = await learningBlockOnBench("ukulele wall hanger");
    assert.equal(isLearning(block), true);
    saveProject(block); // what a reload mid-learn finds in storage
    await finish();
    useYard.getState().generate("bookcase");
    assert.equal(isLearning(useYard.getState().project), false);
    saveProject(block);
    hydrateYard(); // the page after the reload
    const p = useYard.getState().project;
    assert.equal(p.displayOnly, true, "still the grey block");
    assert.equal(isLearning(p), false, "no 'Yard is learning' with nothing running");
    assert.match(p.notes[0], /^Yard couldn't learn this yet\./);
    assert.match(p.notes[0], /ukulele wall hanger/);
  });
  it("a saved real build or an engine-owned guess is restored untouched", () => {
    useYard.getState().generate("bookcase 36 wide");
    const built = useYard.getState().project;
    saveProject(built);
    hydrateYard();
    assert.equal(useYard.getState().project.prompt, built.prompt);
    assert.deepEqual(useYard.getState().project.notes, built.notes);
  });
});

describe("A4: a new prompt pressed over the learning block hides its old words", () => {
  it("superseded only while the bar differs AND the bench still holds the block that was pressed over", () => {
    const a = { id: "a" }, b = { id: "b" };
    assert.equal(overlaySuperseded(a, a, true), true);
    assert.equal(overlaySuperseded(b, a, true), false, "the new project landed: its overlay shows");
    assert.equal(overlaySuperseded(a, a, false), false, "bar back on the same words: shown");
    assert.equal(overlaySuperseded(a, null, true), false, "nothing pressed yet");
  });
});

describe("shell wiring: A2, A3, A4", () => {
  const shell = fs.readFileSync("src/components/workspace/shell.tsx", "utf8");
  it("A2: the overlay is a status region", () => {
    assert.match(shell, /<p role="status" data-yard-not-learned=/);
  });
  it("A4: a submit records the project it pressed over, and the overlay checks it", () => {
    assert.match(shell, /setPressedOver\(useYard\.getState\(\)\.project\);/);
    assert.match(shell, /project\.displayOnly && !overlaySuperseded\(project, pressedOver, promptDirty\)/);
  });
  it("A3: Logo, Ideas and More tools all have a 44 px hit area at every width", () => {
    assert.match(shell, /<Link to="\/" className="[^"]*\bmin-h-11\b/);
    assert.match(shell, /<Link to="\/ideas" className="[^"]*\bmin-h-11\b[^"]*sm:inline-flex/);
    const more = shell.slice(shell.indexOf('aria-label="More tools"'), shell.indexOf('<MoreHorizontal'));
    assert.match(more, /\bsize-11\b/);
    assert.doesNotMatch(more, /sm:size-8/);
  });
});
