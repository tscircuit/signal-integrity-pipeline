import { test } from "bun:test"
import assert from "node:assert/strict"
import { parseNativeVectors } from "../../../src/observation"
import { binaryWaveform } from "../../fixtures/binary-waveform"

test("valid binary data returns vectors in declared order", () => {
  const bytes = binaryWaveform([0, 1, 1e-9, -2])
  assert.deepEqual(parseNativeVectors(bytes.toString("base64")), [
    { name: "time", type: "time", values: [0, 1e-9] },
    { name: "v(y)", type: "voltage", values: [1, -2] },
  ])
})
