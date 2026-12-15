import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("carries explicit dielectric materials from planning to the RLGC artifact", async () => {
  const { root: fixture } = await routedVisualFixture()
  const materials = {
    ...syntheticPhysics.materials,
    maskThicknessMm: 0,
    maskRelativePermittivity: 3.1,
    maskLossTangent: 0.02,
    laminateLossTangent: 0.015,
  }
  const expected = { ...materials }
  const root = new RoutedPipelineSolver({
    input: { ...fixture.inputProblem, materials },
    context: {
      progress: (): void => undefined,
      runSolver: async (): Promise<never> => {
        throw new Error("This fixture stops after the RLGC stage")
      },
    },
  })
  materials.maskThicknessMm = 0.03
  root.solveUntilStage("ChannelNetlistSolver")
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  assert.deepEqual(plan.materials, expected)
  const [result] = root.experimentsAfter("TransmissionLineRlgcSolver")
  const [artifact] = root.artifactsFrom("TransmissionLineRlgcSolver")
  assert.deepEqual(result.rlgc!.materials, expected)
  assert.equal(result.rlgc!.maskThicknessSource, "explicit")
  assert.equal(artifact.owner, "rlgc")
  assert(artifact.path.endsWith("/transmission-line-rlgc.json"))
})
