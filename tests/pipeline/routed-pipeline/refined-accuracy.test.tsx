import { test } from "bun:test"
import assert from "node:assert/strict"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("refinement tightens the field mesh, ladder, loss fit and transient together", async () => {
  const { root } = await routedVisualFixture()
  const [{ compiled: standard }] = root.getOutput().channelSimulations
  const refined = new RoutedPipelineSolver({
    input: { ...root.inputProblem, accuracy: "refined" },
    context: root.context,
  })
  refined.solveUntilStage("ChannelTransientAnalysisSolver")
  const [result] = refined.experimentsAfter("ChannelNetworkAssemblySolver")
  const deck = result.deck!
  assert.equal(result.rlgc?.panelsPerEdge, 18)
  assert.ok(Number(deck.evidence.cells) > Number(standard.evidence.cells))
  assert.equal(deck.evidence.loss_poles, 9)
  assert.ok(deck.deck.includes("\nRARCQ8"))
  assert.equal(deck.durationSeconds, standard.durationSeconds)
  assert.equal(deck.stepSeconds, standard.stepSeconds / 2)
  assert.ok(
    deck.deck.includes(".options klu reltol=1e-5 abstol=1e-12 vntol=1e-8 "),
  )
  assert.deepEqual(deck.probes, standard.probes)
})
