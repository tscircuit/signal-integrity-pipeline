import type { Point, Polygon } from "graphics-debug"
import { getDirection } from "./plan/get-direction"
import { offsetPoint } from "./plan/offset-point"
import {
  MIN_PATH_CHEVRON_LENGTH,
  PATH_CHEVRON_SPACING,
  type PlanWire,
} from "./plan-copper-shared"

/** Directional chevrons spaced across each trace, independent of wire vertices. */
export function buildPathChevrons({
  wires,
  from,
  unitMm,
  label,
  color,
}: {
  wires: readonly PlanWire[]
  from?: Point
  unitMm: number
  label: string
  color: string
}): Polygon[] {
  const first = wires[0]?.points[0]
  const last = wires.at(-1)?.points.at(-1)
  if (!first || !last) return []
  let isReversed = false
  if (from)
    isReversed =
      getDirection({ from, to: first }).lengthMm >
      getDirection({ from, to: last }).lengthMm
  const segments = wires.flatMap(({ points }) =>
    points.slice(1).map((to, i) => {
      const start = points[i]
      if (isReversed)
        return { start: to, axis: getDirection({ from: to, to: start }) }
      return { start, axis: getDirection({ from: start, to }) }
    }),
  )
  if (isReversed) segments.reverse()
  const total = segments.reduce(
    (length, segment) => length + segment.axis.lengthMm,
    0,
  )
  const count = Math.floor(total / (unitMm * PATH_CHEVRON_SPACING)) + 1
  if (total < unitMm * MIN_PATH_CHEVRON_LENGTH) return []
  let traversed = 0
  let next = total / (count + 1)
  const shapes: Polygon[] = []
  for (const { start, axis } of segments) {
    while (next <= traversed + axis.lengthMm && next < total - unitMm) {
      const point = offsetPoint({ point: start, axis, along: next - traversed })
      const points = [
        [-0.7, -0.68],
        [0.16, 0],
        [-0.7, 0.68],
        [-0.16, 0.68],
        [0.7, 0],
        [-0.16, -0.68],
      ].map(([along, across]) =>
        offsetPoint({
          point,
          axis,
          along: along * unitMm,
          across: across * unitMm,
        }),
      )
      shapes.push({
        points,
        fill: color,
        stroke: "#fff",
        strokeWidth: unitMm * 0.23,
        layer: "paths",
        label,
      })
      next += total / (count + 1)
    }
    traversed += axis.lengthMm
  }
  return shapes
}
