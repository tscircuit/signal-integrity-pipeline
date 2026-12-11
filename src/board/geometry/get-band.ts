/** The band holding a y coordinate, clamped to the ring's extent. */
export function getBand({
  y,
  minY,
  bandHeight,
  bandCount,
}: {
  y: number
  minY: number
  bandHeight: number
  bandCount: number
}): number {
  return Math.min(
    bandCount - 1,
    Math.max(0, Math.floor((y - minY) / bandHeight)),
  )
}
