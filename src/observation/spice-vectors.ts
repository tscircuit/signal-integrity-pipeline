import { fail } from "./diagnostics"
import { hasRealFlags } from "./has-real-flags"
import { isWaveformSize } from "./is-waveform-size"
import { readSample } from "./read-sample"
import { spiceCount } from "./spice-count"
import { spiceFieldReader } from "./spice-field-reader"
import { spiceVariable } from "./spice-variable"
import type { SpiceVector } from "./spice-vector"
import { LINE_SEPARATOR } from "./spice-vector-format"
import { INVALID_SAMPLE_FIELDS } from "./spice-vectors-shared"
import { splitSpiceSection } from "./split-spice-section"

/** Read real, ASCII ngspice batch vectors without assuming the engine's variable order. */
export function parseSpiceVectors(text: string): SpiceVector[] {
  const header = splitSpiceSection({ text, label: "Values:" })
  const count = spiceCount({ text: header[0], label: "No. Variables:" })
  const points = spiceCount({ text: header[0], label: "No. Points:" })
  if (
    header.length !== 2 ||
    !hasRealFlags(header[0]) ||
    !isWaveformSize(count) ||
    !isWaveformSize(points)
  ) {
    fail(
      "waveform",
      "Expected real ASCII ngspice vectors with at least two samples",
    )
  }
  const variableSection = splitSpiceSection({
    text: header[0],
    label: "Variables:",
  })[1]
  const declarations = variableSection?.trim().split(LINE_SEPARATOR) ?? []
  const vectors = declarations.map((line, position) =>
    spiceVariable({ line, position }),
  )
  const uniqueNames = new Set(vectors.map((vector) => vector.name))
  if (vectors.length !== count || uniqueNames.size !== count) {
    fail("waveform", "Invalid ngspice variable count or duplicate name")
  }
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
