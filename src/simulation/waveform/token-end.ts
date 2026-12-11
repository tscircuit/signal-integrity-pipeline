/** Find the end of a model name or a typical-value token. */
export function tokenEnd({
  text,
  start,
}: {
  text: string
  start: number
}): number {
  let end = start
  while (end < text.length && text[end].trim() !== "") end++
  return end
}
