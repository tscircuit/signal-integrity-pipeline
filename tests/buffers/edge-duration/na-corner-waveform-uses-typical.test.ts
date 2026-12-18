import { test } from "bun:test"
import assert from "node:assert/strict"
import { edgeDurationSeconds } from "../../../src/buffers"
import {
  ibisInspectionBoard,
  inspectedPin,
  inspectionIbis,
} from "../../fixtures/ibis-inspection"

test("an NA minimum or maximum waveform column uses the typical samples", async () => {
  const board = await ibisInspectionBoard()
  const text = inspectionIbis({
    modelType: "Output",
    modelData: `[Falling Waveform]
R_fixture = 50
V_fixture = 1.2
0 1.2 NA NA
100p 1.19 NA NA
200p 1.14 NA NA
2n 0.6 NA NA`,
  })
  const pin = inspectedPin({ board, text })
  const typical = edgeDurationSeconds(pin)
  for (const corner of ["minimum", "maximum"] as const)
    assert.equal(edgeDurationSeconds({ ...pin, corner }), typical)
})
