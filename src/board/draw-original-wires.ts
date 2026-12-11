import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { Line } from "graphics-debug"
import type { TraceWire } from "./copper-geometry-types"
import { planColors } from "./plan-visual-types"

/** Draw the original trace as a light outline behind the modeled wire. */
export function drawOriginalWires({
  db,
  pcbTraceIds,
  unitMm,
}: {
  db: CircuitJsonUtilObjects
  pcbTraceIds: ReadonlySet<TraceWire["pcbTraceId"]>
  unitMm: number
}): Line[] {
  return db.pcb_trace.list().flatMap(({ pcb_trace_id, route }): Line[] => {
    if (!pcbTraceIds.has(pcb_trace_id)) return []
    return route.flatMap((end, index): Line[] => {
      if (index === 0) return []
      const start = route[index - 1]
      if (
        start.route_type === "through_pad" ||
        end.route_type === "through_pad"
      )
        return []
      if (start.x === end.x && start.y === end.y) return []
      let widthMm = unitMm
      if (start.route_type === "wire") widthMm = start.width
      else if (end.route_type === "wire") widthMm = end.width
      return [
        {
          points: [start, end].map(({ x, y }) => ({ x, y })),
          strokeColor: planColors.excluded,
          strokeWidth: widthMm + unitMm * 0.65,
        },
      ]
    })
  })
}
