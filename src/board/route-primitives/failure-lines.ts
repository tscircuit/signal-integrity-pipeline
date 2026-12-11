import { FAILURE_LINE_LIMIT } from "./route-failure-shared"

/** Find at most three line endings at whitespace without breaking identifiers. */
export function failureLines({
  message,
  perLine,
}: {
  message: string
  perLine: number
}): string[] {
  const lines: string[] = []
  let start = 0
  while (start < message.length && lines.length < FAILURE_LINE_LIMIT) {
    let boundary = start
    for (
      let end = start + 1;
      end <= Math.min(start + perLine, message.length);
      end++
    ) {
      if ("\r\n\u2028\u2029".includes(message[end - 1])) break
      if (end === message.length || message[end].trim() === "") boundary = end
    }
    if (boundary === start) {
      start++
      continue
    }
    lines.push(message.slice(start, boundary + 1))
    start = boundary + 1
  }
  if (lines.length === 0) return [message]
  return lines
}
