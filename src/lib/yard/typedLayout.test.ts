/**
 * A typed column or row count sets the drawer/bay grid.
 * "9 drawers in 3 columns" is 3 columns of 3, not the width solver's own split.
 * A count with no layout word, and a size ("3 ft"), stay on the width solver.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { headerTitle } from "./pdf.ts";
import { buildPlan } from "./report.ts";
import { i31, i32 } from "./invariants.ts";
import type { Panel, YardProject } from "./types.ts";

const P = 0.75;

const usd = (q: string) => {
  const p = generateFromPrompt(q);
  const pl = buildPlan(p);
  return { p, pl, price: p.refused ? 0 : Math.round(pl.totals.estCostUsd * 100) / 100 };
};

const fronts = (p: YardProject) => p.panels.filter((x) => /drawer front/i.test(x.name));
const drawerDividers = (p: YardProject) => p.panels.filter((x) => /drawer bay divider/i.test(x.name));
const colsOf = (panels: Panel[]) => new Set(panels.map((f) => Math.round(f.position.x * 8))).size;

function gridFronts(q: string, cols: number, rows: number) {
  const { p, pl, price } = usd(q);
  const f = fronts(p);
  assert.equal(p.refused, undefined, q);
  assert.equal(f.length, cols * rows, q);
  assert.equal(colsOf(f), cols, `${q} columns ${[...new Set(f.map((x) => x.position.x))]}`);
  assert.equal(drawerDividers(p).length, Math.max(0, cols - 1), q);
  const perCol = new Map<number, number>();
  for (const front of f) {
    const x = Math.round(front.position.x * 8);
    perCol.set(x, (perCol.get(x) ?? 0) + 1);
  }
  const tallest = Math.max(...perCol.values());
  const shortest = Math.min(...perCol.values());
  assert.ok(tallest - shortest <= 1, `${q} split ${[...perCol.values()]}`);
  assert.equal(tallest, rows, q);
  assert.deepEqual(i31(p, q, pl).map((v) => v.msg), [], q);
  assert.deepEqual(i32(p, pl).map((v) => v.msg), [], q);
  const slides = pl.bom.find((b) => /slide/i.test(b.name));
  const pulls = pl.bom.find((b) => /pull/i.test(b.name));
  assert.equal(slides?.quantity, f.length, q);
  assert.equal(pulls?.quantity, f.length, q);
  const frontCut = pl.cutList.filter((c) => /drawer front/i.test(c.name)).reduce((n, c) => n + c.quantity, 0);
  const divCut = pl.cutList.filter((c) => /^divider$/i.test(c.name) || /drawer bay divider/i.test(c.name)).reduce((n, c) => n + c.quantity, 0);
  assert.equal(frontCut, f.length, q);
  assert.ok(divCut >= Math.max(0, cols - 1), `${q} cut dividers ${divCut}`);
  assert.ok(pl.instructions.some((s) => new RegExp(`\\b${f.length} drawers\\b`).test(`${s.title} ${s.description ?? ""}`)), q);
  return { p, pl, price, fronts: f };
}

describe("a typed column or row count sets the drawer and bay grid", () => {
  it("dresser 60 wide with 9 drawers in 3 columns is 3 columns of 3", () => {
    const q = "dresser 60 wide 34 tall 20 deep with 9 drawers in 3 columns";
    const { p, pl, price, fronts: f } = gridFronts(q, 3, 3);
    assert.equal(p.overall.width, 60);
    assert.equal(p.overall.height, 34);
    assert.equal(p.overall.depth, 20);
    const frontH = Math.round(((34 - 2 * P) / 3 - 0.125) * 8) / 8;
    assert.equal(frontH, 10.75);
    assert.ok(f.every((x) => x.size.height === frontH), f.map((x) => x.size.height).join(","));
    // Each opening is the 60" width minus the two sides and two dividers, split three ways (19").
    const uprights = p.panels.filter((x) => x.type === "upright").sort((a, b) => a.position.x - b.position.x);
    const divs = drawerDividers(p).sort((a, b) => a.position.x - b.position.x);
    const walls = [
      uprights[0].position.x + uprights[0].size.width,
      ...divs.flatMap((d) => [d.position.x, d.position.x + d.size.width]),
      uprights[uprights.length - 1].position.x,
    ];
    const openings: number[] = [];
    for (let i = 0; i < walls.length - 1; i += 2) openings.push(Math.round((walls[i + 1] - walls[i]) * 1000) / 1000);
    assert.deepEqual(openings, [19, 19, 19]);
    assert.ok(f.every((x) => x.size.width < 22 && x.size.width > 16), f.map((x) => x.size.width).join(","));
    const divQty = pl.cutList.filter((c) => c.name === "Divider").reduce((n, c) => n + c.quantity, 0);
    assert.equal(divQty, 2);
    assert.notEqual(price, 389.51);
    assert.equal(price > 0, true);
  });

  it("the same count is a grid on a chest, a nightstand, a file cabinet, a sideboard and an island", () => {
    const cases: [string, number, number][] = [
      ["chest of drawers 30 wide 40 tall 18 deep with 6 drawers in 2 columns", 2, 3],
      ["nightstand 24 wide 28 tall 16 deep with 4 drawers in 2 columns", 2, 2],
      ["file cabinet 30 wide 36 tall 18 deep with 6 drawers in 2 columns", 2, 3],
      ["sideboard 60 wide 34 tall 18 deep with 6 drawers in 3 columns", 3, 2],
      ["kitchen island 48 wide 36 tall 24 deep with 6 drawers in 3 columns", 3, 2],
    ];
    for (const [q, cols, rows] of cases) {
      const { p } = gridFronts(q, cols, rows);
      const [w, h, d] = q.match(/(\d+) wide (\d+) tall (\d+) deep/)!.slice(1).map(Number);
      assert.equal(p.overall.width, w, q);
      assert.equal(p.overall.height, h, q);
      assert.equal(p.overall.depth, d, q);
    }
  });

  it("3 columns of drawers, and rows of 3, are the same grid words", () => {
    const columns = gridFronts("dresser 40 wide 16 tall 18 deep with 3 columns of drawers", 3, 1);
    assert.equal(columns.p.overall.width, 40);
    assert.equal(columns.p.overall.height, 16);
    const rows = gridFronts("dresser 60 wide 34 tall 20 deep with 9 drawers in rows of 3", 3, 3);
    assert.equal(rows.p.overall.width, 60);
    const inRows = gridFronts("dresser 48 wide 30 tall 18 deep with 6 drawers in 2 rows", 3, 2);
    assert.equal(inRows.p.overall.height, 30);
  });

  it("2 rows of 4 cubbies is 4 columns and 2 rows", () => {
    for (const q of [
      "storage unit 48 wide 36 tall 16 deep with 2 rows of 4 cubbies",
      "cubby shelf 48 wide 36 tall 16 deep with 2 rows of 4 cubbies",
    ]) {
      const { p, pl } = usd(q);
      const dividers = p.panels.filter((x) => /cubby divider/i.test(x.name));
      const shelves = p.panels.filter((x) => x.type === "shelf");
      assert.equal(dividers.length, 3, q);
      assert.equal(shelves.length, 1, q);
      assert.equal(p.overall.width, 48, q);
      assert.equal(p.overall.height, 36, q);
      assert.equal(p.overall.depth, 16, q);
      assert.match(p.notes?.[0] ?? "", /8 bays/, q);
      assert.ok(pl.instructions.some((s) => /divider/i.test(`${s.title} ${s.description ?? ""}`)), q);
    }
  });

  it("3 columns of doors is 3 door leaves", () => {
    const q = "hall cabinet 48 wide 34 tall 16 deep with 3 columns of doors";
    const { p } = usd(q);
    assert.equal(p.panels.filter((x) => x.type === "door").length, 3);
    assert.equal(p.overall.width, 48);
    assert.equal(p.overall.height, 34);
    assert.equal(p.overall.depth, 16);
  });

  it("a column count the drawers cannot take keeps the width split and says so", () => {
    const q = "file cabinet 36 wide 52 tall 20 deep with 4 drawers in 2 columns";
    const { p, price, pl } = usd(q);
    const f = fronts(p);
    assert.equal(f.length, 4);
    assert.equal(colsOf(f), 1);
    assert.equal(p.overall.width, 36);
    assert.equal(p.overall.height, 52);
    assert.equal(price, 276.6);
    assert.equal(pl.totals.pieces, 25);
    assert.match((p.notes ?? []).join("\n"), /You asked for 2 columns; this cabinet has 1\./);
  });
});

describe("a count with no layout word, and a size, do not move", () => {
  const pin = (q: string, price: number, pieces: number, buy: number, steps: number, cols: number, nFronts: number) => {
    const { p, pl, price: got } = usd(q);
    assert.equal(got, price, q);
    assert.equal(pl.totals.pieces, pieces, q);
    assert.equal(pl.bom.length, buy, q);
    assert.equal(pl.instructions.length, steps, q);
    assert.equal(fronts(p).length, nFronts, q);
    assert.equal(colsOf(fronts(p)), cols, q);
  };

  it("3 drawer dresser 36 wide stays one column", () => {
    pin("3 drawer dresser 36 wide", 192.2, 20, 9, 10, 1, 3);
  });

  it("dresser 3 ft wide is a width, not 3 columns", () => {
    pin("dresser 3 ft wide", 192.2, 20, 9, 10, 1, 3);
    pin("dresser 3 ft wide with 3 drawers", 192.2, 20, 9, 10, 1, 3);
  });

  it("2 drawers in 1/2 inch plywood stays one column", () => {
    pin("nightstand 20x24x16 2 drawers in 1/2 inch plywood", 141.87, 15, 8, 10, 1, 2);
  });

  it("an N by N drawer grid and a wide dresser with no layout word stay put", () => {
    pin("2 x 4 drawers", 270.13, 46, 9, 11, 2, 8);
    pin("walnut dresser 6 drawers 60 wide", 1741.29, 36, 8, 11, 2, 6);
    const cubes = usd("3 by 3 cubbies 12 inch cubes");
    assert.equal(cubes.price, 142.73);
    assert.equal(cubes.pl.totals.pieces, 9);
    assert.equal(cubes.p.panels.filter((x) => x.type === "divider").length, 2);
  });
});

describe("a typed grid the build cannot use keeps the build and says so (Critic split-X #578)", () => {
  it("a short column never gets a front past one row, and no drawer box is a sliver", () => {
    for (const [q, cols] of [
      ["storage cabinet 36 wide 30 tall 16 deep with 3 drawers in 2 columns", 1],
      ["nightstand 24 wide 26 tall 16 deep with 3 drawers in 2 columns", 1],
      ["nightstand 18 wide 26 tall 16 deep with 4 drawers in 2 columns", 1],
      ["bathroom vanity 36 wide with 4 drawers in 2 columns", 1],
    ] as const) {
      const { p } = usd(q);
      const f = fronts(p);
      for (const front of f) assert.ok(front.size.height <= 15, `${q} front ${front.size.height}`);
      assert.equal(colsOf(f), cols, q);
      assert.match((p.notes ?? []).join("\n"), /You asked for 2 columns; this \w+ has 1\./, q);
    }
  });

  it("a bench with a typed cubby row stays a sittable cubby bench", () => {
    for (const q of ["bench with 3 cubbies in 1 row", "shoe bench with 3 cubbies in 1 row", "storage bench with 3 columns of cubbies"]) {
      const { p } = usd(q);
      assert.ok(p.panels.some((x) => x.name === "Seat"), q);
      assert.ok(p.panels.some((x) => x.name === "Front apron"), q);
      assert.doesNotMatch((p.notes ?? []).join("\n"), /not a sit bench/, q);
      assert.match(headerTitle(p), /· 3 cubbies$/, q);
    }
    const { p } = usd("bench with 2 rows of 3 cubbies");
    assert.ok(p.panels.some((x) => x.name === "Seat"));
    assert.match((p.notes ?? []).join("\n"), /You asked for 2 rows; this bench has 1\./);
    assert.match(headerTitle(p), /· 3 cubbies$/);
  });

  it("3 rows of 3 drawers is a 3 by 3 grid, and so are the column synonyms", () => {
    for (const q of [
      "dresser 66 wide 30 tall 20 deep with 3 rows of 3 drawers",
      "dresser 66x30x20 with 3 rows of 3 drawers",
      "dresser 66 wide 30 tall 20 deep with three columns of three drawers",
    ]) {
      const { p } = gridFronts(q, 3, 3);
      assert.equal(p.overall.width, 66, q);
      assert.doesNotMatch((p.notes ?? []).join("\n"), /You asked for/, q);
    }
    const across = gridFronts("dresser 40 wide 16 tall 18 deep with 3 across", 3, 1);
    assert.equal(across.p.overall.width, 40);
    assert.equal(across.p.overall.height, 16);
    const cols = gridFronts("dresser 40 wide 16 tall 18 deep with 3 cols of drawers", 3, 1);
    assert.equal(cols.p.overall.width, 40);
  });

  it("a shelf row is not drawers, and a dresser with 3 drawers stays one column", () => {
    const book = usd("bookcase with 3 rows of shelves");
    assert.equal(fronts(book.p).length, 0);
    assert.equal(book.price, 131.76);
    assert.equal(book.pl.totals.pieces, 12);
    assert.equal(book.pl.bom.length, 6);
    assert.equal(book.pl.instructions.length, 9);
    const dresser = usd("dresser with 3 drawers");
    assert.equal(dresser.price, 192.2);
    assert.equal(dresser.pl.totals.pieces, 20);
    assert.equal(dresser.pl.bom.length, 9);
    assert.equal(dresser.pl.instructions.length, 10);
    assert.equal(fronts(dresser.p).length, 3);
    assert.equal(colsOf(fronts(dresser.p)), 1);
  });

  it("a grid whose columns cannot fit the width never stacks its product in one column", () => {
    for (const q of [
      "apothecary cabinet 4 rows of 4 drawers",
      "dresser 2 rows of 4 drawers",
      "dresser 3 rows of 4 drawers 36 wide",
      "dresser twelve rows of twelve drawers",
      "kitchen island 60 wide with 12 rows of 12 drawers",
      "desk with 4 rows of 4 drawers",
      "sink vanity 3 rows of 3 drawers",
    ]) {
      const f = fronts(usd(q).p);
      assert.ok(f.length <= 12, `${q}: ${f.length} fronts`);
      assert.ok(Math.min(...f.map((x) => x.size.height)) >= 3.5, `${q}: a front under 3 1/2"`);
    }
  });

  it("a typed total that conflicts with the grid keeps that total and the count note", () => {
    const { p } = usd("8 drawers in 3 rows of 3");
    assert.equal(fronts(p).length, 8);
    assert.match((p.notes ?? []).join("\n"), /You asked for 3 rows; this \w+ has \d+\./);
  });

  it("the header counts a typed cubby grid as columns × rows", () => {
    for (const [q, n] of [
      ["2 rows of 4 cubbies", 8],
      ["cubby organizer with 12 cubbies in 3 rows", 12],
      ["toy box with 2 rows of 3 cubbies", 6],
    ] as const) {
      const { p } = usd(q);
      assert.match(headerTitle(p), new RegExp(`· ${n} cubbies$`), q);
    }
  });
});
