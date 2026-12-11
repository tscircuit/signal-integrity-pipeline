/** Convert position along a net to its x coordinate in the pane. */
export function routeStripX({
  position,
  scale,
}: {
  position: number
  scale: {
    left: number
    right: number
    longest: number
  }
}): number {
  const { left, right, longest } = scale
  return left + (position / longest) * (right - left)
}
