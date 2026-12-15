/** Emit short runtime lists inline and wrap longer lists at element boundaries. */
export function runtimeList(items: string[]): string {
  const inline = JSON.stringify(items)
  if (inline.length <= 75) return inline
  return JSON.stringify(items, null, 2)
}
