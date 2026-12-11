import type { GraphicsObject, Viewbox } from "graphics-debug"
import { routeCanvas, routeText, routeTones } from "../board"
import { impedanceColorAt } from "./impedance-color-at"

/** The impedance scale at the pane's foot: a gradient strip between the lowest and highest Z0. */
export function impedanceBar({
  pane,
  low,
  high,
}: {
  pane: Viewbox
  low: number
  high: number
}): GraphicsObject {
  const drawing = routeCanvas()
  const unit = Math.max(pane.maxX - pane.minX, pane.maxY - pane.minY) / 100
  const left = pane.minX + (pane.maxX - pane.minX) * 0.3
  const right = pane.maxX - (pane.maxX - pane.minX) * 0.3
  const y = pane.minY + unit * 2.5
  for (let i = 0; i < 24; i++)
    drawing.rects!.push({
      center: { x: left + ((right - left) * (i + 0.5)) / 24, y },
      width: (right - left) / 24,
      height: unit * 1.2,
      fill: impedanceColorAt((i + 0.5) / 24),
    })
  drawing.texts!.push(
    routeText({
      x: left - unit,
      y,
      text: `${low.toFixed(0)} Ω`,
      color: routeTones.quiet,
      size: unit * 2.6,
      anchor: "center_right",
    }),
  )
  drawing.texts!.push(
    routeText({
      x: right + unit,
      y,
      text: `${high.toFixed(0)} Ω`,
      color: routeTones.quiet,
      size: unit * 2.6,
      anchor: "center_left",
    }),
  )
  return drawing
}
