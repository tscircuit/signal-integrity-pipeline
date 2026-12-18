import { test } from "bun:test"
import assert from "node:assert/strict"
import { edgeDurationSeconds } from "../../../src/buffers"
import {
  ibisInspectionBoard,
  inspectedPin,
  inspectionIbis,
} from "../../fixtures/ibis-inspection"

test("an NA minimum or maximum ramp uses the typical ratio", async () => {
  const board = await ibisInspectionBoard()
  const text = inspectionIbis({
    modelType: "Output",
    modelData: `[Ramp]
dV/dt_r 0.36/500p NA NA
dV/dt_f 0.36/650p NA NA`,
  })
  const pin = inspectedPin({ board, text })
  const typical = edgeDurationSeconds(pin)
  for (const corner of ["minimum", "maximum"] as const)
    assert.equal(edgeDurationSeconds({ ...pin, corner }), typical)
})
