import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeBudget } from "../../../src"
import { skipDdrStrobe, solveDdrStrobe } from "../../fixtures/solve-ddr-strobe"

test.skipIf(skipDdrStrobe)(
  "one clock shift must work for both data lanes in the same transient",
  async () => {
    const channel = await solveDdrStrobe({ slowStrobe: false, lanes: 2 })
    const input = {
      channels: [channel],
      setupSeconds: 0,
      holdSeconds: 0,
      uncertaintySeconds: 0,
    }
    const probe = ["DATA_0_DIE", "DATA1_0_DIE"]
    const [a, b] = probe.map((name) => strobeBudget({ ...input, probe: name }))
    assert.equal(a.status, "evaluated")
    assert.equal(b.status, "evaluated")
    const both = strobeBudget({ ...input, probe })
    assert.equal(both.status, "evaluated")
    assert.equal(both.limiting.setup.probe, probe[1])
    assert.equal(both.limiting.hold.probe, probe[0])
    assert.equal(
      both.minimumDataMarginV,
      Math.min(a.minimumDataMarginV, b.minimumDataMarginV),
    )
    assert.ok(a.setupSlackSeconds > b.setupSlackSeconds)
    assert.ok(a.holdSlackSeconds < b.holdSlackSeconds)
    assert.deepEqual(both.shiftSeconds, {
      earliest: -b.setupSlackSeconds,
      latest: a.holdSlackSeconds,
    })
    // Using both available intervals on lane zero leaves no phase adjustment for lane one.
    const tight = {
      ...input,
      setupSeconds: a.setupSlackSeconds,
      holdSeconds: a.holdSlackSeconds,
    }
    const closed = strobeBudget({ ...tight, probe })
    assert.equal(closed.status, "evaluated")
    assert.equal(closed.shiftSeconds, undefined)
    for (const invalid of [[], [probe[0], probe[0]], [...probe, "missing"]]) {
      assert.deepEqual(strobeBudget({ ...input, probe: invalid }), {
        status: "unavailable",
        reason: "coverage",
      })
    }
    assert.deepEqual(strobeBudget({ ...input, probe: [probe[0], "DATA1_0"] }), {
      status: "unavailable",
      reason: "strobe",
    })
  },
  120_000,
)
