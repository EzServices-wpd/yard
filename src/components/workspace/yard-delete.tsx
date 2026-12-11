"use client";

import { useEffect, useMemo, useRef, type Dispatch, type SetStateAction } from "react";
import { armedTap } from "@/lib/yard/armedTap";

/**
 * The × on a saved yard: the first tap arms it (red), a second tap within 3 s deletes. `armedId` is held by the
 * list so only one × is armed at a time across both lists (ids are `local:…` / `remote:…`: one yard can be in both); Escape, blur, the timeout, or arming another row disarms.
 */
export function YardDelete({
  id,
  armedId,
  setArmedId,
  onRemove,
}: {
  id: string;
  armedId: string | null;
  setArmedId: Dispatch<SetStateAction<string | null>>;
  onRemove: () => void;
}) {
  const armed = armedId === id;
  const fire = useRef(onRemove);
  fire.current = onRemove; // the list passes a fresh closure each render; the timer must outlive it
  const tap = useMemo(
    () => armedTap(() => fire.current(), (a) => setArmedId((cur) => (a ? id : cur === id ? null : cur)), 3000),
    [id, setArmedId],
  );
  useEffect(() => {
    if (!armed) tap.cancel(); // another row armed: this row's own timer stops too
  }, [armed, tap]);
  useEffect(() => () => void tap.cancel(), [tap]);
  const label = armed ? "Tap again to remove" : "Remove";
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        data-yard-yard-delete={armed ? "armed" : "idle"}
        onClick={tap.tap}
        onBlur={tap.cancel}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !armed) return;
          e.stopPropagation(); // disarm only; the Options menu keeps its own Escape for when nothing is armed
          tap.cancel();
        }}
        className={`inline-grid size-11 shrink-0 place-items-center rounded-full text-sm ${armed ? "bg-danger text-white" : "text-faint hover:text-muted"}`}
      >
        <span aria-hidden="true">×</span>
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {armed ? label : ""}
      </span>
    </>
  );
}
