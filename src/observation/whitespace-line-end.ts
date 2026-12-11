import { isLineBreak } from "./is-line-break"

/** Find the last line boundary in the whitespace after a field. */
export function whitespaceLineEnd({
  text,
  start,
}: {
  text: string
  start: number
}): number | undefined {
  let end: number | undefined
  for (let i = start; i < text.length; i++) {
    if (text[i].trim() !== "") return end
    if (isLineBreak(text[i])) end = i
  }
  return text.length
}
