import { isSpiceWhitespace } from "./is-spice-whitespace"

/** Advance to the next non-whitespace character or the end of the string. */
export function skipWhitespace({
  text,
  start,
}: {
  text: string
  start: number
}): number {
  while (start < text.length && isSpiceWhitespace(text.charCodeAt(start)))
    start++
  return start
}
