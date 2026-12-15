import { expect, test } from "bun:test"
import { RoutedPipelineSolver } from "../../../../src"
import { measuredStackup } from "../../../fixtures/measured-stackup"

test("the solver reads a complete stackup without a separate materials input", async () => {
  const circuitJson = await measuredStackup([1e9])
  const original = structuredClone(circuitJson)
  const input = {
    circuitJson,
    ibisSources: {},
    ibisCorner: "typical",
    supplyImpedance: "ideal",
  } as const
  const context = {
    progress: () => {},
    runSolver: async () => {
      throw new Error("Unexpected transient")
    },
  }
  const solver = new RoutedPipelineSolver({ input, context })
  expect(solver.inputProblem.materials.copperRoughnessRmsUm).toBe(1.5)
  expect(solver.inputProblem.materials.permittivityFrequencyHz).toBe(1e9)
  expect(circuitJson).toEqual(original)
  const ambiguous = await measuredStackup([1e8, 1e9])
  expect(
    () =>
      new RoutedPipelineSolver({
        input: { ...input, circuitJson: ambiguous },
        context,
      }),
  ).toThrow(expect.objectContaining({ code: "stackup" }))
})
