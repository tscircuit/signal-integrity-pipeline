import type { GraphicsObject } from "graphics-debug"
import { routeCanvas, routeTones } from "../board"
import { plotX } from "./plot-x"
import { plotY } from "./plot-y"
import {
  ENVELOPE_COLUMNS,
  type EnvelopeInput,
  type SampleExtent,
} from "./waveform-visual-shared"

/** Shade the full far-end voltage range in each time bucket. */
export function drawEnvelope({
  input,
}: {
  input: EnvelopeInput
}): NonNullable<GraphicsObject["lines"]> {
  const drawing = routeCanvas()
  const { series, curveContext, unit, start, durationSeconds } = input
  const { coordinates, times, from } = curveContext
  const { plot, timeSpan } = coordinates
  const duration = durationSeconds - start
  const columns: SampleExtent[] = Array.from(
    { length: ENVELOPE_COLUMNS },
    () => [Infinity, -Infinity],
  )
  for (let j = from; j < times.length; j++) {
    const fraction = (times[j] - start) / timeSpan
    const index = Math.min(
      ENVELOPE_COLUMNS - 1,
      Math.floor(fraction * ENVELOPE_COLUMNS),
    )
    const column = columns[index]
    for (const { entry } of series) {
      const level = entry.voltageLevels[j]
      column[0] = Math.min(column[0], level)
      column[1] = Math.max(column[1], level)
    }
  }
  const columnWidth = (plot.maxX - plot.minX) / ENVELOPE_COLUMNS
  for (const [i, [low, high]] of columns.entries()) {
    if (!(high >= low)) continue
    const time = start + ((i + 0.5) * duration) / ENVELOPE_COLUMNS
    const x = plotX({ coordinates, time })
    drawing.lines!.push({
      points: [
        { x, y: plotY({ coordinates, voltage: low }) },
        { x, y: plotY({ coordinates, voltage: high }) + unit * 0.05 },
      ],
      strokeColor: routeTones.envelope,
      strokeWidth: columnWidth * 1.05,
      zIndex: -0.4,
    })
  }
  return drawing.lines!
}
