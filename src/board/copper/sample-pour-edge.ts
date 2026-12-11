import type { PolygonEdge } from "@flatten-js/core"
import type { CopperPoint } from "../geometry/types"
import { POUR_CHORD_TOLERANCE_MM } from "./normalize-reference-pour-shared"

/** Tessellate a pour edge with bounded sagitta, preserving its start and axis extrema. */
export function samplePourEdge(edge: PolygonEdge): CopperPoint[] {
  const shape = edge.shape
  if (!("r" in shape)) return [[shape.start.x, shape.start.y]]
  return shape.breakToFunctional().flatMap((arc) => {
    const maxAngle =
      4 *
      Math.asin(Math.min(1, Math.sqrt(POUR_CHORD_TOLERANCE_MM / (2 * arc.r))))
    const steps = Math.max(1, Math.ceil(arc.sweep / maxAngle))
    if (!Number.isFinite(steps))
      throw new Error("Reference pour has an unusable arc")
    const points: CopperPoint[] = [[arc.start.x, arc.start.y]]
    for (let index = 1; index < steps; index++) {
      const point = arc.pointAtLength((index * arc.length) / steps)
      if (point) points.push([point.x, point.y])
    }
    return points
  })
}
