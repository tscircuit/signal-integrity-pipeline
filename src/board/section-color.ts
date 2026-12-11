import { type RouteNet, routeHue, routeTones } from "./route-visual"

/** Alternate light and dark sections of the same net, keeping unassigned copper neutral. */
export function sectionColor({
  net,
  index,
}: {
  net: RouteNet | undefined
  index: number
}): string {
  if (!net) return routeTones.copper
  let shift = -6
  if (index % 2) shift = 16
  return routeHue({
    hue: net.hue,
    lightness: Math.min(86, net.lightness + shift),
  })
}
