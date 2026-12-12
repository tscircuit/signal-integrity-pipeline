import { test } from "bun:test"
import assert from "node:assert/strict"
import { calculateRlgc } from "../../../src/rlgc"
import { microstripFixture } from "../../fixtures/cross-section"

test("even and odd phase delays track independent full-vector microstrip modes", () => {
  const crossSection = microstripFixture({
    count: 2,
    width: 1,
    thickness: 0.035,
    er: 4,
    gap: 0.5,
  })
  // tools/reference/microstrip.py, 24 subdivisions, 40 mm box.
  // Bounds include enclosure and mesh variation plus quasi-TEM dispersion.
  const modes = [
    { sign: 1, nearGHz: 5.8613425, nearFiveGHz: 5.914536 },
    { sign: -1, nearGHz: 5.3055911, nearFiveGHz: 5.3162183 },
  ]
  for (const panelsPerEdge of [12, 24]) {
    const matrices = calculateRlgc({ crossSection, options: { panelsPerEdge } })
    const [c] = matrices.capacitanceFaradsPerMeter
    const [l] = matrices.externalInductanceHenriesPerMeter
    for (const { sign, nearGHz, nearFiveGHz } of modes) {
      const delay = 1e9 * Math.sqrt((c[0] + sign * c[1]) * (l[0] + sign * l[1]))
      assert.ok(
        Math.abs(delay / nearGHz - 1) < 0.003,
        `${sign} low band: ${delay} ps/mm`,
      )
      assert.ok(
        Math.abs(delay / nearFiveGHz - 1) < 0.012,
        `${sign} high band: ${delay} ps/mm`,
      )
    }
  }
})
