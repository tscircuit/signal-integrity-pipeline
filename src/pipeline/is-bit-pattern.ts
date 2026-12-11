/** Check for a nonempty string of literal binary digits. */
export function isBitPattern(pattern: string): boolean {
  if (pattern.length === 0) return false
  for (const bit of pattern) {
    if (bit !== "0" && bit !== "1") return false
  }
  return true
}
