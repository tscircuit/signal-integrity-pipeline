import { fail } from "./diagnostics"
import { readSample } from "./read-sample"
import { spiceFieldReader } from "./spice-field-reader"
import type { SpiceVector } from "./spice-vector"
import { INVALID_SAMPLE_FIELDS } from "./spice-vectors-shared"
import { splitSpiceSection } from "./split-spice-section"
import { vectorHeader } from "./vector-header"

/** Read real, ASCII ngspice batch vectors without assuming the engine's variable order. */
export function parseSpiceVectors(text: string): SpiceVector[] {
  const header = splitSpiceSection({ text, label: "Values:" })
  if (header.length !== 2)
    fail(
      "waveform",
      "Expected real ASCII ngspice vectors with at least two samples",
    )
  const { vectors, points } = vectorHeader(header[0])
  const nextField = spiceFieldReader(header[1])
  let indicesMatch = true
  for (let sample = 0; sample < points; sample++) {
    if (readSample(nextField) !== sample) indicesMatch = false
    for (const vector of vectors) vector.values.push(readSample(nextField))
  }
  if (nextField() !== undefined) fail("waveform", INVALID_SAMPLE_FIELDS)
  if (!indicesMatch) fail("waveform", "Invalid ngspice sample index")
  return vectors
}
