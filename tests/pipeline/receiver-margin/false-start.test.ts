import { test } from "bun:test"
import assert from "node:assert/strict"
import { receiverMargin } from "../../../src/pipeline/receiver-margin"
import { strobeInput } from "../../fixtures/strobe-input"

test("a flat midpoint or a partial pulse cannot anchor the data window", async () => {
  const { stimulus } = await strobeInput()
  for (const bits of ["01", "10"]) {
    for (const start of [
      [1, 1],
      [1.1, 0.9],
      [1, 1.25],
    ]) {
      const values = [0, 0, ...start, 2, 2, 0, 0, 2, 2]
      const result = receiverMargin({
        stimulus: {
          ...stimulus,
          transmission_pattern: { ...stimulus.transmission_pattern, bits },
        },
        times: [0, 1, 1.1, 1.2, 1.4, 2.2, 2.4, 3.2, 3.4, 4.2].map(
          (t) => t * 1e-9,
        ),
        values: values.map((v) => {
          if (bits === "01") return v
          return 2 - v
        }),
        low: 0.5,
        high: 1.5,
      })
      assert.ok(result?.samplingWindow)
      if (start[1] > 1) {
        assert.ok(result.arrivalWindow && result.arrivalWindow.widthSeconds > 0)
        continue
      }
      assert.equal(result.ambiguousArrival, true)
      assert.equal(result.arrivalWindow, undefined)
    }
  }
})
