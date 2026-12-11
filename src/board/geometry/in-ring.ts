import { getBand } from "./get-band"
import { getRingBounds } from "./get-ring-bounds"
import { indexRing } from "./index-ring"
import type { CopperPoint as Point } from "./types"

/** Even-odd point-in-ring test over only the edges whose y extent can cross the point's row. */
export function inRing({
  point,
  ring,
}: {
  point: Readonly<Point>
  ring: readonly Readonly<Point>[]
}): boolean {
  const [minX, minY, maxX, maxY] = getRingBounds(ring)
  const [x, y] = point
  if (x < minX || y < minY || x > maxX || y > maxY) return false
  const { bandHeight, bands } = indexRing(ring)
  const band = getBand({
    y,
    minY,
    bandHeight,
    bandCount: bands.length,
  })
  let inside = false
  for (const i of bands[band]) {
    const a = ring[i]
    const b = ring[(i || ring.length) - 1]
    if (
      a[1] > y !== b[1] > y &&
      x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]
    )
      inside = !inside
  }
  return inside
}
