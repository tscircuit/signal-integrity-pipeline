import { isSpiceLineBreak } from "./is-spice-line-break"
import { isSpiceWordCharacter } from "./is-spice-word-character"
import { skipSpiceWhitespace } from "./skip-spice-whitespace"
import { SPICE_TERMINAL_LINE_ENDINGS } from "./spice-terminal-line-endings"
import { spiceTokenEnd } from "./spice-token-end"
import { splitSpicePins } from "./split-spice-pins"

/** Read terminals from the first placed subcircuit header with a name and terminal field. */
export function placedSubcircuitPins(source: string): string[] | undefined {
  for (
    let start = source.indexOf(".");
    start !== -1;
    start = source.indexOf(".", start + 1)
  ) {
    if (start > 0 && !isSpiceLineBreak(source[start - 1])) continue
    let keywordEnd = start + 1
    while (isSpiceWordCharacter(source[keywordEnd])) keywordEnd++
    if (source.slice(start + 1, keywordEnd).toLowerCase() !== "subckt") continue

    const nameStart = skipSpiceWhitespace({ source, start: keywordEnd })
    if (nameStart === keywordEnd) continue
    const nameEnd = spiceTokenEnd({ source, start: nameStart })
    if (nameEnd === source.length) continue

    const pinsStart = skipSpiceWhitespace({ source, start: nameEnd })
    if (pinsStart === source.length) {
      // A spaces-only terminal field can follow the required separator.
      for (let offset = nameEnd + 1; offset < source.length; offset++) {
        if (!SPICE_TERMINAL_LINE_ENDINGS.includes(source[offset])) return [""]
      }
      continue
    }
    let pinsEnd = pinsStart
    while (
      pinsEnd < source.length &&
      !SPICE_TERMINAL_LINE_ENDINGS.includes(source[pinsEnd])
    )
      pinsEnd++
    return splitSpicePins(source.slice(pinsStart, pinsEnd).trim())
  }
  return undefined
}
