import type { PlotCoordinates } from "./waveform-visual-shared"

/** Convert seconds, or unit intervals in an eye, to the plot. */
export function plotX({
  coordinates,
  time,
}: {
  coordinates: PlotCoordinates
  time: number
}): number {
  const { plot, origin, timeSpan } = coordinates
  return plot.minX + ((time - origin) / timeSpan) * (plot.maxX - plot.minX)
}
