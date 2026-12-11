import type { GraphicsObject } from "graphics-debug"
import {
  type CircuitJson,
  type RouteView,
  routeCanvas,
  routeNets,
  routeStroke,
  routeTones,
} from "../board"
import type { Copper } from "../model"
import { drawingPoint } from "./drawing-point"

/** Draw the copper picked by the scope, or every wire when there is no scope. */
export function drawCopper({
  geometry,
  circuitJson,
  view,
}: {
  geometry: Copper
  circuitJson?: CircuitJson
  view?: RouteView
}): NonNullable<GraphicsObject["lines"]> {
  const drawing = routeCanvas()
  if (view && circuitJson) {
    drawing.lines!.push(
      ...routeNets({
        circuit: circuitJson,
        view,
        traceIds: view.traces,
        color: () => routeTones.copper,
      }),
    )
    return drawing.lines!
  }
  for (const wire of geometry.wires)
    drawing.lines!.push(
      ...routeStroke({
        points: [wire.startPoint, wire.endPoint].map(drawingPoint),
        color: routeTones.copper,
        width: wire.widthMm,
        layer: wire.layer,
      }),
    )
  return drawing.lines!
}
