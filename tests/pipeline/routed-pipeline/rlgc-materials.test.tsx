import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticMaterials } from "../../../examples/synthetic-physics"
import { syntheticStackup } from "../../../examples/synthetic-stackup"
import { pcbSimulationInput } from "../../../src"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("carries stackup materials from planning to the RLGC artifact", async () => {
  const { root: fixture } = await routedVisualFixture()
  const materials = {
    ...syntheticMaterials,
    maskThicknessMm: 0.017,
    maskRelativePermittivity: 3.1,
    maskLossTangent: 0.02,
    laminateLossTangent: 0.015,
  }
  const expected = { ...materials }
  const circuitJson = syntheticStackup({
    circuitJson: fixture.inputProblem.circuitJson,
    materials,
  })
  const input = pcbSimulationInput(circuitJson)
  assert.deepEqual(Object.keys(input!), ["circuitJson"])
  assert.equal(input!.circuitJson, circuitJson)
  const root = new RoutedPipelineSolver({
    input: { ...fixture.inputProblem, ...input },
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
  assert.equal(result.rlgc!.maskThicknessSource, "stackup")
  assert.equal(artifact.owner, "rlgc")
  assert(artifact.path.endsWith("/transmission-line-rlgc.json"))
})
