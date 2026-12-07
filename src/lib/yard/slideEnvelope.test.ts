/**
 * Sliding-door hardware stays inside the typed envelope.
 * A track on the carcass, or a leaf stepped past the front, must not change W, D, or H.
 * "slider doors" and "bypass doors" are the same ask. A sliding drawer or hinged doors are not.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { generateFromPrompt } from "./promptMain.ts";
import { buildPlan } from "./report.ts";
import { headerSize, typedAxesTalk } from "./headerSize.ts";
import { doorFaceAsk } from "./hingedLeaf.ts";
import { askedFeatures } from "./featureContract.ts";
import { overlaps } from "./overlaps.ts";

const near = (a: number, b: number) => Math.abs(a - b) < 1 / 16;

const textOf = (q: string) => {
  const p = generateFromPrompt(q);
  const plan = buildPlan(p);
  return [
    ...(p.notes ?? []),
    ...plan.instructions.map((s) => `${s.title} ${s.description}`),
    ...plan.bom.map((b) => `${b.name} ${b.notes ?? ""}`),
  ].join("\n");
};

test("sliding doors keep the typed envelope on every carcass, including slider and bypass synonyms", () => {
  const pairs: [string, string][] = [
    ["media cabinet 60 wide 22 tall 18 deep with sliding doors", "media cabinet 60 wide 22 tall 18 deep"],
    ["bookcase 36x72x12 with sliding doors", "bookcase 36x72x12"],
    ["sideboard 60x32x18 with sliding doors", "sideboard 60x32x18"],
    ["nightstand 28x18 with a sliding door", "nightstand 28x18"],
    ["wardrobe with sliding doors", "wardrobe"],
    ["wall cabinet with sliding doors", "wall cabinet"],
    ["bookcase with bypass doors", "bookcase"],
    ["cabinet with slider doors", "cabinet"],
    ["bookcase with slider doors", "bookcase"],
  ];
  for (const [q, plain] of pairs) {
    assert.equal(doorFaceAsk(q).sliding, true, q);
    assert.deepEqual(askedFeatures(q), ["sliding doors"], q);
    const p = generateFromPrompt(q);
    const plainP = generateFromPrompt(plain);
    const was = headerSize(plainP);
    const now = headerSize(p);
    const assumed = typedAxesTalk(plainP).assumed;
    const box = plainP.overall;
    // A typed axis, and an assumed axis the carcass already fills, stay the sibling's number. A proud overlay may come flush, and nothing grows.
    for (const a of ["width", "height", "depth"] as const) {
      if (!assumed[a] || near(was[a], box[a])) assert.ok(near(now[a], was[a]), `${q} ${a}: ${now[a]} vs ${was[a]}`);
      else assert.ok(now[a] <= was[a] + 1 / 16 && now[a] + 1 / 16 >= box[a], `${q} ${a}: ${now[a]} outside ${box[a]}…${was[a]}`);
    }
    const sides = p.panels.filter((x) => x.type === "upright");
    assert.ok(sides.length >= 2, q);
    const front = Math.min(...sides.map((s) => s.position.z)) + p.overall.depth;
    const cap = p.overall.height;
    const track = p.panels.find((x) => x.name === "Sliding track");
    assert.ok(track, q);
    assert.ok(track.position.y + track.size.height <= cap + 1 / 16, `${q}: track above the carcass`);
    assert.ok(track.position.z + track.size.depth <= front + 1 / 16, `${q}: track proud of the front`);
    for (const d of p.panels.filter((x) => x.name === "Sliding door" || x.type === "glass_panel")) {
      assert.ok(d.position.z + d.size.depth <= front + 1 / 16, `${q}: ${d.name} proud`);
    }
    const hit = overlaps(p).filter((s) => /Sliding door|Sliding track|Glass /.test(s));
    assert.deepEqual(hit, [], q);
    const doors = p.panels.filter((x) => x.name === "Sliding door").length;
    const said = textOf(q);
    if (doors >= 2) assert.match(said, /slide past each other/, q);
    else assert.doesNotMatch(said, /slide past each other/, q);
  }
});

test("a sliding drawer and hinged doors are not a sliding-door face", () => {
  for (const q of ["sliding drawer cabinet", "cabinet with a sliding drawer", "cabinet with hinged doors"]) {
    assert.equal(doorFaceAsk(q).sliding, false, q);
    assert.equal(askedFeatures(q).includes("sliding doors"), false, q);
    const p = generateFromPrompt(q);
    assert.equal(p.panels.some((x) => x.name === "Sliding track"), false, q);
    assert.doesNotMatch(textOf(q), /slide past each other/, q);
  }
});

test("shelf pins sit behind the inset sliding leaves, under the shelf", () => {
  for (const q of ["bookcase 36x72x12 with sliding doors", "cabinet with sliding doors", "cabinet 24 wide 30 tall 12 deep with a sliding door"]) {
    const p = generateFromPrompt(q);
    const pin = buildPlan(p).instructions.find((s) => /pin holes/.test(s.description ?? ""));
    assert.ok(pin, q);
    const m = /at those marked heights, ([\d ./]+)" from the front/.exec((pin.description ?? "").replace(/(\d)¼/g, "$1 1/4"));
    assert.ok(m, `${q}: ${pin.description}`);
    const inches = m[1].trim().split(" ").reduce((a, t) => a + (t.includes("/") ? Number(t.split("/")[0]) / Number(t.split("/")[1]) : Number(t)), 0);
    const front = Math.max(...p.panels.filter((x) => x.type === "upright").map((x) => x.position.z + x.size.depth));
    const leafBack = Math.min(...p.panels.filter((x) => x.name === "Sliding door").map((x) => x.position.z));
    const shelfFront = Math.max(...p.panels.filter((x) => x.type === "shelf").map((x) => x.position.z + x.size.depth));
    assert.ok(front - inches < leafBack - 1 / 16, `${q}: pin ${inches}" from the front is in the leaf path`);
    assert.ok(front - inches < shelfFront, `${q}: pin ${inches}" from the front is in front of the shelf`);
  }
});
