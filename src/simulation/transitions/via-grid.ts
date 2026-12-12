/** Cosine spacing resolves fields at conductor edges while keeping an exact boundary node. */
export function viaGrid({
  edges,
  count,
}: {
  edges: number[]
  count: number
}): number[] {
  const ordered = [...new Set(edges)].sort((a, b) => a - b)
  const grid = [ordered[0]]
  for (let i = 1; i < ordered.length; i++) {
    const a = ordered[i - 1]
    const b = ordered[i]
    for (let j = 1; j < count; j++) {
      const x = a + ((b - a) * (1 - Math.cos((Math.PI * j) / count))) / 2
      if (x > grid[grid.length - 1] && x < b) grid.push(x)
    }
    grid.push(b)
  }
  return grid
}
