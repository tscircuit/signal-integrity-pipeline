import { skipSpiceWhitespace } from "./netlist/skip-spice-whitespace"
import { spiceTokenEnd } from "./netlist/spice-token-end"
import { DC_SPICE_DEVICES, type SpiceTerminalPair } from "./netlist-shared"

/** Read the terminals of a resistor or inductor line that also has a separator after the second terminal. */
export function dcSpiceTerminals(line: string): SpiceTerminalPair | undefined {
  const deviceStart = skipSpiceWhitespace({ source: line, start: 0 })
  const device = line[deviceStart]
  if (!device || !DC_SPICE_DEVICES.includes(device)) return undefined
  const first = skipSpiceWhitespace({
    source: line,
    start: spiceTokenEnd({ source: line, start: deviceStart }),
  })
  const firstEnd = spiceTokenEnd({ source: line, start: first })
  const second = skipSpiceWhitespace({ source: line, start: firstEnd })
  const secondEnd = spiceTokenEnd({ source: line, start: second })
  if (secondEnd === line.length) return undefined
  return [line.slice(first, firstEnd), line.slice(second, secondEnd)]
}
