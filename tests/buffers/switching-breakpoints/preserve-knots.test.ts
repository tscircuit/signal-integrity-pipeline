import { test } from "bun:test"
import assert from "node:assert/strict"
import { thinIbisSwitchingBreakpoints } from "../../../src/buffers/switching-breakpoints"

test("thins coefficient knots within tolerance and preserves edge anchors", () => {
  const voltage = "Vinput in 0 PWL(0 0 1e-9 0.5 2e-9 1)"
  const source = [
    "VKU0 KU0 REF0 PWL(0 0 1e-9 0 2e-9 0 3e-9 0.4005 4e-9 0.8 5e-9 0.85 6e-9 0.9 7e-9 0.8995 8e-9 0.9 8e-9 0.1 9e-9 0.1)",
    "VKD0 KD0 REF0 PWL(0 1 1e-9 0.7 2e-9 0.5 3e-9 0.3 4e-9 0.2)",
    voltage,
    "",
  ].join("\n")
  const expected = [
    "VKU0 KU0 REF0 PWL(0 0 2e-9 0 4e-9 0.8 6e-9 0.9 7e-9 0.8995 8e-9 0.9 8e-9 0.1 9e-9 0.1)",
    "VKD0 KD0 REF0 PWL(0 1 1e-9 0.7 3e-9 0.3 4e-9 0.2)",
    voltage,
    "",
  ].join("\n")
  assert.equal(thinIbisSwitchingBreakpoints({ source }), source)
  assert.equal(
    thinIbisSwitchingBreakpoints({ source, tolerance: 0.001 }),
    expected,
  )
  assert.equal(thinIbisSwitchingBreakpoints({ source, tolerance: 0 }), source)
  assert.throws(
    () => thinIbisSwitchingBreakpoints({ source, tolerance: Number.NaN }),
    { code: "simulation_scope" },
  )
})
