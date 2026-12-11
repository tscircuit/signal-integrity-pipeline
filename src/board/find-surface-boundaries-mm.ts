import { getWirePoint } from "./copper/get-wire-point"
import { SECTION_TOLERANCE_MM } from "./copper-geometry-sweep-shared"
import type { ReferencePour, TraceWire } from "./copper-geometry-types"
import { MIN_WIRE_LENGTH_MM } from "./copper-geometry-wire"
import { getRingBounds } from "./geometry/get-ring-bounds"

/** Include vertices and endpoints of collinear edges; the sweep deduplicates shared positions. */
export function findSurfaceBoundariesMm({
  wire,
  pours,
}: {
  wire: TraceWire
  pours: readonly ReferencePour[]
}): number[] {
  const [x, y] = wire.direction
  const boundariesMm: number[] = []
  const first = getWirePoint({ wire, positionMm: wire.longitudinalMinMm })
  const last = getWirePoint({ wire, positionMm: wire.longitudinalMaxMm })
  // Kept boundaries lie within MIN_WIRE_LENGTH_MM of the wire, so pours whose bounds miss it add none.
  const marginMm = MIN_WIRE_LENGTH_MM + SECTION_TOLERANCE_MM
  const wireMinX = Math.min(first[0], last[0]) - marginMm
  const wireMaxX = Math.max(first[0], last[0]) + marginMm
  const wireMinY = Math.min(first[1], last[1]) - marginMm
  const wireMaxY = Math.max(first[1], last[1]) + marginMm
  for (const pour of pours) {
    if (pour.layer === wire.layer) continue
    const [minX, minY, maxX, maxY] = getRingBounds(pour.polygon[0])
    if (
      minX > wireMaxX ||
      maxX < wireMinX ||
      minY > wireMaxY ||
      maxY < wireMinY
    )
      continue
    for (const ring of pour.polygon) {
      const [ringMinX, ringMinY, ringMaxX, ringMaxY] = getRingBounds(ring)
      if (
        ringMinX > wireMaxX ||
        ringMaxX < wireMinX ||
        ringMinY > wireMaxY ||
        ringMaxY < wireMinY
      )
        continue
      for (const [index, startPoint] of ring.entries()) {
        const endPoint = ring[(index + 1) % ring.length]
        const startOffsetMm =
          -startPoint[0] * y + startPoint[1] * x - wire.lateralOffsetMm
        const endOffsetMm =
          -endPoint[0] * y + endPoint[1] * x - wire.lateralOffsetMm
        if (Math.abs(startOffsetMm) <= MIN_WIRE_LENGTH_MM)
          boundariesMm.push(startPoint[0] * x + startPoint[1] * y)
        if (
          (startOffsetMm < 0 && endOffsetMm > 0) ||
          (startOffsetMm > 0 && endOffsetMm < 0)
        ) {
          const fraction = startOffsetMm / (startOffsetMm - endOffsetMm)
          const crossingX =
            startPoint[0] + (endPoint[0] - startPoint[0]) * fraction
          const crossingY =
            startPoint[1] + (endPoint[1] - startPoint[1]) * fraction
          boundariesMm.push(crossingX * x + crossingY * y)
        }
      }
    }
  }
  return boundariesMm.filter(
    (positionMm) =>
      positionMm > wire.longitudinalMinMm + MIN_WIRE_LENGTH_MM &&
      positionMm < wire.longitudinalMaxMm - MIN_WIRE_LENGTH_MM,
  )
}
