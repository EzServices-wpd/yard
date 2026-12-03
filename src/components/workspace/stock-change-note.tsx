"use client";

import { useSyncExternalStore } from "react";
import { dismissStockChange, stockChangeNow, subscribeStockChange, undoStockChange, type PartDelta } from "./stock-change";
import { STOCK_CHANGE_TEXT as T } from "./stock-change-strings";

const SHOW = 4;
const names = (list: PartDelta[]) => {
  const out = list.slice(0, SHOW).map((p) => (p.n > 1 ? `${p.name} ×${p.n}` : p.name)).join(", ");
  return list.length > SHOW ? `${out} +${list.length - SHOW}` : out;
};

/**
 * What a stock switch changed, as one small row under the prompt bar's controls. It sits in the flow, so it never covers
 * the model (the Stock panel closes on a new build, so it cannot live there, and the bench top already holds the orbit
 * hint). The live region stays mounted and empty until there is something to say. Plain text, no motion; Undo and
 * Dismiss are 44 px targets.
 */
export function StockChangeNote() {
  const c = useSyncExternalStore(subscribeStockChange, stockChangeNow, stockChangeNow);
  return (
    <div role="status" aria-live="polite" data-yard-stock-change={c ? "1" : undefined}>
      {c && (
        <div className="mt-2 flex items-start rounded-md border border-border bg-surface text-fg sm:max-w-md">
          <div className="min-w-0 flex-1 py-1.5 pl-3 text-xs leading-snug">
            <p className="font-medium">
              {T.switched(c.stock)} · <span className="font-mono">{c.from} → {c.to}</span> {T.parts(c.to)}
            </p>
            {c.added.length > 0 && <p className="mt-0.5 text-muted"><span className="text-fg">{T.added}:</span> {names(c.added)}</p>}
            {c.removed.length > 0 && <p className="mt-0.5 text-muted"><span className="text-fg">{T.removed}:</span> {names(c.removed)}</p>}
          </div>
          <button type="button" data-yard-stock-undo onClick={undoStockChange} className="inline-flex h-11 min-w-11 items-center px-2.5 text-xs font-medium text-mark">
            {T.undo}
          </button>
          <button type="button" data-yard-stock-dismiss aria-label={T.dismiss} onClick={dismissStockChange} className="grid size-11 place-items-center text-muted hover:text-fg">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
