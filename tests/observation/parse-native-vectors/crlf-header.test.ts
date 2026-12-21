import { test } from "bun:test"
import assert from "node:assert/strict"
import { parseNativeVectors } from "../../../src/observation"
import { binaryWaveform } from "../../fixtures/binary-waveform"

test("a CRLF header leaves the native sample bytes untouched", () => {
  const header = binaryWaveform([]).toString("ascii").replaceAll("\n", "\r\n")
  const samples = new Float64Array([0, 1, 1e-9, -2])
  const payload = Buffer.from(samples.buffer)
  // A CRLF pair inside the first double is data, even next to the header.
  payload.write("\r\n")
  const bytes = Buffer.concat([Buffer.from(header), payload])
  assert.deepEqual(parseNativeVectors(bytes.toString("base64")), [
    { name: "time", type: "time", values: [samples[0], 1e-9] },
    { name: "v(y)", type: "voltage", values: [1, -2] },
  ])
})
