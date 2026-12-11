import type { Line } from "@flatten-js/core"
import { getTraceSegmentPolygon } from "@tscircuit/circuit-json-util"
import type { LongitudinalInterval } from "./copper/longitudinal-interval"
import type { TraceWire } from "./copper-geometry-types"
import type { CopperPoint } from "./geometry/types"

/** Intersect a wire's axis with the capsule of points within range of one edge. */
export function getEdgeInterval({
  line,
  direction,
  startPoint,
  endPoint,
  lateralLimitMm,
}: {
  line: Line
  direction: TraceWire["direction"]
  startPoint: Readonly<CopperPoint>
  endPoint: Readonly<CopperPoint>
  lateralLimitMm: number
}): LongitudinalInterval | undefined {
  const capsule = getTraceSegmentPolygon(
    { x: startPoint[0], y: startPoint[1] },
    { x: endPoint[0], y: endPoint[1] },
    lateralLimitMm * 2,
  )
  const positionsMm = line
    .intersect(capsule)
    .map(({ x, y }) => x * direction[0] + y * direction[1])
  if (positionsMm.length < 2) return undefined
  return { startMm: Math.min(...positionsMm), endMm: Math.max(...positionsMm) }
}
