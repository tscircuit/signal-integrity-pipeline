import assert from "node:assert/strict"
import type { GraphicsObject } from "graphics-debug"
import type { CircuitJson } from "../../src/board"
import { boardPictureView } from "../../src/board/picture/board-picture-view"

/** Every frame must give the board picture a finite, nondegenerate camera, including async waits. */
export function assertDrawing({
  circuit,
  frame,
}: {
  circuit: CircuitJson
  frame: {
    drawing: GraphicsObject
    state: string
  }
}): void {
  const { drawing, state } = frame
  const view = boardPictureView({ circuit, drawing })
  assert.ok(
    Object.values(view).every(Number.isFinite),
    `${state}: nonfinite camera ${JSON.stringify(view)}`,
  )
  assert.ok(
    view.maxX > view.minX && view.maxY > view.minY,
    `${state}: degenerate camera`,
  )
}
