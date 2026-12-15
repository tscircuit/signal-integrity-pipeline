import { test } from "bun:test"
import assert from "node:assert/strict"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("a sparse engine response cannot pass the resolution check", async () => {
  const { root } = await routedVisualFixture()
  const solver = new RoutedPipelineSolver({
    input: {
      ...root.inputProblem,
      accuracy: { mode: "checked", voltageV: 0.01, timeSeconds: 100e-12 },
    },
    context: root.context,
  })
  await solver.solveAsync()
  const [result] = solver.getOutput().channelSimulations
  assert.equal(result.resolutionCheck?.status, "undersampled")
})
