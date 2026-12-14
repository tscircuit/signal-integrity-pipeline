import type { PcbBoard } from "circuit-json"
import { fail } from "../diagnostics"
import { getPointBounds } from "../plan/get-point-bounds"

/** Upper bound on in-board XY separation, including nonrectangular outlines. */
export function boardDiagonal(board: PcbBoard): number {
  if (board.outline?.length) {
    const box = getPointBounds(board.outline)!
    if (box.maxX > box.minX && box.maxY > box.minY)
      return Math.hypot(box.maxX - box.minX, box.maxY - box.minY)
  } else if (
    board.width &&
    board.width > 0 &&
    board.height &&
    board.height > 0
  ) {
    return Math.hypot(board.width, board.height)
  }
  fail(
    "simulation_scope",
    "Supply nearbyGapMm or provide a board outline or positive board dimensions.",
    {
      subjects: [
        { kind: "option", id: "nearbyGapMm" },
        { kind: "record", id: board.pcb_board_id },
      ],
    },
  )
}
