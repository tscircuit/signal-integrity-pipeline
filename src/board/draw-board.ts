import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { GraphicsObject, Viewbox } from "graphics-debug"
import { getBoxPoints } from "./plan/get-box-points"
import { planColors } from "./plan-visual-types"

/** Draw the board title, caption and outline before adding copper. */
export function drawBoard({
  db,
  board,
  unitMm,
  error,
}: {
  db: CircuitJsonUtilObjects
  board: Viewbox
  unitMm: number
  error?: string
}): GraphicsObject {
  let outline = getBoxPoints(board)
  const boardOutline = db.pcb_board.getWhere({})?.outline
  if (boardOutline?.length) outline = boardOutline
  const title = "Copper geometry extraction"
  let statusColor: string = planColors.quiet
  if (error) statusColor = planColors.failure
  return {
    title,
    coordinateSystem: "cartesian",
    polygons: [
      {
        points: outline,
        stroke: planColors.excluded,
        strokeWidth: unitMm * 0.2,
        fill: "none",
      },
    ],
    texts: [
      {
        x: board.minX,
        y: board.maxY + unitMm * 3.9,
        anchorSide: "bottom_left",
        text: title,
        fontSize: unitMm * 2.7,
        color: planColors.ink,
      },
      {
        x: board.minX,
        y: board.maxY + unitMm * 1.7,
        anchorSide: "bottom_left",
        text:
          error ||
          "Ticks mark section boundaries. Circles mark pad contacts and vias. Dashes mark ideal joins.",
        fontSize: unitMm * 1.45,
        color: statusColor,
      },
    ],
  }
}
