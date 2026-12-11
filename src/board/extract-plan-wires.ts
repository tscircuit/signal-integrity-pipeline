import type { PcbTrace } from "circuit-json"
import type { Point } from "graphics-debug"
import type { PlanWire } from "./plan-copper-shared"

/** Break at layer or width changes while preserving connections to vias and pads. */
export function extractPlanWires(trace: PcbTrace): PlanWire[] {
  const wires: PlanWire[] = []
  for (const [index, end] of trace.route.slice(1).entries()) {
    const start = trace.route[index]
    let wire = end
    if (start.route_type === "wire") wire = start
    if (wire.route_type !== "wire") continue
    let a: Point = start as Point
    if (start.route_type === "through_pad") a = start.end
    let b: Point = end as Point
    if (end.route_type === "through_pad") b = end.start
    if (a.x === b.x && a.y === b.y) continue
    const strokeWidthMm = Math.max(wire.width, wire.end_width || wire.width)
    const previous = wires.at(-1)
    const last = previous?.points.at(-1)
    if (
      previous?.layer === wire.layer &&
      previous.strokeWidthMm === strokeWidthMm &&
      last?.x === a.x &&
      last.y === a.y
    )
      previous.points.push(b)
    else wires.push({ points: [a, b], strokeWidthMm, layer: wire.layer })
  }
  return wires
}
