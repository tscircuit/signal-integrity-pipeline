import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeBudget } from "../../../src"
import { skipDdrStrobe, solveDdrStrobe } from "../../fixtures/solve-ddr-strobe"

test.skipIf(skipDdrStrobe)(
  "all eight data lanes constrain one received byte strobe",
  async () => {
    const channel = await solveDdrStrobe({
      slowStrobe: false,
      lanes: 8,
      probeAtReceiverDie: true,
    })
    const probe = [
      "DATA_0",
      ...Array.from({ length: 7 }, (_, i) => `DATA${i + 1}_0`),
    ]
    const result = strobeBudget({
      channels: [channel],
      probe,
      setupSeconds: 0,
      holdSeconds: 0,
      uncertaintySeconds: 0,
    })
    assert.equal(result.status, "evaluated")
    const lanes = probe.map(
      (name) => channel.measurements.find((m) => m.name === name)!.strobe!,
    )
    const before = Math.min(...lanes.map((s) => s.minimumBeforeSeconds!))
    const after = Math.min(...lanes.map((s) => s.minimumAfterSeconds!))
    assert.ok(before > 0 && after > 0)
    assert.deepEqual(result.shiftSeconds, { earliest: -before, latest: after })
    assert.ok(before < lanes[0].minimumBeforeSeconds!)
  },
  300_000,
)
