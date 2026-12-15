import { expect, test } from "bun:test"
import { stackupFromCircuitJson } from "../../../src"
import { simulationStackup } from "../../../src/board/simulation-stackup"
import { measuredStackup } from "../../fixtures/measured-stackup"

test("bare copper retains zero thickness and ignores irrelevant mask rows", async () => {
  const input = (await measuredStackup([1e8])).map((record) => {
    if (record.type !== "pcb_stackup") return record
    return {
      ...record,
      layers: record.layers.map((layer) => {
        if (layer.layer_type === "soldermask") return { ...layer, thickness: 0 }
        if (layer.layer_type === "dielectric")
          return {
            ...layer,
            dielectric_characteristics:
              layer.dielectric_characteristics?.slice(1),
          }
        return layer
      }),
    }
  })
  const { circuitJson, materials } = simulationStackup(input)
  expect(materials).toMatchObject({
    maskThicknessMm: 0,
    maskRelativePermittivity: 1,
    maskLossTangent: 0,
    permittivityFrequencyHz: 1e9,
  })
  expect(
    circuitJson.find((record) => record.type === "pcb_stackup")?.layers[0],
  ).toMatchObject({ layer_type: "soldermask", thickness: 0 })
  expect(stackupFromCircuitJson(circuitJson).copperLayers.length).toBe(4)
})
