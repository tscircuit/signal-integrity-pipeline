import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import type { CrossSection } from "../../../src/model"
import { calculateRlgc } from "../../../src/rlgc"

test("halving Wheeler recession at an adaptive mesh threshold preserves both skin terms", () => {
  // Width is exactly six lower-plane clearances, where adaptive face counts increase.
  const crossSection: CrossSection = {
    conductors: [
      {
        conductivitySm: syntheticPhysics.materials.copperConductivitySm,
        conductorId: "s",
        xMm: 0,
        zMm: 0.125,
        widthMm: 0.75,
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
  }
  const full = calculateRlgc({ crossSection })
  const half = calculateRlgc({
    crossSection,
    options: { recessionFraction: 0.005 },
  })
  assert.ok(
    Math.abs(
      half.totalSkinResistanceOhmsPerMeterPerSqrtHz[0][0] /
        full.totalSkinResistanceOhmsPerMeterPerSqrtHz[0][0] -
        1,
    ) < 0.001,
  )
  assert.ok(
    Math.abs(
      half.conductorSkinResistanceOhmsPerMeterPerSqrtHz[0][0] /
        full.conductorSkinResistanceOhmsPerMeterPerSqrtHz[0][0] -
        1,
    ) < 0.001,
  )
})
