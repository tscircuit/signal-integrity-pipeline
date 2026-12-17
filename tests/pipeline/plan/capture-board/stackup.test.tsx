import { expect, test } from "bun:test"
import { RoutedPipelineSolver } from "../../../../src"
import { measuredStackup } from "../../../fixtures/measured-stackup"

test("the solver rejects a second material source even with a complete stackup", async () => {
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
  const legacy = { ...input, materials: {} }
  expect(() => new RoutedPipelineSolver({ input: legacy, context })).toThrow(
    expect.objectContaining({ code: "stackup" }),
  )
  expect(circuitJson).toEqual(original)
})
