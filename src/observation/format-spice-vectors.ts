import { fail } from "./diagnostics"
import { isCompleteVector } from "./is-complete-vector"
import type { SpiceVector } from "./spice-vector"
import { LINE_SEPARATOR, MINIMUM_WAVEFORM_SIZE } from "./spice-vector-format"

/** Tab separates fields and line feed separates lines in an ASCII raw file. */
const FIELD_SEPARATOR = "\t"

/** Format real vectors for protocol fixtures using the native batch transport. */
export function formatSpiceVectors(vectors: SpiceVector[]): string {
  const points = vectors[0]?.values.length ?? 0
  if (
    vectors.length < MINIMUM_WAVEFORM_SIZE ||
    points < MINIMUM_WAVEFORM_SIZE ||
    vectors.some((vector) => !isCompleteVector({ vector, points }))
  ) {
    fail("waveform", "Expected complete finite real engine vectors")
  }
  const lines = [
    "Title: Routed transient",
    "Plotname: Transient Analysis",
    "Flags: real",
    `No. Variables: ${vectors.length}`,
    `No. Points: ${points}`,
    "Variables:",
    ...vectors.map(
      (vector, i) =>
        `${FIELD_SEPARATOR}${[i, vector.name, vector.type].join(FIELD_SEPARATOR)}`,
    ),
    "Values:",
  ]
  for (let sample = 0; sample < points; sample++) {
    const values = vectors.map((vector) => vector.values[sample])
    const separator = `${LINE_SEPARATOR}${FIELD_SEPARATOR}`
    lines.push(`${sample}${FIELD_SEPARATOR}${values.join(separator)}`)
  }
  return `${lines.join(LINE_SEPARATOR)}${LINE_SEPARATOR}`
}
