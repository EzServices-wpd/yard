/**
 * Span notes name what the build carries. Bookcases and book shelves keep the books wording.
 * Every other class gets a plain load reason. A top or a drawer-bay plate is not a book shelf.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateFromPrompt } from "./promptMain.ts";
import { spanFindings } from "./spanCheck.ts";

const BOOK_LINE =
  'Center divider under the shelves: 34 1/2" is a long span for 3/4" plywood (books want about 30" between supports), so a divider stands in the middle and every shelf span is 16 7/8" or less.';
const LOADED_LINE =
  'Center divider under the shelves: 34 1/2" is a long span for 3/4" plywood (a loaded shelf wants about 30" between supports), so a divider stands in the middle and every shelf span is 16 7/8" or less.';

const divider = (prompt: string) => (generateFromPrompt(prompt).notes ?? []).find((n) => n.startsWith("Center divider under the shelves:"));
const warnings = (prompt: string) => spanFindings(generateFromPrompt(prompt)).map((f) => `${f.name}: ${f.message}`);

describe("span reason follows the build class and the part", () => {
  it("a bookcase keeps the books wording, byte for byte", () => {
    assert.equal(divider("bookcase"), BOOK_LINE);
    assert.equal(divider("bookshelf 36 wide"), BOOK_LINE);
    assert.equal(divider("book shelf 36 wide"), BOOK_LINE);
    const corner = warnings("corner bookshelf 60 wide 84 tall").join("\n");
    assert.match(corner, /A shelf of books wants that thickness held about every/);
    assert.doesNotMatch(corner, /under load|loaded shelf/);
  });

  it("a linen closet, a cabinet, and a kitchen cart name a loaded shelf, not books", () => {
    for (const q of ["linen closet 36x78x16.75", "cabinet 36x60x16.75", "file cabinet 36x30x16.75", "kitchen cart 36x33x16"]) {
      assert.equal(divider(q), LOADED_LINE, q);
      assert.equal((generateFromPrompt(q).notes ?? []).some((n) => /books want|shelf of books/i.test(n)), false, q);
    }
  });

  it("a dresser drawer-bay bottom warns about that part, and an open shelf on the same kind of build warns about load", () => {
    const dresser = warnings("dresser 48 wide 40 tall 20 deep with 3 drawers and 2 doors");
    assert.ok(dresser.some((m) => m.startsWith("Drawer bay bottom:")));
    for (const m of dresser.filter((m) => m.startsWith("Drawer bay bottom:"))) {
      assert.match(m, /The drawer bay bottom wants that thickness held about every/);
      assert.doesNotMatch(m, /book/i);
    }
    const island = warnings("butcher block island 48 by 24");
    const shelf = island.find((m) => m.startsWith("Shelf:"));
    const bay = island.find((m) => m.startsWith("Drawer bay bottom:"));
    assert.ok(shelf && /A shelf under load wants that thickness held about every/.test(shelf), shelf);
    assert.ok(bay && /The drawer bay bottom wants that thickness held about every/.test(bay), bay);
    assert.equal(island.some((m) => /book/i.test(m)), false);
  });

  it("a bookshelf synonym stays on books; a book nook bench and a record shelf do not", () => {
    assert.match(divider("bookshelf") ?? "", /books want about 30"/);
    for (const q of ["book nook bench", "record shelf", "record shelf 36 wide"]) {
      const notes = (generateFromPrompt(q).notes ?? []).join("\n");
      const found = warnings(q).join("\n");
      assert.doesNotMatch(notes, /books want about|shelf of books/i, q);
      assert.doesNotMatch(found, /books want about|shelf of books/i, q);
    }
  });

  it("a shelf the user called a cookbook, textbook, or book shelf keeps books; a coop floor is not a shelf", () => {
    for (const q of ["cookbook shelf 60 wide", "textbook shelf 60 wide", "novel shelf 72 wide", "desk with a bookshelf 72 wide", "pantry for cookbooks 48 wide"]) {
      assert.match(divider(q) ?? "", /books want about 30"/, q);
    }
    const floor = warnings("chicken coop 96 wide").find((m) => m.startsWith("Floor:")) ?? "";
    assert.match(floor, /The floor wants that thickness held about every/);
    assert.doesNotMatch(floor, /shelf|book/i);
  });
});
