import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticMaterials } from "../../../examples/synthetic-physics"
import { syntheticStackup } from "../../../examples/synthetic-stackup"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { renderTwoTracePlanInput } from "../../fixtures/two-trace-plan-input"
import { vendorAvailable, vendorModels } from "../../fixtures/vendor-models"

test.skipIf(!vendorAvailable(vendorModels.cmos.file))(
  "uses the wide fit for slow alternating bits and runs across a pattern boundary",
  async () => {
    for (const [
      bitRate,
      pattern,
      duration,
      expectedPoles,
      permittivityFrequencyHz,
    ] of [
      ["50Mbps", "01", 40e-9, 5, 1e9],
      ["50Mbps", "01", 40e-9, 9, 4e9],
      ["50Mbps", "01", 40e-9, 0, 6e9],
      ["50Mbps", "010101", 40e-9, 5, 1e9],
      ["2Mbps", "01", 1e-6, 9, 1e9],
      ["50Mbps", "001100", 240e-9, 9, 1e9],
    ] as const) {
      const input = await renderTwoTracePlanInput({
        props: {
          "bit-rate": bitRate,
          "data-pattern": pattern,
          "duration-seconds": duration,
        },
      })
      const solver = new RoutedPipelineSolver({
        input: {
          ...input,
          circuitJson: syntheticStackup({
            circuitJson: input.circuitJson,
            materials: { ...syntheticMaterials, permittivityFrequencyHz },
          }),
        },
        context: {
          progress: () => {},
          runSolver: () => {
            throw new Error("Compile only")
          },
        },
      })
      if (expectedPoles === 0) {
        assert.throws(
          () => solver.solveUntilStage("ChannelTransientAnalysisSolver"),
          { code: "simulation_capability" },
        )
        continue
      }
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
