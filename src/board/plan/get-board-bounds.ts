import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { Viewbox } from "graphics-debug"
import { getPointBounds } from "./get-point-bounds"
import { getTracePoints } from "./get-trace-points"

/** The board's physical extent, including unscoped copper on boards without a boundary. */
/** @internal */
export function getBoardBounds(db: CircuitJsonUtilObjects): Viewbox {
  const board = db.pcb_board.getWhere({})
  if (board?.outline) {
    const outline = getPointBounds(board.outline)
    if (outline !== undefined) return outline
  }
  if (board?.width && board.height)
    return {
      minX: board.center.x - board.width / 2,
      maxX: board.center.x + board.width / 2,
      minY: board.center.y - board.height / 2,
      maxY: board.center.y + board.height / 2,
    }
  const points = [
    ...db.pcb_trace.list().flatMap(getTracePoints),
    ...db.pcb_port.list(),
    ...db.pcb_via.list(),
    ...db.pcb_smtpad.list().flatMap((pad) => {
      if (pad.shape === "polygon") return pad.points
      return [{ x: pad.x, y: pad.y }]
    }),
    ...db.pcb_plated_hole.list(),
    ...db.pcb_hole.list(),
    ...db.pcb_component.list().map(({ center }) => center),
  ]
  const positioned = getPointBounds(points)
  if (positioned !== undefined) return positioned
  // Keep the empty PCB coordinate system visible for planning errors.
  return { minX: -1, maxX: 1, minY: -1, maxY: 1 }
}
