import { test } from "bun:test"
import assert from "node:assert/strict"
import { receiverMargin } from "../../../src/pipeline/receiver-margin"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("a repeating pattern delayed by 1.25 bits still has a usable receiver window", async () => {
  const { root } = await routedVisualFixture()
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const drive = plan.controls[plan.id].stimuli[0]
  for (const bits of ["01", "10"]) {
    const values = [0, 0, 0, 0, 3, 3, 0, 0, 3, 3]
    const result = receiverMargin({
      stimulus: {
        ...drive,
        bit_duration_ms: 1e-6,
        start_time_ms: 0,
        transmission_pattern: {
          ...drive.transmission_pattern,
          bits,
          repeat: true,
        },
      },
      times: [0, 1, 2, 2.15, 2.35, 3.15, 3.35, 4.15, 4.35, 5.35].map(
        (t) => t * 1e-9,
      ),
      values: values.map((v) => {
        if (bits === "01") return v
        return 3 - v
      }),
      low: 1,
      high: 2,
    })
    assert.ok(result!.missedCenters > 0)
    const window = result?.arrivalWindow
    assert.equal(window?.completeBits, 4)
    assert.ok(Math.abs(window!.delaySeconds - 1.25e-9) < 1e-19)
    assert.ok(Math.abs(window!.startSeconds - (1.25 + 1 / 30) * 1e-9) < 1e-19)
    assert.ok(Math.abs(window!.widthSeconds - 14e-9 / 15) < 1e-19)
  }
})
