import { test } from "bun:test"
import assert from "node:assert/strict"
import { parseNativeVectors } from "../../../src/observation"

/** Encode fresh native-endian samples under a two-row, two-column header. */
function binaryWaveform(samples: number[]): Buffer {
  const header = Buffer.from(
    "Title: test\nFlags: real\nNo. Variables: 2\nNo. Points: 2\nVariables:\n0 time time\n1 v(y) voltage\nBinary:\n",
  )
  return Buffer.concat([header, Buffer.from(new Float64Array(samples).buffer)])
}

test("valid binary data returns vectors in declared order", () => {
  const bytes = binaryWaveform([0, 1, 1e-9, -2])
  assert.deepEqual(parseNativeVectors(bytes.toString("base64")), [
    { name: "time", type: "time", values: [0, 1e-9] },
    { name: "v(y)", type: "voltage", values: [1, -2] },
  ])
})

test("a truncated binary payload is rejected", () => {
  const bytes = binaryWaveform([0, 1, 1e-9, -2]).subarray(0, -1)
  assert.throws(() => parseNativeVectors(bytes.toString("base64")), {
    code: "waveform",
  })
})

test("trailing bytes after finite binary samples are rejected", () => {
  const bytes = binaryWaveform([0, 1, 1e-9, -2, 0])
  assert.throws(() => parseNativeVectors(bytes.toString("base64")), {
    code: "waveform",
  })
})

test("a correctly sized binary payload with a non-finite sample is rejected", () => {
  const bytes = binaryWaveform([0, NaN, 1e-9, -2])
  assert.throws(() => parseNativeVectors(bytes.toString("base64")), {
    code: "waveform",
  })
})
