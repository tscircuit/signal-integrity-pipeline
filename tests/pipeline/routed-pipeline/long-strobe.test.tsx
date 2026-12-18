import { test } from "bun:test"
import assert from "node:assert/strict"
import { skipDdrStrobe, solveDdrStrobe } from "../../fixtures/solve-ddr-strobe"

test.skipIf(skipDdrStrobe)(
  "the 75 mm clock stays aligned as delay crosses one bit period",
  async () => {
    const channel = await solveDdrStrobe({
      slowStrobe: true,
      lengthMm: 75,
      probeAtReceiverDie: true,
    })
    const timing = channel.measurements.find((m) => m.name === "DATA_0")?.strobe
    assert.ok(timing)
    assert.equal(timing.completeEdges, 13)
    assert.equal(timing.ambiguousEdges, 0)
    assert.equal(timing.missedEdges, 0)
    assert.ok(timing.minimumClockDelaySeconds! < timing.periodSeconds)
    assert.ok(timing.maximumClockDelaySeconds! > timing.periodSeconds)
    assert.ok(Math.abs(timing.peakToPeakClockDelaySeconds! - 30e-12) < 3e-12)
  },
  180_000,
)
