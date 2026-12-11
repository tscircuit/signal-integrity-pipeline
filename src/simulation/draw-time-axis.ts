import type { GraphicsObject } from "graphics-debug"
import { routeCanvas, routeText, routeTones } from "../board"
import { plotX } from "./plot-x"
import { roundTicks } from "./waveform/round-ticks"
import { EYE_INTERVALS, type PlotCoordinates } from "./waveform-visual-shared"

/** Draw the time scale for a transient capture or an eye spanning two unit intervals. */
export function drawTimeAxis({
  coordinates,
  eye,
  start,
  durationSeconds,
  unit,
  size,
}: {
  coordinates: PlotCoordinates
  eye: boolean
  start: number
  durationSeconds: number
  unit: number
  size: number
}): GraphicsObject {
  const drawing = routeCanvas()
  const { plot } = coordinates
  if (eye) {
    for (const tick of [0, 1, EYE_INTERVALS]) {
      const x = plotX({ coordinates, time: tick })
      drawing.lines!.push({
        points: [
          { x, y: plot.minY },
          { x, y: plot.maxY },
        ],
        strokeColor: routeTones.paneEdge,
        strokeWidth: unit * 0.15,
      })
      let label = "0"
      if (tick) label = `${tick} UI`
      drawing.texts!.push(
        routeText({
          x,
          y: plot.minY - unit * 1.5,
          text: label,
          color: routeTones.quiet,
          size,
          anchor: "top_center",
        }),
      )
    }
    return drawing
  }
  const [scale, name] = (
    [
      [1, "s"],
      [1e3, "ms"],
      [1e6, "µs"],
      [1e9, "ns"],
      [1e12, "ps"],
    ] as const
  ).find(([scale]) => durationSeconds * scale >= 1) ?? [1e12, "ps"]
  for (const tick of roundTicks({
    low: start * scale,
    high: durationSeconds * scale,
    count: 5,
  })) {
    drawing.lines!.push({
      points: [
        {
          x: plotX({ coordinates, time: tick.value / scale }),
          y: plot.minY,
        },
        {
          x: plotX({ coordinates, time: tick.value / scale }),
          y: plot.minY - unit,
        },
      ],
      strokeColor: routeTones.quiet,
      strokeWidth: unit * 0.15,
    })
    drawing.texts!.push(
      routeText({
        x: plotX({ coordinates, time: tick.value / scale }),
        y: plot.minY - unit * 1.5,
        text: `${tick.text} ${name}`,
        color: routeTones.quiet,
        size,
        anchor: "top_center",
      }),
    )
  }
  return drawing
}
