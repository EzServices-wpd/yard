import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { YardDelete } from "../../components/workspace/yard-delete.tsx";
import { PieceRemove } from "../../components/workspace/piece-remove.tsx";

const row = (armedId: string | null) =>
  renderToStaticMarkup(createElement(YardDelete, { id: "local:a", armedId, setArmedId: () => {}, onRemove: () => {} }));

describe("saved-yard delete markup (taps, Escape and blur are in scripts/e2e/yards-menu-delete.py)", () => {
  it("idle: named Remove, not armed, an empty polite live region", () => {
    const html = row(null);
    assert.match(html, /aria-label="Remove"/);
    assert.match(html, /data-yard-yard-delete="idle"/);
    assert.match(html, /<span role="status" aria-live="polite" class="sr-only"><\/span>/);
    assert.doesNotMatch(html, /bg-danger/);
  });

  it("armed: named Tap again to remove, red fill, announced; another row's arming leaves this one idle", () => {
    const html = row("local:a");
    assert.match(html, /aria-label="Tap again to remove"/);
    assert.match(html, /data-yard-yard-delete="armed"/);
    assert.match(html, /bg-danger text-white/);
    assert.match(html, /aria-live="polite" class="sr-only">Tap again to remove</);
    assert.match(row("local:b"), /data-yard-yard-delete="idle"/);
    assert.match(row("remote:a"), /data-yard-yard-delete="idle"/); // one yard in both lists is two rows
  });

  it("the piece Remove announces its armed state too", () => {
    const html = renderToStaticMarkup(createElement(PieceRemove, { onRemove: () => {} }));
    assert.match(html, /data-yard-remove="idle"/);
    assert.match(html, /aria-live="polite" class="sr-only"><\/span>/);
  });
});
