import type { PlotCoordinates } from "./waveform-visual-shared"

/** Convert volts to the plot, bottom to top. */
export function plotY({
  coordinates,
  voltage,
}: {
  coordinates: PlotCoordinates
  voltage: number
}): number {
  const { plot, bottom, top } = coordinates
  return (
    plot.minY + ((voltage - bottom) / (top - bottom)) * (plot.maxY - plot.minY)
  )
}
