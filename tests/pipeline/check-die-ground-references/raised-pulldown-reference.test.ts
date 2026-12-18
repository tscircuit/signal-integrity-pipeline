import { test } from "bun:test"
import assert from "node:assert/strict"
import { checkDieGroundReferences } from "../../../src/pipeline/check-die-ground-references"
import {
  ibisInspectionBoard,
  inspectedPin,
  inspectionIbis,
} from "../../fixtures/ibis-inspection"

test("a die probe rejects a receiver whose pulldown reference is above ground", async () => {
  const board = await ibisInspectionBoard()
  const text = inspectionIbis({
    voltageReferences:
      "[Voltage Range] 1.2 1.2 1.2\n[Pulldown Reference] 0.6 0.6 0.6",
  })
  const pin = inspectedPin({ board, text })
  assert.throws(
    () =>
      checkDieGroundReferences({
        pins: new Map([[pin.port, pin]]),
        receiverPorts: [pin.port],
      }),
    { code: "simulation_reference" },
  )
})
