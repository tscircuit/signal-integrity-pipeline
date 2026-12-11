import { skipSpiceWhitespace } from "./skip-spice-whitespace"
import { spiceTokenEnd } from "./spice-token-end"

/** Split the trimmed terminal list, preserving an empty terminal for an empty list. */
export function splitSpicePins(source: string): string[] {
  if (source.length === 0) return [""]
  const pins: string[] = []
  for (let start = 0; start < source.length; ) {
    const end = spiceTokenEnd({ source, start })
    pins.push(source.slice(start, end))
    start = skipSpiceWhitespace({ source, start: end })
  }
  return pins
}
