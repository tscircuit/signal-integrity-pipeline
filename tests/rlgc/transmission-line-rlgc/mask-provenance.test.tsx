import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransmissionLineRlgcSolver } from "../../../src/rlgc"
import {
  fixtureExperiment,
  renderRoutedCopper,
} from "../../fixtures/routed-copper"
import { solveCopperExperiment } from "../../fixtures/transmission-line-rlgc"

test("requires a declared or stackup mask thickness", async () => {
  const board = await renderRoutedCopper()
  const experiment = solveCopperExperiment(fixtureExperiment(board))
  // The JLCPCB preset stackup carries a mask; drop it to test the declaration.
  const unmasked = { ...experiment.copper!, maskThicknessMm: null }
  const masked = { ...unmasked, maskThicknessMm: 0.031 }
  const { maskThicknessMm, ...fromStackup } = syntheticPhysics.materials
  assert.throws(
    () =>
      new TransmissionLineRlgcSolver({
        ...experiment,
        copper: unmasked,
        materials: fromStackup,
      }),
    /maskThicknessMm/,
  )
  const cases = [
    {
      copper: masked,
      materials: fromStackup,
      source: "stackup",
      thicknessMm: 0.031,
    },
    {
      copper: masked,
      materials: {
        ...syntheticPhysics.materials,
        maskThicknessMm: 0,
        maskRelativePermittivity: 3.3,
        maskLossTangent: 0.025,
        laminateLossTangent: 0.02,
      },
      source: "explicit",
      thicknessMm: 0,
    },
  ]
  for (const { copper, materials, source, thicknessMm } of cases) {
    const solver = new TransmissionLineRlgcSolver({
      ...experiment,
      copper,
      materials,
      artifactPrefix: "test",
    })
    solver.solve()
    const [artifact] = solver.getArtifacts()
    const published = JSON.parse(artifact.body)
    assert.equal(published.materials.maskThicknessMm, thicknessMm)
    assert.equal(published.maskThicknessSource, source)
  }
})
