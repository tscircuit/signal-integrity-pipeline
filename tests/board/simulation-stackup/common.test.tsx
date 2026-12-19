import { expect, test } from "bun:test"
import { stackupFromCircuitJson } from "../../../src"
import { simulationStackup } from "../../../src/board/simulation-stackup"
import { measuredStackup } from "../../fixtures/measured-stackup"

test("the shared frequency supplies geometry and loss while preserving every input record", async () => {
  const input = await measuredStackup([1e9])
  const original = structuredClone(input)
  const { circuitJson, materials } = simulationStackup(input)
  expect(input).toEqual(original)
  expect(circuitJson.map((r) => r.type)).toEqual(input.map((r) => r.type))
  expect(
    stackupFromCircuitJson(circuitJson).dielectrics.map(
      (layer) => layer.relativePermittivity,
    ),
  ).toEqual([4.1, 4.1, 4.1])
  expect(materials).toEqual({
    copperConductivitySm: 58e6,
    copperRoughnessRmsUm: 1.5,
    maskThicknessMm: 0.01524,
    maskRelativePermittivity: 3.8,
    maskLossTangent: 0,
    permittivityFrequencyHz: 1e9,
    laminateLossTangent: 0.02,
  })
})
