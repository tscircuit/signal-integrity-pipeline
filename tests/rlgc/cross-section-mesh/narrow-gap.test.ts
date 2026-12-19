import { test } from "bun:test"
import assert from "node:assert/strict"
import { calculateRlgc } from "../../../src/rlgc"
import { syntheticMaterials } from "../../fixtures/synthetic-materials"

test("limits recession across a narrow gap", () => {
  const close = calculateRlgc({
    crossSection: {
      conductors: [
        {
          conductivitySm: syntheticMaterials.copperConductivitySm,
          conductorId: "a",
          xMm: 0,
          zMm: 0.1,
          widthMm: 0.1,
          thicknessMm: 0.035,
        },
        {
          conductivitySm: syntheticMaterials.copperConductivitySm,
          conductorId: "b",
          xMm: 0.1002,
          zMm: 0.1,
          widthMm: 0.1,
          thicknessMm: 0.035,
        },
      ],
      planes: [
        {
          conductivitySm: syntheticMaterials.copperConductivitySm,
          zMm: 0,
        },
      ],
      dielectricLayers: [],
    },
  })
  assert.ok(close.diagnostics.recessionMm < 0.0002 / 4)
})
