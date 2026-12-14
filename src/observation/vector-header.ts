import { fail } from "./diagnostics"
import { hasRealFlags } from "./has-real-flags"
import { isWaveformSize } from "./is-waveform-size"
import { spiceCount } from "./spice-count"
import { spiceVariable } from "./spice-variable"
import type { SpiceVector } from "./spice-vector"
import { LINE_SEPARATOR } from "./spice-vector-format"
import { splitSpiceSection } from "./split-spice-section"

/** Real raw-file columns and the exact number of expected rows. */
interface VectorHeader {
  vectors: SpiceVector[]
  points: number
}
/** Validate the common ngspice variable table before reading either encoding. */
export function vectorHeader(text: string): VectorHeader {
  const count = spiceCount({ text, label: "No. Variables:" })
  const points = spiceCount({ text, label: "No. Points:" })
  if (
    !hasRealFlags(text) ||
    !isWaveformSize(count) ||
    !isWaveformSize(points)
  ) {
    fail("waveform", "Expected real ngspice vectors with at least two samples")
  }
  const variableSection = splitSpiceSection({
    text,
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
  return { vectors, points }
}
