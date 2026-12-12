import { test } from "bun:test"
import assert from "node:assert/strict"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { renderTwoTracePlanInput } from "../../fixtures/two-trace-plan-input"
import { vendorAvailable, vendorModels } from "../../fixtures/vendor-models"

test.skipIf(!vendorAvailable(vendorModels.cmos.file))(
  "uses the wide fit for slow alternating bits and runs across a pattern boundary",
  async () => {
    for (const [bitRate, pattern, duration, expectedPoles] of [
      ["50Mbps", "01", 40e-9, 5],
      ["50Mbps", "010101", 40e-9, 5],
      ["2Mbps", "01", 1e-6, 9],
      ["50Mbps", "001100", 240e-9, 9],
    ] as const) {
      const input = await renderTwoTracePlanInput({
        props: {
          "bit-rate": bitRate,
          "data-pattern": pattern,
          "duration-seconds": duration,
        },
      })
      const solver = new RoutedPipelineSolver({
        input,
        context: {
          progress: () => {},
          runSolver: () => {
            throw new Error("Compile only")
          },
        },
      })
      solver.solveUntilStage("ChannelTransientAnalysisSolver")
      const [{ deck: result }] = solver.experimentsAfter(
        "ChannelNetworkAssemblySolver",
      )
      assert.ok(result)
      const branch = `RARCQ${expectedPoles - 1}`
      assert.ok(result.deck.includes(`\n${branch}`), `${bitRate}, ${pattern}`)
      assert.ok(!result.deck.includes(`\nRARCQ${expectedPoles}`))
    }
  },
)
