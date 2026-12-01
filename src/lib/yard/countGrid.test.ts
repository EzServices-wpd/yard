/**
 * A unitless "N by N" tied to a count noun is a grid count, not inches.
 * "3 by 3 cubbies" next to "12 inch cubes" is a 3×3 of 12" cells, not a 3" box.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { headerTitle } from "./pdf.ts";
import { countGrid } from "./countGrid.ts";
import { parseBrief } from "./fitted.ts";
import type { Panel } from "./types.ts";

const usd = (q: string) => {
  const p = generateFromPrompt(q);
  const pl = buildPlan(p);
  return { p, pl, price: p.refused ? 0 : Math.round(pl.totals.estCostUsd * 100) / 100 };
};

/** Clear gaps between vertical boards (sides and dividers), inches. */
function bayClears(panels: Panel[]): number[] {
  const verts = panels
    .filter((p) => p.type === "upright" || p.type === "divider")
    .map((p) => [p.position.x, p.position.x + p.size.width] as const)
    .sort((a, b) => a[0] - b[0]);
  const out: number[] = [];
  for (let i = 1; i < verts.length; i++) out.push(Math.round((verts[i][0] - verts[i - 1][1]) * 1000) / 1000);
  return out;
}

describe("a unitless N by N on a count noun is a grid, not inches", () => {
  it("cube storage cabinet 3 by 3 cubbies 12 inch cubes is a 3×3 of 12\" cells", () => {
    const { p, price } = usd("cube storage cabinet 3 by 3 cubbies 12 inch cubes");
    assert.equal(p.refused, undefined);
    assert.equal(p.overall.width, 39);
    assert.equal(p.overall.height, 39);
    assert.equal(p.overall.depth, 12.25);
    assert.match(p.notes?.[0] ?? "", /9 bays \(~12" wide\)/);
    assert.match(headerTitle(p), /9 cubbies/);
    assert.deepEqual(bayClears(p.panels), [12, 12, 12]);
    const shelves = p.panels.filter((x) => x.type === "shelf").map((s) => s.position.y);
    assert.deepEqual(shelves, [12.75, 25.5]);
    assert.equal(price, 142.73);
  });

  it("2 x 4 drawers is 2 columns of 4, at the drawer row size plus stock", () => {
    const { p } = usd("2 x 4 drawers");
    assert.equal(p.primaryMaterialId, "plywood-3-4-4x8");
    assert.equal(p.overall.width, 22.25);
    assert.equal(p.overall.height, 41.5);
    assert.equal(p.overall.depth, 16);
    const fronts = p.panels.filter((x) => /drawer front/i.test(x.name));
    assert.equal(fronts.length, 8);
    assert.equal(p.panels.filter((x) => /left drawer front/i.test(x.name)).length, 4);
    assert.equal(p.panels.filter((x) => /right drawer front/i.test(x.name)).length, 4);
  });

  it("4 by 2 cubes uses the cubby cell and builds 8 bays", () => {
    const { p } = usd("4 by 2 cubes");
    assert.equal(p.kind, "closet");
    assert.equal(p.overall.width, 51.75);
    assert.equal(p.overall.height, 26.25);
    assert.equal(p.overall.depth, 12.25);
    assert.match(p.notes?.[0] ?? "", /8 bays \(~12" wide\)/);
    assert.deepEqual(bayClears(p.panels), [12, 12, 12, 12]);
  });

  it("bookcase 2 by 4 cells 13 inch is 2 columns of 4 cells", () => {
    const g = countGrid("bookcase 2 by 4 cells 13 inch");
    assert.equal(g?.cols, 2);
    assert.equal(g?.rows, 4);
    assert.equal(g?.cell, 13);
    const { p } = usd("bookcase 2 by 4 cells 13 inch");
    assert.equal(p.refused, undefined);
    assert.equal(p.overall.width, 28.25);
    assert.equal(p.overall.height, 55.75);
    assert.match(p.notes?.[0] ?? "", /8 bays \(~13" wide\)/);
    assert.deepEqual(bayClears(p.panels), [13, 13]);
  });

  it("cabinet 3 across 2 tall cubbies 15 inch does not read 2 tall as 2 inches", () => {
    const g = countGrid("cabinet 3 across 2 tall cubbies 15 inch");
    assert.equal(g?.cols, 3);
    assert.equal(g?.rows, 2);
    assert.equal(g?.cell, 15);
    const { p } = usd("cabinet 3 across 2 tall cubbies 15 inch");
    assert.equal(p.refused, undefined);
    assert.equal(p.overall.width, 48);
    assert.equal(p.overall.height, 32.25);
    assert.notEqual(p.overall.height, 2);
    assert.notEqual(p.overall.width, 3);
    assert.match(p.notes?.[0] ?? "", /6 bays \(~15" wide\)/);
    assert.deepEqual(bayClears(p.panels), [15, 15, 15]);
    assert.equal(headerTitle(p).includes('2"'), false);
  });

  it("2 by 4 bench stays a size, and a unit on a shelf stays a size", () => {
    assert.equal(countGrid("2 by 4 bench"), null);
    assert.equal(countGrid("24 by 36 inch shelf"), null);
    assert.equal(countGrid("24 by 36\" shelf"), null);
    assert.equal(countGrid("1x4 shelf"), null);
    assert.equal(countGrid("2x4 shelf"), null);
    assert.equal(countGrid("2x4 drawers"), null);
    assert.equal(countGrid("2x4 bench"), null);
    assert.equal(countGrid("2 x 4 shelf"), null);
    assert.equal(countGrid("2 x 4 bench"), null);
    const bench = usd("2 by 4 bench");
    assert.equal(bench.p.name, 'Bench 2" × 4" × 4"');
    assert.deepEqual([bench.p.overall.width, bench.p.overall.height, bench.p.overall.depth], [2, 4, 4]);
    assert.equal(bench.price, 67.38);
    assert.equal(bench.pl.totals.pieces, 11);
    const shelf = usd("24 by 36 inch shelf");
    assert.deepEqual([shelf.p.overall.width, shelf.p.overall.height, shelf.p.overall.depth], [24, 36, 12]);
    assert.equal(shelf.price, 93.33);
    assert.equal(shelf.pl.totals.pieces, 8);
    const marked = usd('24 by 36" shelf');
    assert.deepEqual([marked.p.overall.width, marked.p.overall.height, marked.p.overall.depth], [24, 36, 12]);
    assert.equal(marked.price, 93.33);
  });

  it("2x4 bench, 2x4 drawers, and 2 x 4 shelf stay 2x4 lumber, as release ff7865c7 builds them", () => {
    const lumber = (q: string, size: [number, number, number], price: number, pieces: number, buy: number, steps: number) => {
      const got = usd(q);
      assert.equal(countGrid(q), null, q);
      assert.equal(got.p.refused, undefined, q);
      assert.equal(got.p.primaryMaterialId, "lumber-2x4-8", q);
      assert.deepEqual([got.p.overall.width, got.p.overall.height, got.p.overall.depth], size, q);
      assert.equal(got.price, price, q);
      assert.equal(got.pl.totals.pieces, pieces, q);
      assert.equal(got.pl.bom.length, buy, q);
      assert.equal(got.pl.instructions.length, steps, q);
    };
    lumber("2x4 bench", [48, 18, 16], 47.62, 12, 3, 7);
    lumber("2x4 drawers", [36, 30, 16], 229.2, 20, 9, 10);
    lumber("2 x 4 shelf", [36, 18, 12], 93.32, 9, 5, 7);
  });

  it("linen cabinet 31.5x78x16 stays the canary", () => {
    const { p, price, pl } = usd("linen cabinet 31.5x78x16");
    assert.equal(p.overall.width, 31.5);
    assert.equal(p.overall.height, 78);
    assert.equal(p.overall.depth, 16);
    assert.equal(price, 180.7);
    assert.equal(pl.totals.pieces, 11);
  });
});

/**
 * The live page's house brief keeps `cubbies` (columns × rows) and drops `grid`.
 * The carcase still builds the prompt's columns and rows.
 */
function houseBrief(prompt: string) {
  const parsed = parseBrief(prompt);
  assert.ok(parsed?.unit.grid, prompt);
  const g = parsed!.unit.grid!;
  const spec = {
    ...parsed!,
    unit: { ...parsed!.unit, grid: undefined, cubbies: g.cols * g.rows },
  };
  const p = generateFromPrompt(prompt, undefined, undefined, { fittedOverride: spec });
  const pl = buildPlan(p);
  return { p, pl, g, price: Math.round(pl.totals.estCostUsd * 100) / 100 };
}

function notchCount(note: string | undefined): number {
  const m = note?.match(/cut (?:a notch|(\d+) notches)/);
  if (!m) return 0;
  return m[1] ? Number(m[1]) : 1;
}

function inchToken(raw: string): number {
  const s = raw.replace(/"/g, "").trim();
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = s.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  return Number(s);
}

function leftStations(note: string | undefined): number[] {
  const at = note?.match(/at (\d[^]*?) from the left end/)?.[1] ?? "";
  return at.replace(/ and /g, ", ").split(",").map((s) => inchToken(s)).filter((n) => Number.isFinite(n));
}

describe("a house brief that drops the grid still builds the grid's dividers", () => {
  for (const prompt of [
    "3 by 3 cubbies 12 inch cubes",
    "4 by 2 compartments",
    "2 by 3 cells 11 inch",
    "3 by 3 cubes",
  ]) {
    it(prompt, () => {
      const { p, pl, g, price } = houseBrief(prompt);
      const direct = usd(prompt);
      const dividers = p.panels.filter((x) => x.type === "divider");
      const shelves = p.panels.filter((x) => x.type === "shelf");
      assert.equal(dividers.length, g.cols - 1, prompt);
      assert.equal(shelves.length, Math.max(0, g.rows - 1), prompt);
      assert.equal(pl.totals.pieces, direct.pl.totals.pieces, prompt);
      assert.equal(price, direct.price, prompt);
      for (const shelf of shelves) {
        assert.equal(notchCount(shelf.cutNote), g.cols - 1, shelf.cutNote);
        const at = dividers.map((d) => Math.round((d.position.x - shelf.position.x) * 16) / 16);
        const said = leftStations(shelf.cutNote).map((n) => Math.round(n * 16) / 16);
        assert.deepEqual(said, at, shelf.cutNote);
      }
      for (const d of dividers) assert.equal(notchCount(d.cutNote), Math.max(0, g.rows - 1), d.cutNote);
    });
  }

  it("2 by 4 bench stays a size, and six spoken cubbies stay six bays", () => {
    const bench = usd("2 by 4 bench");
    assert.equal(countGrid("2 by 4 bench"), null);
    assert.deepEqual([bench.p.overall.width, bench.p.overall.height, bench.p.overall.depth], [2, 4, 4]);
    assert.equal(bench.price, 67.38);
    const wall = usd("toy cubby wall with 6 cubbies 48 wide 72 high 16 deep");
    assert.equal(countGrid("toy cubby wall with 6 cubbies 48 wide 72 high 16 deep"), null);
    assert.equal(wall.p.panels.filter((x) => x.type === "divider").length, 5);
  });
});

describe("a house brief that carries drawers keeps them when the prompt also says a grid", () => {
  for (const prompt of ["3 by 3 cubbies with drawers", "2 by 3 cubbies with 2 drawers", "3 by 2 cubes with bottom drawers"]) {
    it(prompt, () => {
      const { p, pl, g } = houseBrief(prompt);
      const direct = usd(prompt);
      assert.equal(p.panels.filter((x) => x.type === "divider").length, g.cols - 1, prompt);
      assert.equal(p.panels.filter((x) => x.drawerPart === "front").length, direct.p.panels.filter((x) => x.drawerPart === "front").length);
      assert.equal(pl.totals.pieces, direct.pl.totals.pieces, prompt);
      assert.ok(pl.bom.some((b) => /drawer slides/i.test(b.name)), `${prompt} lost its drawer slides on Buy`);
      for (const shelf of p.panels.filter((x) => x.type === "shelf")) {
        assert.equal(notchCount(shelf.cutNote), g.cols - 1, shelf.cutNote);
        const at = p.panels.filter((x) => x.type === "divider").map((d) => Math.round((d.position.x - shelf.position.x) * 16) / 16);
        const said = leftStations(shelf.cutNote).map((n) => Math.round(n * 16) / 16);
        assert.deepEqual(said, at, shelf.cutNote);
      }
    });
  }
});

describe("count grids keep drawers and doors in the grid's own cells", () => {
  const fronts = (p: { panels: Panel[] }) => p.panels.filter((x) => x.drawerPart === "front").length;

  it("plain 3 by 3 cubbies keeps the noun Cubbies, and the same Buy", () => {
    const { p, price, pl } = usd("3 by 3 cubbies 12 inch cubes");
    assert.match(headerTitle(p), /^Cubbies · /);
    assert.equal(price, 142.73);
    assert.equal(pl.totals.pieces, 9);
    assert.equal(pl.bom.length, 5);
    assert.equal(pl.instructions.length, 8);
  });

  for (const prompt of [
    "3 by 3 cubbies with drawers",
    "2 by 3 cubbies 2 drawers",
    "4 by 2 cubby with drawers",
    "3 by 2 cubes with bottom drawers",
    "4 by 3 cubes with top drawers",
    "3 across 2 tall compartments with 2 drawers",
    "hall 3 by 2 cubbies with bottom drawers",
    "2 by 4 cubes with three drawers",
  ]) {
    it(`${prompt} puts drawers in the named row on the real dividers`, () => {
      const g = countGrid(prompt)!;
      const { p, pl } = usd(prompt);
      const { p: brief } = houseBrief(prompt);
      const dividers = p.panels.filter((x) => x.type === "divider");
      const shelves = p.panels.filter((x) => x.type === "shelf");
      assert.equal(dividers.length, g.cols - 1, prompt);
      assert.ok(fronts(p) > 0, prompt);
      assert.equal(fronts(p), fronts(brief), prompt);
      assert.equal(p.panels.filter((x) => x.type === "door").length, 0, prompt);
      assert.ok(pl.bom.some((b) => /drawer slides/i.test(b.name)), prompt);
      const top = /top|upper/.test(prompt);
      const shelfY = Math.min(...shelves.map((s) => s.position.y));
      for (const f of p.panels.filter((x) => x.drawerPart === "front")) {
        assert.equal(f.position.y > shelfY, top, `${prompt} ${f.name} y ${f.position.y}`);
      }
      for (const shelf of shelves) {
        assert.equal(notchCount(shelf.cutNote), g.cols - 1, shelf.cutNote);
        const at = dividers.map((d) => Math.round((d.position.x - shelf.position.x) * 16) / 16);
        assert.deepEqual(leftStations(shelf.cutNote).map((n) => Math.round(n * 16) / 16), at, shelf.cutNote);
      }
    });
  }

  for (const prompt of [
    "cabinet 3 by 2 compartments with doors",
    "2 by 3 cells with doors",
    "wardrobe with 3 by 2 cubbies",
    "wardrobe 2 by 2 compartments",
  ]) {
    it(`${prompt} hangs a door on each cell`, () => {
      const g = countGrid(prompt)!;
      const { p } = usd(prompt);
      assert.equal(p.kind, "closet", headerTitle(p));
      assert.equal(p.panels.filter((x) => x.type === "divider").length, g.cols - 1);
      assert.equal(p.panels.filter((x) => x.type === "door").length, g.cols * g.rows);
      assert.equal(fronts(p), 0);
      for (const shelf of p.panels.filter((x) => x.type === "shelf")) {
        assert.equal(notchCount(shelf.cutNote), g.cols - 1, shelf.cutNote);
      }
    });
  }

  it("a dresser with no grid, a cube size with no grid, and a drawer grid stay put", () => {
    const dresser = usd("dresser with 3 drawers");
    assert.equal(dresser.price, 218.16);
    assert.equal(dresser.pl.totals.pieces, 20);
    assert.equal(dresser.pl.bom.length, 9);
    assert.equal(dresser.pl.instructions.length, 10);
    assert.equal(fronts(dresser.p), 3);
    assert.match(headerTitle(dresser.p), /^Dresser · /);
    const cubes = usd("12 inch cubes with drawers");
    assert.equal(countGrid("12 inch cubes with drawers"), null);
    assert.equal(cubes.price, 179.73);
    assert.equal(cubes.pl.totals.pieces, 20);
    assert.equal(fronts(cubes.p), 3);
    const bank = usd("2 x 4 drawers");
    assert.equal(bank.price, 348.01);
    assert.equal(bank.pl.totals.pieces, 46);
    assert.equal(fronts(bank.p), 8);
    const bench = usd("2 by 4 bench");
    assert.equal(bench.price, 67.38);
    assert.equal(bench.pl.totals.pieces, 11);
  });
});

describe("the live house brief uses the same grid", () => {
  it("briefs that carry drawers or doors and cubbies N keep the grid's dividers", async () => {
    (globalThis as { window?: unknown }).window = { setTimeout, clearTimeout, atob, btoa, location: { search: "" } };
    const { runYardPrompt } = await import("../../components/workspace/run-prompt.ts");
    const { useYard } = await import("./store.ts");
    const cases = [
      { prompt: "3 by 3 cubbies with drawers", drawers: 3, doors: 0, dividers: 2 },
      { prompt: "cabinet 3 by 2 compartments with doors", drawers: 0, doors: 6, dividers: 2 },
      { prompt: "2 by 3 cells with doors", drawers: 0, doors: 6, dividers: 1 },
    ];
    for (const c of cases) {
      const parsed = parseBrief(c.prompt);
      assert.ok(parsed?.unit.grid, c.prompt);
      const g = parsed!.unit.grid!;
      const brief = {
        program: parsed!.program,
        name: parsed!.name,
        opening: parsed!.opening,
        unit: {
          width: parsed!.unit.width,
          height: parsed!.unit.height,
          depth: parsed!.unit.depth,
          cubbies: g.cols * g.rows,
          drawersPerBank: c.drawers || undefined,
          doors: c.doors > 0,
          centered: true as const,
        },
      };
      await runYardPrompt(c.prompt, {
        fresh: true,
        ai: {
          lookupRecipe: (async () => ({ ok: false })) as never,
          hintSubject: (async () => ({ summary: "", subject: "" })) as never,
          interpretPrompt: (async () => ({ ok: false })) as never,
          briefHousePrompt: (async () => ({ ok: true, brief })) as never,
          proposeRecipeFn: (async () => ({ status: "quiet" })) as never,
        },
      });
      const p = useYard.getState().project;
      const direct = usd(c.prompt);
      assert.equal(p.panels.filter((x) => x.type === "divider").length, c.dividers, c.prompt);
      assert.equal(p.panels.filter((x) => x.drawerPart === "front").length, c.drawers, c.prompt);
      assert.equal(p.panels.filter((x) => x.type === "door").length, c.doors, c.prompt);
      assert.equal(p.panels.length, direct.p.panels.length, c.prompt);
      for (const shelf of p.panels.filter((x) => x.type === "shelf")) {
        const at = p.panels.filter((x) => x.type === "divider").map((d) => Math.round((d.position.x - shelf.position.x) * 16) / 16);
        assert.deepEqual(leftStations(shelf.cutNote).map((n) => Math.round(n * 16) / 16), at, shelf.cutNote);
      }
    }
  });
});

describe("a count grid's fronts follow the row the prompt names, and a door named as the place is no front", () => {
  const doorsAt = (p: { panels: Panel[] }) => p.panels.filter((x) => x.type === "door").map((d) => d.position.y);
  const frontsAt = (p: { panels: Panel[] }) => p.panels.filter((x) => x.drawerPart === "front").map((d) => d.position.y);

  for (const [prompt, n] of [
    ["3 by 3 cubbies with doors on the bottom row", 3],
    ["3 by 3 cubby bookcase with doors on the bottom", 3],
    ["3 by 3 cubbies with bottom doors", 3],
    ["3 by 3 cubbies with doors on top", 3],
    ["3 by 3 cubbies with drawers on top and doors on the bottom", 3],
    ["cabinet 3 by 2 compartments with doors on the bottom", 3],
  ] as const) {
    it(`${prompt} hangs ${n} doors on that row only`, () => {
      const { p, pl } = usd(prompt);
      const ys = doorsAt(p);
      assert.equal(ys.length, n, headerTitle(p));
      assert.equal(new Set(ys).size, 1, `${prompt} doors on rows ${ys}`);
      const top = /doors on (?:the )?top|top doors/.test(prompt);
      const shelves = p.panels.filter((x) => x.type === "shelf").map((s) => s.position.y);
      assert.equal(ys[0] > Math.max(...shelves), top, prompt);
      assert.match(pl.bom.find((b) => /hinges/i.test(b.name))?.notes ?? "", new RegExp(`for ${n} doors`));
    });
  }

  it("doors on the top row and drawers on the bottom put each front on its own row", () => {
    const { p } = usd("4 by 3 cubbies with doors on the top row and drawers on the bottom");
    const shelves = p.panels.filter((x) => x.type === "shelf").map((s) => s.position.y);
    assert.ok(frontsAt(p).length > 0);
    for (const y of frontsAt(p)) assert.ok(y < Math.min(...shelves), `drawer front at ${y}`);
    assert.equal(doorsAt(p).length, 4);
    for (const y of doorsAt(p)) assert.ok(y > Math.max(...shelves), `door at ${y}`);
  });

  for (const prompt of ["over the door 2 by 4 shelves", "behind the door 2 by 4 shelves", "back of door 2 by 5 shelves"]) {
    it(`${prompt} buys no cabinet door`, () => {
      const { p, pl } = usd(prompt);
      assert.equal(doorsAt(p).length, 0, headerTitle(p));
      assert.ok(!pl.bom.some((b) => /hinge|pull/i.test(b.name)), prompt);
    });
  }

  it("a grid with fronts never says it is an open cubby wall; a plain grid still does", () => {
    for (const prompt of ["cabinet 3 by 2 compartments with doors", "3 by 3 cubbies with drawers", "2 by 3 cells with doors"]) {
      const { p } = usd(prompt);
      assert.ok(!p.notes?.some((n) => /open cubby wall/i.test(n)), `${prompt}: ${p.notes?.[0]}`);
    }
    assert.ok(usd("3 by 3 cubbies").p.notes?.some((n) => /Open cubby wall/.test(n)));
  });

  it("inset grid doors are never said to stand proud; the overlay drawer fronts still are", () => {
    const { p, pl } = usd("3 by 3 cubbies with drawers and doors");
    const said = [...(p.notes ?? []), pl.instructions[0]?.description ?? ""].join(" ");
    assert.ok(!/doors and drawer fronts stand proud/i.test(said), said);
    assert.match(said, /drawer fronts stand proud/i);
  });
});
