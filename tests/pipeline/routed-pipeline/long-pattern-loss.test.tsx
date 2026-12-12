import { test } from "bun:test"
import assert from "node:assert/strict"
import { TwoTraceBoard } from "../../../examples/routed/two-trace-board"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { inverterModelPath } from "../../fixtures/two-trace-plan-input"
import { renderCoreSignals } from "../../support/core-render"

test("short bit runs hide a 10 MHz pattern from the five-pole loss screen", async () => {
  const circuitJson = await renderCoreSignals(
    <TwoTraceBoard
      bit-rate="100Mbps"
      data-pattern="0010011011"
      duration-seconds={200e-9}
    />,
  )
  const solver = new RoutedPipelineSolver({
    input: {
      circuitJson,
      ibisSources: { [inverterModelPath]: routedVisualIbis },
    },
    context: {
      progress: () => {},
      runSolver: () => {
        throw new Error("Compile only")
      },
    },
  })
  solver.solveUntilStage("ChannelTransientAnalysisSolver")
  const [{ deck }] = solver.experimentsAfter("ChannelNetworkAssemblySolver")
  assert.equal(deck?.evidence.loss_poles, 5)
})
