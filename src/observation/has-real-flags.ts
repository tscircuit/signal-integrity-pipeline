import { skipWhitespace } from "./skip-whitespace"
import { spiceFieldStarts } from "./spice-field-starts"
import { whitespaceLineEnd } from "./whitespace-line-end"

/** Check for a real-valued ASCII waveform header. */
export function hasRealFlags(text: string): boolean {
  for (const field of spiceFieldStarts({ text, label: "Flags:" })) {
    const start = skipWhitespace({ text, start: field + "Flags:".length })
    if (!text.startsWith("real", start)) continue
    if (whitespaceLineEnd({ text, start: start + "real".length }) !== undefined)
      return true
  }
  return false
}
