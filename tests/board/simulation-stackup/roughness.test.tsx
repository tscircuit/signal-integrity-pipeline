import { expect, test } from "bun:test"
import { simulationStackup } from "../../../src/board/simulation-stackup"
import { measuredStackup } from "../../fixtures/measured-stackup"

test("an unknown foil finish is never interpreted as smooth", async () => {
  const board = await measuredStackup([1e9])
  const input = board.map((record) => {
    if (record.type !== "pcb_stackup") return record
    const layers = record.layers.map((layer) => {
      if (layer.layer_type !== "copper" || layer.layer !== "top") return layer
      return { ...layer, rms_surface_roughness: undefined }
    })
    return { ...record, layers }
  })
  expect(() => simulationStackup(input)).toThrow("copper.rms_surface_roughness")
})
