import { getBand } from "./get-band"
import { getRingBounds } from "./get-ring-bounds"
import { EDGES_PER_BAND, type RingIndex, ringIndices } from "./in-ring-shared"
import type { CopperPoint as Point } from "./types"

/** Build the edge bands on the first containment query inside the ring's bounds. */
export function indexRing(ring: readonly Readonly<Point>[]): RingIndex {
  const cached = ringIndices.get(ring)
  if (cached) return cached
  const [, minY, , maxY] = getRingBounds(ring)
  const bandCount = Math.max(1, Math.floor(ring.length / EDGES_PER_BAND))
  const bandHeight = (maxY - minY) / bandCount || 1
  const bands: number[][] = Array.from({ length: bandCount }, () => [])
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const yMin = Math.min(ring[i][1], ring[j][1])
    const yMax = Math.max(ring[i][1], ring[j][1])
    const low = getBand({ y: yMin, minY, bandHeight, bandCount })
    const high = getBand({ y: yMax, minY, bandHeight, bandCount })
    for (let band = low; band <= high; band++) bands[band].push(i)
  }
  const index: RingIndex = { bandHeight, bands }
  ringIndices.set(ring, index)
  return index
}
