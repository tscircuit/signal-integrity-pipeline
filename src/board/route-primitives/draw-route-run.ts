import type { Line } from "graphics-debug"
import { routeCopperTones } from "./route-copper-tones"
import type {
  RouteCopperNet,
  RouteNetColor,
  RouteRun,
} from "./route-nets-shared"
import { routeStroke } from "./route-stroke"

/** Draw a contiguous run using its net, or neutral copper for an unassigned route. */
export function drawRouteRun<Net extends RouteCopperNet>({
  run,
  net,
  color,
}: {
  run: RouteRun
  net: Net | undefined
  color: RouteNetColor<Net> | undefined
}): Line[] {
  if (run.points.length <= 1) return []
  let strokeColor: string = routeCopperTones.copper
  if (net !== undefined) strokeColor = net.color
  if (color !== undefined) strokeColor = color(net)
  return routeStroke({ ...run, color: strokeColor, label: net?.label })
}
