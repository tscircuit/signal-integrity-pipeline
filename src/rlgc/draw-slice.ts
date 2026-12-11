import type { GraphicsObject } from "graphics-debug"
import {
  getPointBounds,
  type RouteFrame,
  type RouteView,
  routeCanvas,
  routeTones,
  withRouteDrawing,
} from "../board"
import { calculateImpedanceOhms } from "./calculate-impedance-ohms"
import { impedanceColor } from "./impedance-color"
import { sliceCut } from "./slice-cut"
import { stackPane } from "./stack-pane"
import type { TransmissionLineRlgcDrawing } from "./transmission-line-rlgc-visual"

/** Link the selected cut to its cross-section pane, sharing the board's impedance scale. */
export function drawSlice({
  state,
  frame,
  view,
  low,
  high,
}: {
  state: TransmissionLineRlgcDrawing
  frame: RouteFrame
  view?: RouteView
  low: number
  high: number
}): GraphicsObject {
  let drawing = routeCanvas()
  const { slice, section, line, materials } = state
  if (!slice || !section) return drawing
  const marker = sliceCut({ slice, unit: frame.unit })
  drawing.polygons!.push(marker)
  const cut = getPointBounds(marker.points)!
  const from = { x: (cut.minX + cut.maxX) / 2, y: (cut.minY + cut.maxY) / 2 }
  let to = { x: from.x, y: frame.pane.maxY }
  if (frame.pane.minX > frame.focus.maxX) to = { x: frame.pane.minX, y: from.y }
  drawing.lines!.push({
    points: [from, to],
    strokeColor: routeTones.slice,
    strokeWidth: frame.unit * 0.18,
    strokeDash: "6 4",
  })
  const conductorDisplay = slice.wires.map((wire, i) => {
    if (view && !view.traces.has(wire.pcbTraceId)) return { color: "#56606b" }
    if (!line)
      return {
        color:
          view?.sources.get(wire.sourceTraceId)?.color ?? routeTones.copper,
      }
    const z0 = calculateImpedanceOhms({ line, i })
    return {
      color: impedanceColor({
        impedance: z0,
        low: Math.min(low, z0),
        high: Math.max(high, z0),
      }),
      label: `${z0.toFixed(0)} Ω`,
    }
  })
  drawing = withRouteDrawing({
    drawing: drawing,
    overlay: stackPane({
      pane: frame.pane,
      section,
      conductorDisplay,
      line,
      materials,
    }),
  })
  return drawing
}
