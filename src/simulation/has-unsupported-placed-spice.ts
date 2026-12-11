import { isSpiceLineBreak } from "./netlist/is-spice-line-break"
import { isSpiceWordCharacter } from "./netlist/is-spice-word-character"
import { skipSpiceWhitespace } from "./netlist/skip-spice-whitespace"
import {
  UNSUPPORTED_SPICE_DEVICES,
  unsupportedSpiceDirectives,
} from "./netlist-shared"

/** Find directives and device types excluded from placed passive subcircuits. */
export function hasUnsupportedPlacedSpice(source: string): boolean {
  for (let start = 0; start < source.length; start++) {
    if (start > 0 && !isSpiceLineBreak(source[start - 1])) continue
    start = skipSpiceWhitespace({ source, start })
    const first = source[start]
    if (first && UNSUPPORTED_SPICE_DEVICES.includes(first)) return true
    if (first !== ".") continue

    let end = start + 1
    while (isSpiceWordCharacter(source[end])) end++
    const directive = source.slice(start + 1, end).toLowerCase()
    if (unsupportedSpiceDirectives.includes(directive)) return true
  }
  return false
}
