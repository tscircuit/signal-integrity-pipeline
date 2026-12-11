import { circlePolygon } from "@tscircuit/circuit-json-util"
import type { PcbTrace } from "circuit-json"
import { pointKey } from "./point-key"
import { routeWire } from "./route-wire"
import type {
  CopperGroup,
  CopperRegion,
  CopperWire,
  TraceCopper,
} from "./topology-copper-shared"

/** Build the wires and barrel connections encoded directly in each selected route. */
export function traceCopper(traces: readonly PcbTrace[]): TraceCopper {
  const wires: CopperWire[] = []
  const regions: CopperRegion[] = []
  const groups: CopperGroup[] = []
  for (const { route } of traces) {
    for (const [index, end] of route.entries()) {
      if (end.route_type === "via") {
        const layers = [end.from_layer, end.to_layer]
        const key = pointKey({ point: end, layer: end.from_layer })
        groups.push([key, pointKey({ point: end, layer: end.to_layer })])
        if (end.outer_diameter !== undefined) {
          const outline = circlePolygon(end, end.outer_diameter / 2)
          for (const layer of layers) regions.push({ layer, outline, key })
        }
      }
      if (index === 0) continue
      const start = route[index - 1]
      if (
        start.route_type === "through_pad" ||
        end.route_type === "through_pad"
      )
        continue
      const wire = routeWire({ start, end })
      if (wire) wires.push(wire)
    }
  }
  return { wires, regions, groups }
}
