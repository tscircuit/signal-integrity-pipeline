import type { Viewbox } from "graphics-debug"
import { failureLines } from "./failure-lines"
import { routeCopperTones } from "./route-copper-tones"
import type { RouteDrawing } from "./route-drawing"
import { routeText } from "./route-text"

/** Wrap the solver's own diagnostic in red inside the reserved region. */
export function routeFailure({
  box,
  message,
}: {
  box: Viewbox
  message: string
}): RouteDrawing["texts"] {
  const width = box.maxX - box.minX
  const size = Math.max(
    1e-5,
    Math.min((box.maxY - box.minY) * 0.06, width / 40),
  )
  const perLine = Math.max(10, Math.floor((width * 0.9) / (size * 0.6)))
  return failureLines({ message, perLine }).map((line, i) =>
    routeText({
      x: box.minX + width * 0.05,
      y: box.maxY - size * (1.6 + i * 1.3),
      text: line.trim(),
      color: routeCopperTones.failure,
      size,
      anchor: "center_left",
    }),
  )
}
