import { Box } from "@flatten-js/core"
import type { Viewbox } from "graphics-debug"
import { fitBox } from "./fit-box"

/** The board window and its geometric scale before reserving header space. */
/** @internal */
export interface PlanFrame {
  box: Viewbox
  crop?: Box
  widthMm: number
  unitMm: number
}

/** Preserve a common stroke and marker scale across board sizes. */
const BOARD_WIDTH_IN_DRAWING_UNITS = 92

/** Favor a focused view when the board is substantially larger than the search envelope. */
const BOARD_TO_FOCUS_RATIO = 3

/** Use full board context on small boards and crop large boards around scoped copper. */
/** @internal */
export function buildPlanFrame({
  board,
  focus,
}: {
  board: Viewbox
  focus?: Viewbox
}): PlanFrame {
  let window = board
  const boardSpanMm = Math.max(board.maxX - board.minX, board.maxY - board.minY)
  if (
    focus &&
    boardSpanMm >
      BOARD_TO_FOCUS_RATIO *
        Math.max(focus.maxX - focus.minX, focus.maxY - focus.minY, 1)
  ) {
    window = focus
  }
  const box = fitBox(window)
  const widthMm = box.maxX - box.minX
  const frame: PlanFrame = {
    box,
    widthMm,
    unitMm: widthMm / BOARD_WIDTH_IN_DRAWING_UNITS,
  }
  if (window !== board)
    frame.crop = new Box(box.minX, box.minY, box.maxX, box.maxY)
  return frame
}
