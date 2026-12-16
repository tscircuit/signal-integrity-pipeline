import { test } from "bun:test"
import assert from "node:assert/strict"
import { parseNativeVectors } from "../../../src/observation"
import { binaryWaveform } from "../../fixtures/binary-waveform"

test("a correctly sized binary payload with a non-finite sample is rejected", () => {
  const bytes = binaryWaveform([0, NaN, 1e-9, -2])
  assert.throws(() => parseNativeVectors(bytes.toString("base64")), {
    code: "waveform",
  })
})
