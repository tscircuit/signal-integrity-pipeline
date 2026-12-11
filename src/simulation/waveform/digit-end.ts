/** Advance over contiguous ASCII digits. */
export function digitEnd({
  text,
  start,
}: {
  text: string
  start: number
}): number {
  let end = start
  while (text[end] >= "0" && text[end] <= "9") end++
  return end
}
