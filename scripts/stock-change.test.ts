// Item 3: after a stock or thickness switch the bench says what changed (parts added/removed, the count) with an Undo that
// restores the exact previous build. Renders the real Measure panel and the real note; presses the real buttons.
import { test } from "node:test";
import assert from "node:assert/strict";

class N {
  childNodes: N[] = []; parentNode: N | null = null; attrs = new Map<string, string>(); style: Record<string, unknown> = { setProperty() {} };
  namespaceURI = "http://www.w3.org/1999/xhtml"; text = "";
  constructor(public nodeType: number, public nodeName: string, public ownerDocument: unknown) {}
  addEventListener() {} removeEventListener() {}
  get tagName() { return this.nodeName; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get options() { return this.childNodes; }
  appendChild(c: N) { c.parentNode?.removeChild(c); this.childNodes.push(c); c.parentNode = this; return c; }
  insertBefore(c: N, r: N | null) { if (!r) return this.appendChild(c); c.parentNode?.removeChild(c); this.childNodes.splice(this.childNodes.indexOf(r), 0, c); c.parentNode = this; return c; }
  removeChild(c: N) { this.childNodes.splice(this.childNodes.indexOf(c), 1); c.parentNode = null; return c; }
  setAttribute(k: string, v: string) { this.attrs.set(k, String(v)); }
  removeAttribute(k: string) { this.attrs.delete(k); }
  getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  set textContent(v: string) { this.childNodes = []; this.text = v; }
  set nodeValue(v: string) { this.text = v; }
  all(k: string): N[] { return this.childNodes.flatMap((c) => [...(c.attrs.has(k) ? [c] : []), ...c.all(k)]); }
  words(): string { return this.text + this.childNodes.map((c) => c.words()).join(""); }
}
const doc = Object.assign(new N(9, "#document", null), { createElement: (t: string) => new N(1, t.toUpperCase(), doc), createElementNS: (_: string, t: string) => new N(1, t.toUpperCase(), doc), createTextNode: (t: string) => Object.assign(new N(3, "#text", doc), { text: t }) });
doc.ownerDocument = doc;
Object.assign(globalThis, { document: doc, window: Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }), HTMLElement: N, HTMLIFrameElement: class {}, IS_REACT_ACT_ENVIRONMENT: true, location: new URL("http://localhost/workspace") });

const React = await import("react");
const { createRoot } = await import("react-dom/client");
const { useYard } = await import("../src/lib/yard/store");
const { MeasurePanel } = await import("../src/components/workspace/measure-panel");
const { StockChangeNote } = await import("../src/components/workspace/stock-change-note");
const { diffCutLists, withStockChange } = await import("../src/components/workspace/stock-change");
const press = (n: N | undefined) => { assert.ok(n, "button rendered"); const k = Object.keys(n).find((x) => x.startsWith("__reactProps"))!; React.act(() => (n as unknown as Record<string, { onClick: () => void }>)[k].onClick()); };

function mount(prompt: string) {
  useYard.getState().generate(prompt);
  useYard.getState().makePlan();
  const host = doc.appendChild(doc.createElement("div"));
  const root = createRoot(host as unknown as HTMLElement);
  React.act(() => root.render(React.createElement(React.Fragment, null, React.createElement(MeasurePanel, { onBuilt() {} }), React.createElement(StockChangeNote))));
  press(host.all("data-yard-measure-tab").find((b) => b.getAttribute("data-yard-measure-tab") === "stock"));
  return { host, done: () => React.act(() => root.unmount()) };
}
const noteText = (host: N) => host.all("data-yard-stock-change").filter((n) => n.getAttribute("data-yard-stock-change") === "1").map((n) => n.words()).join("|");
const snapshot = () => { const s = useYard.getState(); return { project: s.project, pieces: s.plan!.totals.pieces, cost: s.plan!.totals.estCostUsd, cuts: s.plan!.cutList.map((c) => `${c.name}x${c.quantity}`).join() }; };

test("diffCutLists: by part name and quantity; a thinner board of the same part is no change", () => {
  const row = (name: string, quantity: number, thicknessIn = 0.75) => ({ id: name, name, quantity, lengthIn: 10, widthIn: 5, thicknessIn, material: "m" });
  const d = diffCutLists([row("Shelf", 3), row("Back", 1), row("Top", 1)], [row("Shelf", 2, 0.5), row("Back", 1), row("Rail", 1)]);
  assert.deepEqual(d.added, [{ name: "Rail", n: 1 }]);
  assert.deepEqual(d.removed, [{ name: "Shelf", n: 1 }, { name: "Top", n: 1 }]);
  assert.deepEqual(diffCutLists([row("Shelf", 3)], [row("Shelf", 3, 0.5)]), { added: [], removed: [] });
});

test("kitchen base 3/4 to 1/2 ply: the note names the added rail and the count; Undo restores the exact build and the open doors", () => {
  const { host, done } = mount("kitchen base cabinet 24 wide");
  useYard.getState().setFacesOpen(true);
  assert.equal(noteText(host), "", "no note on the first build");
  const before = snapshot();
  press(host.all("data-yard-thickness").find((b) => b.getAttribute("data-yard-thickness") === "plywood-1-2-4x8"));
  const after = snapshot();
  const text = noteText(host);
  assert.equal(after.pieces, before.pieces + 1);
  assert.match(text, new RegExp(`${before.pieces} → ${after.pieces}`));
  assert.match(text, /Added: Rail/);
  assert.doesNotMatch(text, /Removed/);
  press(host.all("data-yard-stock-undo")[0]);
  const back = snapshot();
  assert.equal(back.project, before.project, "the exact previous project, not a rebuild");
  assert.deepEqual([back.pieces, back.cost, back.cuts], [before.pieces, before.cost, before.cuts]);
  assert.equal(noteText(host), "", "Undo clears the note");
  assert.equal(useYard.getState().facesOpen, true, "the doors stay open through the switch and the Undo");
  done();
});

test("a switch that keeps the same parts shows no note; Dismiss and a new build clear one", () => {
  const { host, done } = mount("30x12x60 oak bookcase");
  const first = host.all("data-yard-stock").map((b) => b.getAttribute("data-yard-stock")!);
  const thick = host.all("data-yard-thickness").map((b) => b.getAttribute("data-yard-thickness")!);
  let sawNone = false, sawNote = false;
  for (const id of [...thick, ...first]) {
    if (id === useYard.getState().project.primaryMaterialId) continue;
    const b = host.all("data-yard-thickness").concat(host.all("data-yard-stock")).find((x) => (x.getAttribute("data-yard-thickness") ?? x.getAttribute("data-yard-stock")) === id)!;
    const was = useYard.getState().plan!.cutList.map((c) => `${c.name}x${c.quantity}`).join();
    press(b);
    const now = useYard.getState().plan!.cutList.map((c) => `${c.name}x${c.quantity}`).join();
    if (was === now) { sawNone = true; assert.equal(noteText(host), "", `same parts (${id}): nothing noted`); }
    else {
      sawNote = true;
      assert.notEqual(noteText(host), "", `different parts (${id}): noted`);
      press(host.all("data-yard-stock-dismiss")[0]);
      assert.equal(noteText(host), "", "Dismiss clears");
    }
  }
  assert.ok(sawNone, "the oak bookcase has a switch that keeps its parts");
  React.act(() => { useYard.getState().generate("kitchen base cabinet 24 wide"); });
  assert.equal(noteText(host), "", "a new build clears");
  done();
});

test("the count line says '1 part', never '1 parts' (a switch can leave one piece)", () => {
  const host = doc.appendChild(doc.createElement("div"));
  const root = createRoot(host as unknown as HTMLElement);
  React.act(() => root.render(React.createElement(StockChangeNote)));
  // A cutting board is one piece in sheet stock and stays one piece in 1×4. The member is not rebuilt into strips.
  useYard.getState().generate("cutting board");
  useYard.getState().makePlan();
  assert.equal(useYard.getState().plan!.totals.pieces, 1);
  React.act(() => withStockChange(() => { useYard.getState().generate("cutting board", "lumber-1x4-8", undefined, { restock: true, keepView: true }); useYard.getState().makePlan(); }));
  assert.equal(useYard.getState().plan!.totals.pieces, 1);
  assert.equal(noteText(host), "", "same one piece: nothing noted");
  // Landing on that one piece from a larger build still says "1 part".
  useYard.getState().generate("bookcase");
  useYard.getState().makePlan();
  const from = useYard.getState().plan!.totals.pieces;
  assert.ok(from > 1);
  React.act(() => withStockChange(() => { useYard.getState().generate("cutting board"); useYard.getState().makePlan(); }));
  assert.match(noteText(host), new RegExp(`${from} → 1 part(?!s)`));
  React.act(() => root.unmount());
});
