import { test } from "bun:test"
import assert from "node:assert/strict"
import { parseNativeVectors } from "../../../src/observation"
import { binaryWaveform } from "../../fixtures/binary-waveform"

test("a truncated binary payload is rejected", () => {
  const bytes = binaryWaveform([0, 1, 1e-9, -2]).subarray(0, -1)
  assert.throws(() => parseNativeVectors(bytes.toString("base64")), {
    code: "waveform",
  })
})
