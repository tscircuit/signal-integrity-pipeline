import type { StringOffsets } from "../netlist/subcircuit-name-range"
import { LINE_ENDINGS } from "./receiver-threshold-shared"
import { skipWhitespace } from "./skip-whitespace"

/** Find a case-insensitive keyword at a line start, allowing leading whitespace. */
export function ibisLinePrefix({
  text,
  prefix,
  from,
}: {
  text: string
  prefix: string
  from: number
}): StringOffsets | undefined {
  for (let start = from; start < text.length; start++) {
    if (start > 0 && !LINE_ENDINGS.includes(text[start - 1])) continue
    const keyword = skipWhitespace({ text, start })
    const end = keyword + prefix.length
    if (text.slice(keyword, end).toLowerCase() === prefix) return { start, end }
    start = keyword
  }
  return undefined
}
