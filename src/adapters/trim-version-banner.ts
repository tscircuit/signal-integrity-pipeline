/** Remove the whitespace and asterisks framing the version banner. */
export function trimVersionBanner(line: string): string {
  let start = 0
  let end = line.length
  while (start < end && (line[start] === "*" || line[start].trim() === ""))
    start++
  while (end > start && (line[end - 1] === "*" || line[end - 1].trim() === ""))
    end--
  return line.slice(start, end)
}
