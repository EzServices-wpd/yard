/**
 * A one-tap destructive control arms first: the first tap arms it, a second tap within `ms` fires it, and
 * it disarms by itself (or on `cancel`). Framework-free so the rule is testable; `ArmedButton` wires it.
 */
export function armedTap(fire: () => void, onArmed: (armed: boolean) => void, ms = 3000) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let armed = false;
  const set = (v: boolean) => {
    armed = v;
    if (timer) clearTimeout(timer);
    timer = v ? setTimeout(() => set(false), ms) : null;
    onArmed(v);
  };
  return {
    tap() {
      if (!armed) return set(true);
      set(false);
      fire();
    },
    cancel: () => armed && set(false),
  };
}
