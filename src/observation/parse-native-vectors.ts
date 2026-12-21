import { fail } from "./diagnostics"
import type { SpiceVector } from "./spice-vector"
import { vectorHeader } from "./vector-header"

/** Local batch ngspice stores real rows as native-endian doubles after the header. */
export function parseNativeVectors(encoded: string): SpiceVector[] {
  let raw: string
  try {
    raw = atob(encoded)
  } catch {
    return fail("waveform", "Invalid base64 native waveform")
  }
  const marker = "\nBinary:"
  let start = raw.indexOf(marker)
  if (start < 0) fail("waveform", "Expected binary ngspice waveform")
  const { vectors, points } = vectorHeader(raw.slice(0, start))
  start += marker.length
  // Consume exactly one line ending. The first sample can itself begin with CR or LF.
  if (raw[start] === "\r") start++
  if (raw[start] !== "\n") fail("waveform", "Expected binary ngspice waveform")
  start++
  const length = raw.length - start
  if (length !== points * vectors.length * Float64Array.BYTES_PER_ELEMENT)
    fail("waveform", "Incorrect native waveform size")
  const bytes = new Uint8Array(length)
  for (let i = 0; i < length; i++) bytes[i] = raw.charCodeAt(start + i)
  const values = new Float64Array(bytes.buffer)
  for (let j = 0; j < vectors.length; j++) {
    const column = vectors[j].values
    for (let i = j; i < values.length; i += vectors.length) {
      if (!Number.isFinite(values[i]))
        fail("waveform", "Non-finite native waveform sample")
      column.push(values[i])
    }
  }
  return vectors
}
