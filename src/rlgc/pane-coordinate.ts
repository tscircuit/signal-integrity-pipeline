/** One stack axis in pane coordinates, using the common millimetre scale. */
export function paneCoordinate({
  mm,
  axis,
}: {
  mm: number
  axis: {
    center: number
    origin: number
    scale: number
  }
}): number {
  const { center, origin, scale } = axis
  return center + (mm - origin) * scale
}
