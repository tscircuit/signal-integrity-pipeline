import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { calculateRlgc } from "../../../src/rlgc"

test("limits recession across a narrow gap", () => {
  const close = calculateRlgc({
    crossSection: {
      conductors: [
        {
          conductivitySm: syntheticPhysics.materials.copperConductivitySm,
          conductorId: "a",
          xMm: 0,
          zMm: 0.1,
          widthMm: 0.1,
          thicknessMm: 0.035,
        },
        {
          conductivitySm: syntheticPhysics.materials.copperConductivitySm,
          conductorId: "b",
          xMm: 0.1002,
          zMm: 0.1,
          widthMm: 0.1,
          thicknessMm: 0.035,
        },
      ],
      planes: [
        {
          conductivitySm: syntheticPhysics.materials.copperConductivitySm,
          zMm: 0,
        },
      ],
      dielectricLayers: [],
    },
  })
  assert.ok(close.diagnostics.recessionMm < 0.0002 / 4)
})
