import type { Line } from "graphics-debug"
import { getDirection } from "./plan/get-direction"
import { offsetPoint } from "./plan/offset-point"
import type { PlanWire } from "./plan-copper-shared"

/** Trace ticks sit just inside the partition, away from the endpoint glyphs. */
export function buildTraceTicks({
  wires,
  unitMm,
  label,
  color,
}: {
  wires: readonly PlanWire[]
  unitMm: number
  label: string
  color: string
}): Line[] {
  const first = wires[0]
  const last = wires.at(-1)
  if (!first || !last) return []
  return [
    [first.points[0], first.points[1]],
    [last.points[last.points.length - 1], last.points[last.points.length - 2]],
  ].flatMap(([from, to]) => {
    const axis = getDirection({ from, to })
    if (axis.lengthMm === 0) return []
    const point = offsetPoint({
      point: from,
      axis,
      along: Math.min(unitMm * 2.2, axis.lengthMm * 0.32),
    })
    const tickHalfWidthMm = Math.max(unitMm, first.strokeWidthMm * 0.9)
    const points = [-tickHalfWidthMm, tickHalfWidthMm].map((across) =>
      offsetPoint({ point, axis, across }),
    )
    return [
      {
        points,
        strokeWidth: unitMm * 0.62,
        strokeColor: "#fff",
        label,
        layer: "traces",
        zIndex: 3,
      },
      {
        points,
        strokeWidth: unitMm * 0.29,
        strokeColor: color,
        label,
        layer: "traces",
        zIndex: 3,
      },
    ]
  })
}
