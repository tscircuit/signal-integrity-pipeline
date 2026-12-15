import { test } from "bun:test"
import assert from "node:assert/strict"
import { parseNativeVectors } from "../../../src/observation"

test("real native raw rows require complete finite samples in the declared order", () => {
  const header = Buffer.from(
    "Title: test\nFlags: real\nNo. Variables: 2\nNo. Points: 2\nVariables:\n0 time time\n1 v(y) voltage\nBinary:\n",
  )
  const samples = new Float64Array([0, 1, 1e-9, -2])
  const data = Buffer.from(samples.buffer)
  const bytes = Buffer.concat([header, data])
  assert.deepEqual(
    parseNativeVectors(bytes.toString("base64")).map((v) => v.values),
    [
      [0, 1e-9],
      [1, -2],
    ],
  )
  samples[1] = NaN
  for (const invalid of [
    bytes.subarray(0, -1),
    Buffer.concat([bytes, data]),
    Buffer.concat([header, data]),
  ])
    assert.throws(() => parseNativeVectors(invalid.toString("base64")), {
      code: "waveform",
    })
})
