/** Advance over contiguous whitespace. */
export function skipWhitespace({
  text,
  start,
}: {
  text: string
  start: number
}): number {
  let end = start
  while (end < text.length && text[end].trim() === "") end++
  return end
}
