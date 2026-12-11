"use client";

import { useEffect, useMemo, useState } from "react";
import { armedTap } from "@/lib/yard/armedTap";

/** The picked piece's red Remove: the first tap arms it, a second tap removes (Undo and Ctrl+Z still bring it back). */
export function PieceRemove({ onRemove }: { onRemove: () => void }) {
  const [armed, setArmed] = useState(false);
  const tap = useMemo(() => armedTap(onRemove, setArmed), [onRemove]);
  useEffect(() => () => void tap.cancel(), [tap]);
  return (
    <>
      <button
        type="button"
        data-yard-remove={armed ? "armed" : "idle"}
        onClick={tap.tap}
        onBlur={tap.cancel}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !armed) return;
          e.stopPropagation(); // disarm only
          tap.cancel();
        }}
        className={`shrink-0 rounded-full px-2.5 py-1 text-xs hover:bg-elevated ${armed ? "bg-danger text-white" : "text-danger"}`}
      >
        {armed ? "Tap again to remove" : "Remove"}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {armed ? "Tap again to remove" : ""}
      </span>
    </>
  );
}
