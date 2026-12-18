import { test } from "bun:test"
import assert from "node:assert/strict"
import { timingInputsSha256 } from "../../../src/pipeline/timing-inputs-sha256"

test("a die run and a pin run of the same channel have different timing inputs", () => {
  const observations = [["DQ0", "source_port_1", null, 0.6, 0.9]]
  const [pin, die] = [false, true].map((probeAtReceiverDie) =>
    timingInputsSha256({
      accuracy: "standard",
      control: undefined,
      modeling: { ibisCorner: "typical", probeAtReceiverDie },
      observations,
    }),
  )
  assert.notEqual(pin, die)
})
