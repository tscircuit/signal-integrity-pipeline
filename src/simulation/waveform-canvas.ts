import type { GraphicsObject } from "graphics-debug"
import {
  type CircuitJson,
  routeBoardDrawing,
  routeCanvas,
  type routeFrame,
} from "../board"
import type { Experiment } from "../model"

/** Use the board drawing when present, otherwise the default frame. */
export function waveformCanvas({
  frame,
  board,
  circuit,
}: {
  frame: ReturnType<typeof routeFrame>
  board?: Pick<Experiment, "circuitJson" | "scope">
  circuit?: CircuitJson
}): GraphicsObject {
  if (board && circuit)
    return routeBoardDrawing({ circuit, scope: board.scope })
  return routeCanvas(frame)
}
