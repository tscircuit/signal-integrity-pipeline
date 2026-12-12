/** Cosine spacing resolves fields at conductor edges while keeping an exact boundary node. */
export function viaGrid({
  edges,
  guides = [],
  count,
}: {
  edges: number[]
  guides?: number[]
  count: number
}): number[] {
  // Omit optional grading guides within one nanometre of a physical boundary.
  const separationMm = 1e-6
  const extra = guides.filter((x) =>
    edges.every((y) => Math.abs(x - y) > separationMm),
  )
  const ordered = [...new Set([...edges, ...extra])].sort((a, b) => a - b)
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
