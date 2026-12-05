/**
 * A warning and the note beside it name the same final inches.
 * A side-clearance warning is not followed by a depth note that says the unit stays in the hole.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { spanFindings, spanWarningNote } from "./spanCheck.ts";
import type { YardProject } from "./types.ts";

function blob(p: YardProject): string {
  const plan = buildPlan(p);
  const steps = plan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  const issues = plan.feasibility.issues.map((i) => `${i.severity}: ${i.message}`).join("\n");
  return [...(p.notes ?? []), steps, issues, spanWarningNote(p) ?? ""].join("\n");
}

/** Opposite claims about the same fit: a collision and "stays in the hole", or a depth blamed two ways. */
function fitClash(notes: string[]): string | null {
  const text = notes.join("\n");
  if (/meets a side wall|collides with a side wall/i.test(text) && /stays in the hole/i.test(text)) return "collision and stays in the hole";
  for (let i = 0; i < notes.length - 1; i++) {
    const a = notes[i];
    const b = notes[i + 1];
    if (/^CRITICAL:|meets a side wall/i.test(a) && /stays in the hole|comes out/i.test(b) && /at this depth/i.test(a)) return "depth warning vs depth note";
  }
  return null;
}

describe("warnings and notes share the final size", () => {
  it("a pocket vanity that meets the wall says so once, in the final clearances", () => {
    // Synonym of the pocket vanity, and the size that used to warn about depth then say the depth fits.
    for (const q of ["bathroom vanity with pocket door 36 wide", "bathroom pocket vanity 36 wide 21 deep", "pocket vanity 36 wide"]) {
      const p = generateFromPrompt(q);
      const notes = p.notes ?? [];
      assert.equal(fitClash(notes), null, q);
      assert.doesNotMatch(notes.join("\n"), /CRITICAL: the unit collides/, q);
      assert.doesNotMatch(blob(p), /at this depth/i, q);
      const hit = notes[0];
      assert.match(hit, /left clearance 0" · right clearance 0"/, q);
      assert.match(notes.join("\n"), /left clearance 0" · right clearance 0" · opening/, q);
      assert.equal(p.pocket?.unit.width, 36, q);
      // The depth the note names is the depth that was built.
      const out = hit.match(/comes out ([^"]+)"/);
      if (out) {
        assert.match(notes.join("\n"), new RegExp(`× ${out[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}" out`), q);
      }
    }
  });

  it("near-miss: a pocket with a quarter inch at each side keeps the depth clamp and does not claim a collision", () => {
    const deep = generateFromPrompt("pocket vanity 30 deep");
    const notes = (deep.notes ?? []).join("\n");
    assert.match(notes, /comes out 29 1\/4", so it stays in the hole/);
    assert.doesNotMatch(notes, /meets a side wall|CRITICAL/);
    assert.match(notes, /left clearance 1\/4" · right clearance 1\/4"/);
    // The bare pocket, and a vanity that is not a pocket, never grow that sentence.
    assert.doesNotMatch((generateFromPrompt("pocket vanity").notes ?? []).join("\n"), /meets a side wall|CRITICAL/);
    assert.doesNotMatch((generateFromPrompt("bathroom vanity 36 wide").notes ?? []).join("\n"), /meets a side wall/);
  });

  it("cabinets, closets, shelves and desks that warn use the span the parts actually have", () => {
    const prompts = [
      "base cabinet 48 wide",
      "closet 80 wide 96 tall",
      "floating shelves 54 wide",
      "corner desk 72 wide",
      "shelf 72 long",
    ];
    for (const q of prompts) {
      const p = generateFromPrompt(q);
      const findings = spanFindings(p);
      const note = spanWarningNote(p);
      const said = (p.notes ?? []).join("\n");
      assert.equal(fitClash(p.notes ?? []), null, q);
      assert.ok(findings.length || /long span|long reach/i.test(said), `${q} emits a span warning`);
      if (note) {
        const n = Number(note.match(/spans (\d+)/)?.[1]);
        assert.ok(findings.some((f) => Math.round(f.span) === n), `${q} warning ${n} is not a final span`);
      }
      const capped = said.match(/every (?:shelf )?span is ([^"]+)" or less/);
      if (capped && findings.length) {
        const limit = findings[0].allow;
        for (const f of findings) assert.ok(f.span <= limit * 1.02 + 0.05, `${q} still warns ${f.span} over ${limit} beside a finished-span note`);
      }
    }
  });
});
