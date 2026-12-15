import { expect, test } from "bun:test"
import { simulationStackup } from "../../../src/board/simulation-stackup"
import { measuredStackup } from "../../fixtures/measured-stackup"

test("a single soldermask layer cannot supply both faces", async () => {
  const board = await measuredStackup([1e9])
  const input = board.map((record) => {
    if (record.type !== "pcb_stackup") return record
    return { ...record, layers: record.layers.slice(1) }
  })
  expect(() => simulationStackup(input)).toThrow(
    expect.objectContaining({
      code: "stackup",
      subjects: expect.arrayContaining([
        { kind: "option", id: "pcb_stackup.layers.soldermask" },
      ]),
    }),
  )
})
