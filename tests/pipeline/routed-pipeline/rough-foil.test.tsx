import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticStackup } from "../../../examples/synthetic-stackup"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("roughness changes routed skin elements without changing the DC network", async () => {
  const { root } = await routedVisualFixture()
  const materials = root.experimentsAfter("TransmissionLineRlgcSolver")[0].rlgc!
    .materials
  const decks: string[][] = []
  for (const copperRoughnessRmsUm of [0, 2]) {
    const solver = new RoutedPipelineSolver({
      input: {
        ...root.inputProblem,
        accuracy: "refined",
        circuitJson: syntheticStackup({
          circuitJson: root.inputProblem.circuitJson,
          materials: { ...materials, copperRoughnessRmsUm },
        }),
      },
      context: root.context,
    })
    solver.solveUntilStage("ChannelTransientAnalysisSolver")
    const [{ deck }] = solver.experimentsAfter("ChannelNetworkAssemblySolver")
    assert.deepEqual(deck!.evidence.materials, {
      ...materials,
      copperRoughnessRmsUm,
    })
    decks.push(deck!.deck.split("\n"))
  }
  const [smooth, rough] = decks
  assert.ok(smooth.some((l) => l.startsWith("RARCD")))
  assert.deepEqual(
    smooth.filter((l) => l.startsWith("RARCD")),
    rough.filter((l) => l.startsWith("RARCD")),
  )
  assert.notDeepEqual(
    smooth.filter((l) => l.startsWith("RARCQ")),
    rough.filter((l) => l.startsWith("RARCQ")),
  )
})
