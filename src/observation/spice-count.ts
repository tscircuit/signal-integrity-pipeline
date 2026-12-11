import { skipWhitespace } from "./skip-whitespace"
import { spiceFieldStarts } from "./spice-field-starts"
import { whitespaceLineEnd } from "./whitespace-line-end"

/** Read the first line for this count that contains only an unsigned integer and whitespace. */
export function spiceCount({
  text,
  label,
}: {
  text: string
  label: string
}): number {
  for (const field of spiceFieldStarts({ text, label })) {
    const start = skipWhitespace({ text, start: field + label.length })
    let end = start
    while (text[end] >= "0" && text[end] <= "9") end++
    if (end > start && whitespaceLineEnd({ text, start: end }) !== undefined)
      return Number(text.slice(start, end))
  }
  return NaN
}
