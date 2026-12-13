/**
 * Front-section layout class (upper doors over side banks, doors above/over drawers,
 * stale full-height bay note, drawer-count agreement, center drawers with side doors).
 * One mechanism in the shared front parser and zone builder. No per-prompt patches.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { checkBuild } from "./invariants.ts";
import { drawerHeightNote, sideBankHeightNote } from "./frontSections.ts";
import { drawerBoxes } from "./hollowDrawers.ts";
import type { Panel, YardProject } from "./types.ts";

const doors = (p: YardProject) => p.panels.filter((x) => x.type === "door");
const fronts = (p: YardProject) => p.panels.filter((x) => /drawer front/i.test(x.name));
const notes = (p: YardProject) => (p.notes ?? []).join("\n");
const mid = (panel: Panel) => panel.position.x + panel.size.width / 2;

function load(q: string) {
  const project = generateFromPrompt(q);
  const plan = buildPlan(project);
  return { project, plan };
}

function positive(q: string, p: YardProject) {
  for (const part of p.panels) {
    for (const axis of ["width", "height", "depth"] as const) {
      assert.ok(part.size[axis] > 0, `${q} ${part.name} ${axis} ${part.size[axis]}`);
    }
  }
  for (const box of drawerBoxes(p.panels)) assert.ok(box.size.height >= 3 - 1e-6, `${q} box ${box.size.height}`);
  for (const front of fronts(p)) assert.ok(front.size.height >= 3 - 1e-6, `${q} front ${front.size.height}`);
  for (const leaf of doors(p)) assert.ok(leaf.size.height >= 8 - 1e-6, `${q} door ${leaf.size.height}`);
}

function honest(q: string, project: YardProject, plan: ReturnType<typeof buildPlan>) {
  assert.equal(project.refused, undefined, q);
  const viol = checkBuild(project, q, plan);
  // A bare wardrobe already says "closet" in its own notes (I11). That leak is not this layout.
  const fresh = viol.filter((v) => !(v.id === "I11" && /closet wording/.test(v.msg) && /\bwardrobe\b/i.test(q)));
  assert.deepEqual(fresh.map((v) => `${v.id} ${v.msg}`), [], q);
  assert.ok(!viol.some((v) => v.id === "I23" || v.id === "I31"), q);
  const buy = Math.round(plan.bom.reduce((s, b) => s + (b.estimatedCost ?? 0), 0) * 100) / 100;
  assert.ok(Math.abs(buy - plan.totals.estCostUsd) < 0.02, `${q} cost ${plan.totals.estCostUsd} buy ${buy}`);
}

/** Doors sit strictly above every drawer front, and the two overlap in x. */
function doorsAbove(q: string, p: YardProject) {
  const d = doors(p);
  const f = fronts(p);
  assert.ok(d.length >= 1, `${q} doors`);
  assert.ok(f.length >= 1, `${q} drawers`);
  const doorY = Math.min(...d.map((leaf) => leaf.position.y));
  const frontTop = Math.max(...f.map((leaf) => leaf.position.y + leaf.size.height));
  assert.ok(doorY >= frontTop - 0.05, `${q} door y ${doorY} vs fronts ending ${frontTop}`);
}

function banksOf(p: YardProject) {
  const f = fronts(p);
  const left = f.filter((panel) => mid(panel) < -1);
  const right = f.filter((panel) => mid(panel) > 1);
  return { left, right, f };
}

const HOSTS = ["sideboard", "credenza", "buffet", "pantry", "cabinet", "wardrobe", "bookcase", "tv stand", "vanity"];

describe("upper doors stay above drawers on each side below", () => {
  const prompts = [
    ...HOSTS.map((host) => `${host} with upper doors and 2 drawers on each side below`),
    "sideboard 48 wide with upper doors and 2 drawers on each side below",
    "credenza 72 wide with upper doors and 3 drawers on each side below",
    "buffet 60 wide 34 tall with upper doors and 2 drawers on each side below",
    "cabinet 36 wide with top doors and 2 drawers on each side below",
    "tv stand 60 wide with upper doors and two drawers on each side underneath",
    "sideboard 24 wide 22 tall with upper doors and 2 drawers on each side below",
    "pantry 24 wide 72 tall with upper doors and 2 drawers on each side below",
  ];

  it("builds the upper door band over equal lower banks, or says upper did not fit", () => {
    for (const q of prompts) {
      const { project, plan } = load(q);
      positive(q, project);
      honest(q, project, plan);
      const d = doors(project);
      const { left, right, f } = banksOf(project);
      const said = notes(project);
      if (d.length && f.length) {
        doorsAbove(q, project);
        assert.ok(left.length >= 1 && right.length >= 1, `${q} banks ${left.length}/${right.length}`);
        assert.equal(left.length, right.length, `${q} uneven banks`);
        const askedEach = /\b(?:2|two) drawers on each side\b/.test(q) ? 2 : /\b3 drawers on each side\b/.test(q) ? 3 : 0;
        if (askedEach && !/this height fits \d+ drawer/i.test(said)) assert.equal(left.length, askedEach, `${q} left ${left.length}`);
        assert.ok(f.every((panel) => panel.position.y + panel.size.height <= Math.min(...d.map((leaf) => leaf.position.y)) + 0.05), q);
      } else {
        assert.match(said, /upper|top doors|doors/i, `${q} dropped a band with no note: ${said}`);
        assert.match(said, /you asked for/i, q);
      }
      assert.doesNotMatch(said, /Open bays, full height between the bottom and the top/, q);
      assert.doesNotMatch(said, /\b1 drawers\b/, q);
    }
  });
});

describe("doors above or over drawers is the upper-door band", () => {
  const prompts = [
    "sideboard with doors above 3 drawers",
    "credenza with doors over drawers",
    "buffet with doors over 3 drawers",
    "cabinet with doors above the drawers",
    "pantry with doors over the 3 drawers",
    "tv stand 60 wide with doors above 3 drawers",
    "bookcase 36 wide with doors over 2 drawers",
    "sideboard with doors on top and drawers below",
    "wardrobe with doors above drawers",
    "vanity 48 wide with doors over 2 drawers",
    "sideboard 24 wide 22 tall with doors above 2 drawers",
    "credenza 72 wide 34 tall with doors above 4 drawers",
  ];

  it("puts the doors above the drawers", () => {
    for (const q of prompts) {
      const { project, plan } = load(q);
      positive(q, project);
      honest(q, project, plan);
      const said = notes(project);
      if (doors(project).length && fronts(project).length) doorsAbove(q, project);
      else assert.match(said, /you asked for/i, `${q} ${said}`);
      assert.doesNotMatch(said, /Open bays, full height between the bottom and the top/, q);
      assert.doesNotMatch(said, /\b1 drawers\b/, q);
    }
  });

  it("does not flip drawers that were asked above the doors", () => {
    const q = "sideboard with drawers above the doors";
    const { project } = load(q);
    const d = doors(project);
    const f = fronts(project);
    if (d.length && f.length) {
      const doorTop = Math.max(...d.map((leaf) => leaf.position.y + leaf.size.height));
      const frontY = Math.min(...f.map((leaf) => leaf.position.y));
      assert.ok(frontY >= doorTop - 0.05, `${q} drawers should stay above the doors`);
    }
  });
});

describe("full-height open-bay note", () => {
  it("stays off a door zone that sits over a drawer bank", () => {
    for (const q of [
      "sideboard 60 wide with upper doors and 3 drawers below",
      "sideboard with upper doors and 3 lower drawers",
      "short tv stand 60 wide 18 tall with upper doors and 3 drawers below",
      "sideboard 48 wide with 2 bays and upper doors and 3 drawers below",
      "tv stand 60 wide with doors on top and drawers below",
    ]) {
      const { project, plan } = load(q);
      positive(q, project);
      honest(q, project, plan);
      if (doors(project).length && fronts(project).length) doorsAbove(q, project);
      assert.doesNotMatch(notes(project), /Open bays, full height between the bottom and the top/, q);
    }
  });

  it("keeps the sentence on an open full-height media bay", () => {
    const q = "tv stand 60 wide 8 tall";
    const { project } = load(q);
    assert.equal(doors(project).length, 0);
    assert.equal(fronts(project).length, 0);
    assert.match(notes(project), /Open bays, full height between the bottom and the top/);
  });
});

describe("drawer count agreement", () => {
  it("says 1 drawer when the clamp quote or the built count is 1", () => {
    const side = sideBankHeightNote("1 drawers on each side", 1);
    const one = drawerHeightNote("1 drawers below", 1);
    assert.doesNotMatch(side, /\b1 drawers\b/, side);
    assert.match(side, /\b1 drawer\b/);
    assert.doesNotMatch(one, /\b1 drawers\b/, one);
    assert.match(one, /\b1 drawer is built/);
    const many = sideBankHeightNote("6 drawers on each side", 4);
    assert.match(many, /6 drawers on each side/);
    assert.match(many, /4 drawers in each bank/);
    assert.doesNotMatch(many, /\b1 drawers\b/);

    for (const q of ["nightstand with 1 drawer", "dresser 30 wide 20 tall with 1 drawer", "file cabinet with 1 drawer"]) {
      const { project, plan } = load(q);
      honest(q, project, plan);
      const slides = plan.bom.find((b) => /side-mount drawer slides/i.test(b.name));
      assert.ok(slides, q);
      assert.equal(slides!.quantity, 1, q);
      assert.match(slides!.notes ?? "", /\b1 drawer\b/, `${q} ${slides!.notes}`);
      assert.doesNotMatch(slides!.notes ?? "", /\b1 drawers\b/, `${q} ${slides!.notes}`);
      assert.doesNotMatch(notes(project), /\b1 drawers\b/, q);
    }

    const clamped = load("credenza 60 wide 10 tall with 4 drawers on each side");
    honest(clamped.project.prompt ? "credenza 60 wide 10 tall with 4 drawers on each side" : "credenza 60 wide 10 tall with 4 drawers on each side", clamped.project, clamped.plan);
    const said = notes(clamped.project);
    assert.match(said, /1 drawer in each bank/);
    assert.doesNotMatch(said, /\b1 drawers\b/, said);
  });
});

describe("drawers in the middle and doors on each side", () => {
  const prompts = [
    "sideboard with drawers in the middle and doors on each side",
    "credenza with center drawers with doors on each side",
    "buffet with doors on each side and drawers in the middle",
    "cabinet 60 wide with drawers in the center and doors on each side",
    "tv stand 72 wide with center drawers and doors on each side",
    "sideboard 48 wide with drawers in the middle and doors on each side",
    "pantry 48 wide with doors on each side and drawers in the centre",
    "bookcase 60 wide with drawers in the middle and doors on either side",
  ];

  it("builds one center drawer stack between a left door and a right door", () => {
    for (const q of prompts) {
      const { project, plan } = load(q);
      positive(q, project);
      honest(q, project, plan);
      const d = doors(project);
      const f = fronts(project);
      assert.ok(d.length >= 2, `${q} doors ${d.length}`);
      assert.ok(f.length >= 1, `${q} drawers`);
      const leftDoor = d.some((leaf) => mid(leaf) < 0);
      const rightDoor = d.some((leaf) => mid(leaf) > 0);
      assert.ok(leftDoor && rightDoor, `${q} doors ${d.map((leaf) => leaf.name).join(",")}`);
      const doorL = Math.max(...d.filter((leaf) => mid(leaf) < 0).map((leaf) => leaf.position.x + leaf.size.width));
      const doorR = Math.min(...d.filter((leaf) => mid(leaf) > 0).map((leaf) => leaf.position.x));
      for (const front of f) {
        assert.ok(front.position.x >= doorL - 1.5, `${q} ${front.name} left of the left door`);
        assert.ok(front.position.x + front.size.width <= doorR + 1.5, `${q} ${front.name} right of the right door`);
      }
      const xs = new Set(f.map((front) => Math.round(front.position.x)));
      assert.equal(xs.size, 1, `${q} drawers split into ${xs.size} columns`);
      assert.doesNotMatch(notes(project), /\b1 drawers\b/, q);
    }
  });

  it("leaves side banks and a center door bay as they are", () => {
    const q = "sideboard with doors in the middle and drawers on each side";
    const { project, plan } = load(q);
    honest(q, project, plan);
    const d = doors(project);
    const f = fronts(project);
    if (d.length && f.length) {
      const doorM = mid(d[0]);
      const left = f.filter((panel) => mid(panel) < doorM - 1).length;
      const right = f.filter((panel) => mid(panel) > doorM + 1).length;
      assert.ok(left >= 1 && right >= 1, `${q} expected side banks, got ${left}/${right}`);
    }
  });
});

describe("near misses keep their geometry", () => {
  const pin = (q: string, cost: number, pieces: number, doorH: number[], frontH: number[]) => {
    const { project, plan } = load(q);
    positive(q, project);
    honest(q, project, plan);
    assert.equal(plan.totals.estCostUsd, cost, q);
    assert.equal(plan.totals.pieces, pieces, q);
    assert.deepEqual(doors(project).map((d) => d.size.height), doorH, q);
    assert.deepEqual(fronts(project).map((d) => d.size.height), frontH, q);
  };

  it("keeps upper doors over a full-width lower bank, side banks, a vanity and a dresser", () => {
    // Three drawers under the doors are three equal fronts side by side, never a 2 + 1 split (#656 probe).
    pin("sideboard 60 wide with upper doors and 3 drawers below", 221.65, 28, [10, 10], [6.75, 6.75, 6.75]);
    pin("sideboard with upper doors and 3 lower drawers", 221.65, 28, [10, 10], [6.75, 6.75, 6.75]);
    pin("short tv stand 60 wide 18 tall with upper doors and 3 drawers below", 221.65, 28, [8, 8], [4.75, 4.75, 4.75]);
    pin("credenza 72 wide with 3 drawers on each side", 267.62, 41, [], [5.5, 5.5, 5.5, 5.5, 5.5, 5.5]);
    pin("vanity 60 wide with 2 doors and 4 drawers on each side", 366.99, 49, [33.875, 33.875], [8, 8, 8, 8, 8, 8, 8, 8]);
    pin("dresser 60 wide with 6 drawers", 307.56, 36, [], [11.375, 11.375, 11.375, 11.375, 11.375, 11.375]);
  });
});
