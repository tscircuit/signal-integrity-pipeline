import { Line, Point, Vector } from "@flatten-js/core"
import type { LongitudinalInterval } from "./copper/longitudinal-interval"
import type { ReferencePour, TraceWire } from "./copper-geometry-types"
import { MIN_WIRE_LENGTH_MM } from "./copper-geometry-wire"
import { getEdgeInterval } from "./get-edge-interval"
import { MAX_REFERENCE_EDGE_DISTANCE_MM } from "./reference-edge-distance"

/** Ranges where a pour's edge is within the combined lateral and vertical limit. */
export function computeEdgeCoverage({
  wire,
  pour,
  verticalGapMm,
}: {
  wire: TraceWire
  pour: ReferencePour
  verticalGapMm: number
}): LongitudinalInterval[] {
  if (verticalGapMm >= MAX_REFERENCE_EDGE_DISTANCE_MM) return []
  const lateralLimitMm = Math.sqrt(
    MAX_REFERENCE_EDGE_DISTANCE_MM ** 2 - verticalGapMm ** 2,
  )
  const [x, y] = wire.direction
  const [originX, originY] = wire.startPoint
  // Every capsule point lies within lateralLimitMm of its edge; twice that keeps the skip exact.
  const skipOffsetMm = 2 * lateralLimitMm
  const line = new Line(new Point(...wire.startPoint), new Vector(-y, x))
  const edgeIntervals = pour.polygon
    .flatMap((ring) =>
      ring.flatMap((startPoint, index) => {
        const endPoint = ring[(index + 1) % ring.length]
        const startOffsetMm =
          -(startPoint[0] - originX) * y + (startPoint[1] - originY) * x
        const endOffsetMm =
          -(endPoint[0] - originX) * y + (endPoint[1] - originY) * x
        if (
          (startOffsetMm > skipOffsetMm && endOffsetMm > skipOffsetMm) ||
          (startOffsetMm < -skipOffsetMm && endOffsetMm < -skipOffsetMm)
        )
          return []
        const edgeInterval = getEdgeInterval({
          line,
          direction: wire.direction,
          startPoint,
          endPoint,
          lateralLimitMm,
        })
        if (!edgeInterval) return []
        return [edgeInterval]
      }),
    )
    .sort((first, second) => first.startMm - second.startMm)
  const coverage: LongitudinalInterval[] = []
  for (const edgeInterval of edgeIntervals) {
    const previous = coverage.at(-1)
    if (
      !previous ||
      edgeInterval.startMm > previous.endMm + MIN_WIRE_LENGTH_MM
    ) {
      coverage.push(edgeInterval)
      continue
    }
    coverage[coverage.length - 1] = {
      ...previous,
      endMm: Math.max(previous.endMm, edgeInterval.endMm),
    }
  }
  return coverage
}
