import { isLineBreak } from "./is-line-break"
import { skipWhitespace } from "./netlist/skip-whitespace"
import { subcircuitNameRange } from "./netlist/subcircuit-name-range"

/** A SPICE subcircuit name and its unparsed terminal field. */
type SpiceSubcircuitHeader = [name: string, terminals: string]

/** Find the first unindented subcircuit declaration with a terminal field. */
export function spiceSubcircuitHeader(
  source: string,
): SpiceSubcircuitHeader | null {
  for (let start = 0; start < source.length; start++) {
    if (start > 0 && !isLineBreak(source[start - 1])) continue
    const name = subcircuitNameRange({ text: source, start })
    if (!name || source[name.end]?.trim() !== "") continue
    const terminalStart = skipWhitespace({ text: source, start: name.end })
    if (terminalStart === source.length) {
      // A whitespace-only final field can start after the required separator.
      for (let i = source.length - 1; i > name.end; i--) {
        if (!isLineBreak(source[i]))
          return [source.slice(name.start, name.end), source[i]]
      }
      return null
    }
    let end = terminalStart
    while (end < source.length && !isLineBreak(source[end])) end++
    return [
      source.slice(name.start, name.end),
      source.slice(terminalStart, end),
    ]
  }
  return null
}
