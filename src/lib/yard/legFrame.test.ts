/**
 * Leg-and-apron frames share the carcass rules: braced on both axes, and a shelf past the
 * stock span gets the same middle support a housed carcass shelf gets.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { shelfSpanLimit, shelfSpanViolations } from "./shelfSpan.ts";
import { spanFindings } from "./spanCheck.ts";
import { checkBuild } from "./invariants.ts";

const names = (q: string) => generateFromPrompt(q).panels.map((p) => p.name);
const count = (list: string[], re: RegExp) => list.filter((n) => re.test(n)).length;

describe("leg-and-apron frames are braced on both axes", () => {
  it("workbench 72x24x36 has aprons on the long and short sides", () => {
    const got = names("workbench 72x24x36");
    for (const n of ["Front apron", "Back apron", "Left end apron", "Right end apron"]) assert.equal(count(got, new RegExp(`^${n}$`)), 1);
  });

  it("a synonym, potting bench, gets the same short-side aprons", () => {
    const got = names("potting bench 60 wide");
    assert.equal(count(got, /^Left end apron$/), 1);
    assert.equal(count(got, /^Right end apron$/), 1);
    assert.equal(count(got, /^Front apron$/), 1);
    assert.equal(count(got, /^Back apron$/), 1);
  });

  it("a near-miss that is already braced on both axes does not gain a second pair", () => {
    const got = names("bench 48 wide");
    assert.equal(count(got, /^Left end apron$/), 1);
    assert.equal(count(got, /^Right end apron$/), 1);
    assert.equal(count(got, /end apron/), 2);
  });

  it("a panel carcass is not a leg frame", () => {
    const project = generateFromPrompt("bookcase");
    assert.equal(project.panels.some((p) => /end apron|\bleg\b/i.test(p.name)), false);
    assert.equal(project.panels.length, 16);
  });
});

describe("a shelf in a leg frame uses the carcass span rule", () => {
  it("the 69 inch workbench shelf gets a middle support and stays inside the stock span", () => {
    const prompt = "workbench 72 wide 24 deep 36 tall with a lower shelf";
    const project = generateFromPrompt(prompt);
    const shelves = project.panels.filter((p) => p.name.startsWith("Lower shelf"));
    assert.ok(shelves.length >= 2);
    for (const shelf of shelves) {
      assert.ok(shelf.size.width <= shelfSpanLimit(shelf.materialId, shelf.size.height) + 1 / 32, `${shelf.name} ${shelf.size.width}`);
    }
    assert.ok(project.panels.some((p) => /^Center divider\b/.test(p.name)));
    assert.deepEqual(shelfSpanViolations(project), []);
    assert.deepEqual(spanFindings(project).filter((f) => /shelf/i.test(f.name)), []);
    const plan = buildPlan(project);
    const titles = plan.instructions.map((s) => s.title);
    const divider = titles.findIndex((t) => /center divider/i.test(t));
    const shelf = titles.findIndex((t) => /shelf/i.test(t));
    const top = titles.findIndex((t) => /Work top|aprons?$/i.test(t));
    assert.ok(divider >= 0 && shelf > divider, titles.join(" | "));
    assert.ok(titles.findIndex((t) => /Left end apron/.test(t)) < (top < 0 ? titles.length : Math.max(top, shelf)));
    assert.equal(checkBuild(project, prompt, plan).some((v) => v.id === "I7"), false);
  });

  it("a long table shelf, a different leg frame, gets the same support", () => {
    const project = generateFromPrompt("table 72 wide 30 deep 30 tall with a lower shelf");
    const shelves = project.panels.filter((p) => p.type === "shelf");
    assert.ok(shelves.length >= 2);
    assert.ok(project.panels.some((p) => /^Center divider\b/.test(p.name)));
    assert.deepEqual(shelfSpanViolations(project), []);
  });

  it("a near-miss shelf under the span gets end aprons and no divider", () => {
    const project = generateFromPrompt("workbench 24 wide 18 deep 36 tall with a lower shelf");
    assert.equal(project.panels.filter((p) => /end apron/.test(p.name)).length, 2);
    assert.equal(project.panels.some((p) => /^Center divider\b/.test(p.name)), false);
    assert.equal(project.panels.filter((p) => p.type === "shelf").length, 1);
    assert.deepEqual(shelfSpanViolations(project), []);
  });
});
