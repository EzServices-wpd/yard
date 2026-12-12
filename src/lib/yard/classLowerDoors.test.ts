/**
 * A door place with no drawers ("a door on the bottom", "lower doors", "2 bottom doors",
 * "doors at the bottom", "doors on top") closes only that zone. The rest of a tall
 * bookcase or cabinet stays open shelves. A place-less "2 doors" stays full height.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { i31 } from "./invariants.ts";
import { hiddenOverlaps } from "./solids.ts";
import { doorHingeCount } from "./hingedLeaf.ts";
import { inchFrac } from "./inchText.ts";
import type { Panel, YardProject } from "./types.ts";

const doors = (p: YardProject) => p.panels.filter((x) => x.type === "door");
const shelves = (p: YardProject) => p.panels.filter((x) => x.type === "shelf");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function honest(q: string, p: YardProject) {
  assert.equal(p.refused, undefined, q);
  const plan = buildPlan(p);
  assert.deepEqual(i31(p, q, plan).map((v) => v.msg), [], q);
  assert.deepEqual(hiddenOverlaps(p), [], q);
  return plan;
}

function agree(q: string, p: YardProject, leaf: Panel) {
  const plan = buildPlan(p);
  const text = plan.instructions.map((s) => `${s.title} ${s.description}`).join("\n");
  assert.match(text, new RegExp(esc(inchFrac(leaf.size.height))), `${q} steps name the door`);
  assert.match(text, new RegExp(esc(inchFrac(leaf.size.height / 2))), `${q} pull is half the door`);
  const cut = plan.cutList.find((c) => /door/i.test(c.name) && (Math.abs(c.lengthIn - leaf.size.height) < 0.02 || Math.abs(c.widthIn - leaf.size.height) < 0.02));
  assert.ok(cut, `${q} cut list has the door height`);
  const hinges = plan.bom.find((b) => /concealed cabinet hinges/i.test(b.name));
  const pulls = plan.bom.find((b) => /pull/i.test(b.name));
  const leaves = doors(p);
  const hingeN = leaves.reduce((n, d) => n + doorHingeCount(d), 0);
  assert.match(hinges?.notes ?? "", new RegExp(`${hingeN} hinges`), `${q} hinge buy ${(hinges?.notes ?? "").slice(0, 80)}`);
  assert.equal(pulls?.quantity, leaves.length, `${q} one pull per door`);
  assert.ok(!(p.notes ?? []).some((n) => /full-height/.test(n)), `${q} ${(p.notes ?? []).join(" | ")}`);
  assert.ok(!(p.notes ?? []).some((n) => /^You asked for/.test(n)), `${q} ${(p.notes ?? []).join(" | ")}`);
}

describe("lower and upper door zones", () => {
  const bottom: [string, number][] = [
    ["bookcase 36 wide 72 tall with a door on the bottom", 1],
    ["bookcase 36 wide 72 tall with doors on the bottom", 2],
    ["bookshelf 48 wide 78 tall with lower doors", 2],
    ["cabinet 36 wide 72 tall with 2 bottom doors and open shelves on top", 2],
    ["bookcase 36 wide 72 tall with 2 doors at the bottom", 2],
    ["pantry 36 wide 84 tall with doors on the bottom", 2],
    ["bookcase 24 wide 72 tall with 2 bottom doors", 2],
    ["bookcase 36 wide 72 tall with doors below", 2],
    ["tall cabinet 30 wide 80 tall with a lower door", 1],
  ];

  it("a bottom door covers only the lower zone, with open shelves above", () => {
    const bad: string[] = [];
    for (const [q, n] of bottom) {
      try {
        const p = generateFromPrompt(q);
        honest(q, p);
        const d = doors(p);
        assert.equal(d.length, n, q);
        for (const leaf of d) {
          assert.ok(leaf.position.y < 1, `${q} door y ${leaf.position.y}`);
          assert.ok(leaf.size.height >= 24 && leaf.size.height <= 30.05, `${q} door h ${leaf.size.height}`);
          assert.ok(p.overall.height - (leaf.position.y + leaf.size.height) > 12, `${q} door reaches the top`);
        }
        const top = Math.max(...d.map((leaf) => leaf.position.y + leaf.size.height));
        const sh = shelves(p);
        const ys = [...new Set(sh.map((s) => Math.round(s.position.y * 8) / 8))].sort((a, b) => a - b);
        assert.ok(ys.length >= 2, `${q} shelf levels ${ys.join(",")}`);
        for (const s of sh) assert.ok(s.position.y + 0.02 >= top, `${q} ${s.name} at ${s.position.y} is inside the door`);
        assert.ok(Math.abs(ys[0] - top) < 0.25, `${q} cap ${ys[0]} vs door ${top}`);
        agree(q, p, d[0]);
      } catch (e) {
        bad.push(`${q}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    assert.deepEqual(bad, []);
  });

  it("doors on top close the upper zone and leave the lower shelves open", () => {
    const q = "bookcase 36 wide 72 tall with doors on top";
    const p = generateFromPrompt(q);
    honest(q, p);
    const d = doors(p);
    assert.equal(d.length, 2);
    const y0 = Math.min(...d.map((leaf) => leaf.position.y));
    const y1 = Math.max(...d.map((leaf) => leaf.position.y + leaf.size.height));
    assert.ok(y0 > 20, `door y ${y0}`);
    assert.ok(p.overall.height - y1 < 1, `door top ${y1}`);
    assert.ok(d.every((leaf) => leaf.size.height >= 24 && leaf.size.height <= 30.05), d.map((leaf) => leaf.size.height).join(","));
    const sh = shelves(p);
    const high = Math.max(...sh.map((s) => s.position.y + s.size.height));
    assert.ok(sh.length >= 2);
    assert.ok(Math.abs(high - y0) < 0.25, `shelf top ${high} vs door ${y0}`);
    for (const s of sh) assert.ok(s.position.y + s.size.height <= y0 + 0.05, `${s.name} inside the upper door`);
    agree(q, p, d[0]);
  });

  it("a place-less door ask and a plain bookcase stay as they are", () => {
    const full = generateFromPrompt("bookcase 36 wide 72 tall with 2 doors");
    const plan = honest("bookcase 36 wide 72 tall with 2 doors", full);
    const d = doors(full);
    assert.equal(d.length, 2);
    assert.ok(d.every((leaf) => leaf.position.y < 1 && leaf.size.height > 70), d.map((leaf) => leaf.size.height).join(","));
    assert.equal(plan.totals.estCostUsd, 180.7);
    assert.ok(!(full.notes ?? []).some((n) => /^You asked for/.test(n)));

    const open = generateFromPrompt("bookcase 36 wide 72 tall");
    const openPlan = honest("bookcase 36 wide 72 tall", open);
    assert.equal(doors(open).length, 0);
    assert.equal(new Set(shelves(open).map((s) => Math.round(s.position.y * 8) / 8)).size, 5);
    assert.equal(openPlan.totals.estCostUsd, 131.76);

    const low = generateFromPrompt("bookcase 36 wide 30 tall with a door on the bottom");
    honest("bookcase 36 wide 30 tall with a door on the bottom", low);
    const leaf = doors(low);
    assert.equal(leaf.length, 1);
    assert.ok(leaf[0].size.height > 28, `short case door ${leaf[0].size.height}`);
    assert.match((low.notes ?? []).join("\n"), /You asked for a door on the bottom/);
  });
});
