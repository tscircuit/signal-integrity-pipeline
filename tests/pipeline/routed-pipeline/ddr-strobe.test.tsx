import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeBudget } from "../../../src"
import { skipDdrStrobe, solveDdrStrobe } from "../../fixtures/solve-ddr-strobe"
import { assertDdrReceiverSwing } from "../../support/assert-ddr-receiver-swing"

test.skipIf(skipDdrStrobe)(
  "the typical 800 Mbps DDR strobe meets the receiver swing and timing window at the pin and die",
  async () => {
    assertDdrReceiverSwing(await solveDdrStrobe({ slowStrobe: false }))
    const channel = await solveDdrStrobe({
      slowStrobe: false,
      probeAtReceiverDie: true,
    })
    assertDdrReceiverSwing(channel)
    // With zero deductions, reproduce the observed die intervals exactly.
    const probe = "DATA_0"
    const timing = channel.measurements.find((m) => m.name === probe)!.strobe!
    const budget = strobeBudget({
      channels: [channel],
      probe,
      setupSeconds: 0,
      holdSeconds: 0,
      uncertaintySeconds: 0,
    })
    assert.equal(budget.status, "evaluated")
    assert.equal(budget.setupSlackSeconds, timing.minimumBeforeSeconds)
    assert.equal(budget.holdSlackSeconds, timing.minimumAfterSeconds)
  },
  120_000,
)
