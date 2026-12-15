import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeBudget } from "../../../src"
import { skipDdrStrobe, solveDdrStrobe } from "../../fixtures/solve-ddr-strobe"

test.skipIf(skipDdrStrobe)(
  "equal clock coverage cannot combine different data sequences",
  async () => {
    const channels = []
    const budget = {
      probe: "DATA_0_DIE",
      setupSeconds: 0,
      holdSeconds: 0,
      uncertaintySeconds: 0,
    }
    for (const seed of [37, 38]) {
      const channel = await solveDdrStrobe({ slowStrobe: false, seed })
      assert.equal(
        strobeBudget({ ...budget, channels: [channel] }).status,
        "evaluated",
      )
      channels.push(channel)
    }
    assert.notEqual(
      channels[0].timingInputsSha256,
      channels[1].timingInputsSha256,
    )
    const minimum = await solveDdrStrobe({
      slowStrobe: false,
      corner: "minimum",
    })
    assert.equal(
      strobeBudget({ ...budget, channels: [channels[0], minimum] }).status,
      "evaluated",
    )
    assert.deepEqual(strobeBudget({ ...budget, channels }), {
      status: "unavailable",
      reason: "coverage",
    })
  },
  240_000,
)
