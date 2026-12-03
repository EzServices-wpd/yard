/**
 * A one-join step names the partner its own joints close, and a screw tip follows that step's screws.
 * The join template says "both uprights" for every part. The partner is the other end of the joints
 * that close on this step. A Predrill / "drive the screws" tip stays only when this step drives screws.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { screwsClosedByStep } from "./fastenedAt.ts";
import { stepScrewCount } from "./stepJointScrews.ts";

function planOf(prompt: string) {
  const project = generateFromPrompt(prompt);
  const plan = buildPlan(project);
  return { project, plan, closed: screwsClosedByStep(project, plan) };
}

function buyScrews(plan: ReturnType<typeof buildPlan>): number {
  const line = plan.bom.find((b) => /screws from the model's joints/.test(b.notes ?? ""));
  return Number(line?.notes?.match(/(\d+) screws from the model's joints/)?.[1] ?? NaN);
}

describe("a one-join step names the partner its joints close", () => {
  it("a 2x2 wall cabinet's bottom closes on the back, not the uprights", () => {
    const { plan, closed } = planOf("wall cabinet 24 wide 30 tall 12 deep from 2x2");
    const bottom = plan.instructions.find((s) => /Bottom/.test(s.title));
    assert.ok(bottom);
    const i = plan.instructions.indexOf(bottom);
    assert.equal(closed?.[i], 3);
    assert.equal(bottom.title, "Attach E Bottom to A Back");
    assert.match(bottom.description, /attach E Bottom to A Back/);
    assert.doesNotMatch(`${bottom.title} ${bottom.description}`, /uprights/);
    assert.match(bottom.description, /Drive 3 × #8 × 2 1\/2" screws in this step/);
    assert.match(bottom.description, /Predrill near the ends/);
    assert.equal(stepScrewCount(plan), buyScrews(plan));
  });

  it("a synonym: a 2x2 kitchen upper names the back on the bottom and the top", () => {
    const { plan, closed } = planOf("kitchen upper cabinet 30 wide from 2x2");
    for (const word of ["Bottom", "Top"]) {
      const step = plan.instructions.find((s) => new RegExp(word).test(s.title) && /Attach/.test(s.title));
      assert.ok(step, word);
      assert.equal(step.title, `Attach ${word === "Bottom" ? "E" : "F"} ${word} to A Back`);
      assert.match(step.description, /to A Back/);
      assert.doesNotMatch(step.title, /uprights/);
      assert.equal(closed?.[plan.instructions.indexOf(step)], 4);
    }
    assert.equal(stepScrewCount(plan), buyScrews(plan));
  });

  it("a near-miss: a 2x2 cabinet whose bottom does close on the uprights still says so", () => {
    const { plan, closed } = planOf("2x2 cabinets");
    const stand = plan.instructions.find((s) => s.title === "Stand the main box");
    assert.ok(stand);
    assert.match(stand.description, /attach B Bottom to both E uprights with 4 × #8 × 2 1\/2" screws \(2 per upright\)/);
    assert.equal(closed?.[plan.instructions.indexOf(stand)], 4);
    const top = plan.instructions.find((s) => s.title === "Attach D Top to both E uprights");
    assert.ok(top);
    assert.match(top.description, /to both E uprights/);
    assert.equal(plan.instructions.find((s) => /Back/.test(s.title))?.title, "Attach A Back to the back of the box");
  });
});

describe("a fastener tip follows the screws that step drives", () => {
  it("a top too thin to screw drops Predrill and the screw tip", () => {
    const { plan, closed } = planOf("cabinet that fits in a 2 by 1.5 ft spot");
    const top = plan.instructions.find((s) => s.title === "Attach E Top to both B uprights");
    assert.ok(top);
    assert.equal(closed?.[plan.instructions.indexOf(top)], 0);
    assert.doesNotMatch(top.description, /Predrill/);
    assert.doesNotMatch(top.tips ?? "", /Predrill|screw/i);
    assert.match(top.description, /Glue the mating edges/);
    const stand = plan.instructions.find((s) => s.title === "Stand the main box");
    assert.doesNotMatch(stand?.description ?? "", /Predrill/);
    assert.equal(stepScrewCount(plan), buyScrews(plan));
  });

  it("a synonym: the same spot worded as a space drops the screw tip too", () => {
    const { plan, closed } = planOf("cabinet for a 2 by 1.5 ft space");
    const idle = plan.instructions.filter((s, i) => (closed?.[i] ?? 0) === 0 && /Attach|Stand the main box/.test(s.title));
    assert.ok(idle.length >= 1);
    for (const s of idle) {
      assert.doesNotMatch(s.description, /Predrill near the ends so the ply/);
      assert.doesNotMatch(s.tips ?? "", /drive the screws/);
    }
  });

  it("a near-miss: a step that drives screws keeps its Predrill tip", () => {
    const { plan } = planOf("2x2 cabinets");
    const stand = plan.instructions.find((s) => s.title === "Stand the main box");
    assert.match(stand?.description ?? "", /Predrill near the ends so the wood does not split/);
    const back = plan.instructions.find((s) => /to the back of the box/.test(s.title));
    assert.match(back?.description ?? "", /Predrill near the ends so the wood does not split/);
    assert.match(back?.description ?? "", /with 18 × #8/);
  });

  it("a braced 2x2 workbench apron closes the screws its joints take", () => {
    const { plan, closed } = planOf("workbench 60 wide 24 deep 36 tall from 2x2");
    const back = plan.instructions.find((s) => s.title === "Fasten the Back apron");
    assert.ok(back);
    assert.equal(closed?.[plan.instructions.indexOf(back)], 4);
    assert.match(back.description, /with 2 × #8 × 2 1\/2" screws per end/);
    assert.match(back.description, /Fasten the Back apron to both legs/);
    const front = plan.instructions.find((s) => s.title === "Fasten the Front apron");
    assert.match(front?.description ?? "", /with 2 × #8 × 2 1\/2" screws per end/);
    assert.equal(stepScrewCount(plan), buyScrews(plan));
  });
});
