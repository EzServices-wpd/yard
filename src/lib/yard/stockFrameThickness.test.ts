/**
 * A trailing stock thickness on a legged frame is not a leg height and not a depth.
 * The frame keeps the footprint and the class height. A real third number stays the height.
 * A tray is not that frame.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { headerTitle } from "./pdf.ts";

const near = (a: number, b: number) => Math.abs(a - b) < 0.08;

function frame(q: string) {
  const p = generateFromPrompt(q);
  const top = p.panels.find((x) => x.type === "top" || /^(?:top|seat|desktop)$/i.test(x.name));
  const legs = p.panels.filter((x) => /\bleg\b/i.test(x.name));
  const aprons = p.panels.filter((x) => /apron/i.test(x.name));
  const side = aprons.find((x) => /left/i.test(x.name));
  return { p, top, legs, aprons, side, header: headerTitle(p, { features: false }) };
}

describe("stock thickness on a frame is not an axis", () => {
  it("coffee table 40 x 20 x 1.5 is one W × D × H phrase, with real aprons inside the top", () => {
    const got = frame("coffee table 40 x 20 x 1.5");
    const bare = frame("coffee table 40 x 20");
    assert.equal((got.p.name.match(/×/g) ?? []).length, 2, got.p.name);
    assert.match(got.header, /40" W × 20" D × 18" H/, got.header);
    assert.ok(near(got.p.overall.width, 40) && near(got.p.overall.depth, 20) && near(got.p.overall.height, bare.p.overall.height), JSON.stringify(got.p.overall));
    assert.ok(got.legs.length >= 4 && got.legs.every((leg) => leg.size.height > 12 && leg.size.height > leg.size.depth), JSON.stringify(got.legs[0]?.size));
    assert.ok(near(got.legs[0].size.height, bare.legs[0].size.height));
    assert.ok(got.aprons.length >= 4);
    for (const apron of got.aprons) assert.ok(apron.size.height >= 2.25 && apron.size.height <= 4, JSON.stringify(apron.size));
    assert.ok(got.side && got.top && got.side.size.depth < got.top.size.depth - got.legs[0].size.depth, JSON.stringify(got.side.size));
  });

  it("a synonym, cocktail table, is the same frame, and a bench keeps its class aprons", () => {
    const coffee = frame("coffee table 40 x 20 x 1.5");
    const cocktail = frame("cocktail table 40 x 20 x 1.5");
    assert.equal(cocktail.p.fitted?.program, "table");
    assert.ok(near(cocktail.p.overall.height, coffee.p.overall.height) && near(cocktail.legs[0].size.height, coffee.legs[0].size.height));
    assert.ok(cocktail.aprons.every((apron) => apron.size.height >= 2.25 && apron.size.height <= 4));
    const bench = frame("bench 48 x 14 x 1.5");
    const plain = frame("bench 48 x 14");
    assert.equal(bench.p.fitted?.program, "bench");
    assert.ok(near(bench.p.overall.height, plain.p.overall.height));
    assert.ok(bench.aprons.every((apron) => apron.size.height >= 3 && apron.size.height <= 4));
    assert.ok(bench.side && bench.top && bench.side.size.depth < bench.top.size.depth);
  });

  it("a true height stays the height, and a tray is not a table", () => {
    const table = frame("table 40 x 20 x 18");
    assert.ok(near(table.p.overall.height, 18), JSON.stringify(table.p.overall));
    assert.ok(table.legs[0].size.height > 12);
    const tray = frame("tray 20 x 14 x 1.5");
    assert.notEqual(tray.p.fitted?.program, "table");
    assert.equal(tray.aprons.length, 0);
    assert.doesNotMatch(tray.p.name, /table/i);
  });

  it("the invented height says it is assumed, and the thickness is read back with the real top thickness", () => {
    for (const q of ["coffee table 40 x 20 x 1.5", "cocktail table 40 x 20 x 1.5", "side table 18 x 18 x 1", "dining table 72 x 36 x 1.5"]) {
      const got = frame(q);
      const notes = got.p.notes ?? [];
      assert.ok(notes.some((n) => /^Assumed [\d ./]+" tall — type a height to lock it\.$/.test(n)), `${q}: ${notes.join(" | ")}`);
      assert.match(headerTitle(got.p), /\(H assumed\)/, q);
      const read = notes.find((n) => /as board thickness, not height/.test(n));
      assert.ok(read, `${q}: ${notes.join(" | ")}`);
      assert.match(read!, /The top is 3\/4" thick\.$/, read);
      assert.ok(near(got.top!.size.height, 0.75), JSON.stringify(got.top!.size));
    }
    const bench = frame("bench 48 x 14 x 1.5");
    assert.ok((bench.p.notes ?? []).some((n) => /^Read 1 1\/2" as board thickness, not height\. The seat is 3\/4" thick\.$/.test(n)));
  });

  it("a stacked top names no thickness, and a true height or a plain table says no thickness note", () => {
    const ottoman = frame("ottoman 30 x 20 x 1.5");
    assert.ok((ottoman.p.notes ?? []).some((n) => /^Read 1 1\/2" as board thickness, not height\.$/.test(n)), (ottoman.p.notes ?? []).join(" | "));
    for (const q of ["table 40 x 20 x 18", "coffee table 40 x 20", "bench 48 x 14 x 17", "desk 48 x 24 x 1.5"]) {
      assert.ok(!(frame(q).p.notes ?? []).some((n) => /as board thickness/.test(n)), q);
    }
  });

  it("inch marks and a stacked 1.5 read the same: assumed height and a thickness note", () => {
    const got = frame('coffee table 40" x 20" x 1.5"');
    const notes = got.p.notes ?? [];
    assert.ok(notes.some((n) => /^Assumed [\d ./]+" tall — type a height to lock it\.$/.test(n)), notes.join(" | "));
    assert.ok(notes.some((n) => /^Read 1 1\/2" as board thickness, not height\. The top is 3\/4" thick\.$/.test(n)), notes.join(" | "));
    assert.match(headerTitle(got.p), /\(H assumed\)/);
  });
});
