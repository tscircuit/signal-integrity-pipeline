import { test } from "bun:test"
import assert from "node:assert/strict"
import {
  ibisInspectionBoard,
  inspectedPin,
  inspectionIbis,
  ramp,
} from "../../fixtures/ibis-inspection"

test("a valid ramp cannot mask a waveform with no typical voltages", async () => {
  const board = await ibisInspectionBoard()
  const text = inspectionIbis({
    modelType: "Output",
    modelData: [
      ramp,
      `[Rising Waveform]
R_fixture = 50
V_fixture = 0
0 NA 0 NA
2n NA 0.6 NA`,
    ].join("\n"),
  })
  assert.throws(() => inspectedPin({ board, text }), {
    code: "ibis_model",
    upstream: { source: "ibis-to-spice", code: "missing_corner" },
    subjects: [
      {
        kind: "model",
        id: board.circuit.find((r) => r.type === "simulation_ibis_model")
          ?.simulation_ibis_model_id,
      },
      { kind: "record", id: board.pinMap[1] },
    ],
    text: "Fast: rising waveform sample at 0 s has no typical value",
  })
})
