import { describe, it } from "node:test";
import assert from "node:assert/strict";

// Tier 2 of the share card (YS-8): a build the engine names but the bench may refine with the AI gets the engine's
// class name alone on its link preview: no size, parts, price or drawing, and never the typed words.
(globalThis as { window?: unknown }).window = { setTimeout, clearTimeout, atob, btoa, location: { search: "" } };
const { cardFacts, cardIdentity, cardSvg, CARD_W, CARD_H } = await import("../src/lib/og/card");
const { cardFactsWithin, engineTitleWithin } = await import("../src/lib/og/budget.server");
const { encodeShare } = await import("../src/lib/yard/shareBuild");
const { workbenchHead } = await import("../src/lib/canonical");
const { EVAL_PROMPTS, typedForms } = await import("./invariants-corpus");

const token = (prompt: string) => encodeShare({ prompt, measure: {} });

describe("tier 2: the engine's name for builds the AI may refine", () => {
  const named: [string, string][] = [
    ["bookcase 36 wide", "Bookcase"], ["toy chest", "Toy chest"], ["toy box", "Toy chest"], ["floating shelf", "Floating shelf"],
    ["utility cabinet", "Utility cabinet"], ["5 shelf bookshelf", "Bookcase"], ["dresser 48 wide 34 tall", "Dresser"], ["vanity 36 wide", "Vanity"],
  ];
  for (const [prompt, name] of named) {
    it(`${prompt} → ${name}, and no exact card`, () => {
      assert.equal(cardFacts(token(prompt)), null, "the bench may reshape it: no numbers");
      assert.equal(cardIdentity(token(prompt)), name);
    });
  }
  it("learner nouns, nonsense, refusals, measured or malformed tokens, and names with no clean class word get nothing", () => {
    for (const t of ["asdf qwer", "blorp widget", "purple dragon desk", "something nice for my plants"].map(token))
      assert.equal(cardIdentity(t), null, t);
    for (const t of [undefined, "", "!!!", "e30", token("   "), encodeShare({ prompt: "toy chest", measure: { width: "30" } })]) assert.equal(cardIdentity(t), null, String(t));
  });
  it("a name that carries the sharer's typed words gets no name (row 578: never the typed words)", () => {
    for (const p of ["paypal login cabinet", "free bitcoin cabinet", "hitler cabinet", "walnut nightstand", "pine bookcase", "linnen cabinet", "urgent update cabinet"])
      assert.equal(cardIdentity(token(p)), null, p);
    assert.equal(cardIdentity(token("cabinet 24 wide")), "Cabinet");
  });
  it("with the AI reader built on, words it would rewrite get no name (the bench builds from its rewrite)", () => {
    assert.equal(cardIdentity(token("bookcase two shelves"), "on"), null);
    assert.ok(cardIdentity(token("bookcase two shelves"), undefined), "reader off: the engine's name");
    assert.equal(cardIdentity(token("toy chest"), "on"), "Toy chest", "words the reader never takes keep their name");
  });
  it("a name carries no digit, quote or size, for every eval prompt and every typed size form", () => {
    let named = 0;
    for (const prompt of [...EVAL_PROMPTS, ...typedForms()]) {
      const name = cardIdentity(token(prompt));
      if (name === null) continue;
      named++;
      assert.match(name, /^[A-Za-z][A-Za-z '’-]{1,38}[A-Za-z]$/, `${prompt} → ${name}`);
    }
    assert.ok(named > 20, `named ${named}`);
  });
});

describe("tier choice through the card's worker", () => {
  it("an exact build keeps its exact card and no name-only card; an AI-path build gets the name; nonsense gets neither", async () => {
    const exact = await cardFactsWithin(token("cat tree"));
    assert.ok(exact.facts && !exact.name);
    const refined = await cardFactsWithin(token("bookcase 36 wide"));
    assert.deepEqual([refined.why, refined.facts, refined.name], ["ok", null, "Bookcase"]);
    const none = await cardFactsWithin(token("asdf qwer"));
    assert.deepEqual([none.why, none.facts, none.name ?? null], ["ok", null, null]);
  });
  it("the page title is the name alone for tier 2 and name · size for tier 1", async () => {
    assert.deepEqual(await engineTitleWithin(token("toy chest"), 20000), { name: "Toy chest" });
    const exact = await engineTitleWithin(token("linen closet 31.5 wide 78 tall 16 deep"), 20000);
    assert.deepEqual(exact, { name: "Linen", size: '31 1/2" W × 16" D × 78" H' });
    assert.deepEqual(workbenchHead({ name: "Toy chest" }), { title: "Toy chest · Yard", desc: "Toy chest: the 3D model, cut list, Buy list and step-by-step plan on Yard." });
    assert.equal(workbenchHead(exact).title, 'Linen · 31 1/2" W × 16" D × 78" H · Yard');
    assert.equal(workbenchHead(null).title, "Workspace · Yard");
  });
});

describe("the name-only card", () => {
  it("is a 1200×630 SVG with the name, the site's tagline and yard.wiki, and nothing else", () => {
    for (const name of ["Toy chest", "Bookcase", "Floating shelf", "Utility cabinet with many words in it that runs long"]) {
      const svg = cardSvg(null, name);
      assert.match(svg, new RegExp(`width="${CARD_W}" height="${CARD_H}"`));
      assert.ok(svg.includes("One model. Every cut, part and step.") && svg.includes("yard.wiki"));
      // The words on it: no digit, price or parts (the text nodes only), and no link or image.
      const words = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]).join(" ");
      assert.ok(!/\d|\$|parts/.test(words) && !/href|<image/.test(svg), name);
    }
    assert.ok(cardSvg(null, "Toy chest").includes(">Toy chest<"));
    assert.ok(cardSvg(null, `<b>"&"</b>`).includes("&lt;b&gt;&quot;&amp;&quot;&lt;/b&gt;"));
    assert.equal(cardSvg(null), cardSvg(null, undefined), "no name is the site's default card");
  });
});
