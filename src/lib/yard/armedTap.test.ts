import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { armedTap } from "./armedTap.ts";

describe("armed tap", () => {
  it("fires on the second tap only", () => {
    const fired = mock.fn();
    const states: boolean[] = [];
    const t = armedTap(fired, (a) => states.push(a));
    t.tap();
    assert.equal(fired.mock.callCount(), 0);
    t.tap();
    assert.equal(fired.mock.callCount(), 1);
    assert.deepEqual(states, [true, false]);
    t.tap(); // armed again, not fired
    assert.equal(fired.mock.callCount(), 1);
  });

  it("disarms after the wait and on cancel, so a late tap only re-arms", () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
      const fired = mock.fn();
      const states: boolean[] = [];
      const t = armedTap(fired, (a) => states.push(a), 3000);
      t.tap();
      mock.timers.tick(2999);
      assert.deepEqual(states, [true]);
      mock.timers.tick(1);
      assert.deepEqual(states, [true, false]);
      t.tap();
      assert.equal(fired.mock.callCount(), 0);
      t.cancel();
      t.tap();
      assert.equal(fired.mock.callCount(), 0);
      assert.deepEqual(states, [true, false, true, false, true]);
    } finally {
      mock.timers.reset();
    }
  });
});
