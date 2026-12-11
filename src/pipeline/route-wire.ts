import { Point as PlanarPoint, Vector } from "@flatten-js/core"
import { getTraceSegmentPolygon } from "@tscircuit/circuit-json-util"
import { pointKey } from "./point-key"
import { routeLayer } from "./route-layer"
import type { CopperWire, WireEnd } from "./topology-copper-shared"

/** Build one wire, reading taper widths from the route point that supplies the wire. */
export function routeWire({
  start,
  end,
}: {
  start: WireEnd
  end: WireEnd
}): CopperWire | undefined {
  const layer = routeLayer({ point: start, side: "to_layer" })
  if (layer !== routeLayer({ point: end, side: "from_layer" })) return
  const first = pointKey({ point: start, layer })
  const last = pointKey({ point: end, layer })
  if (first === last) return
  let wire = start
  if (wire.route_type === "via") wire = end
  if (wire.route_type === "via") return
  const { start_width = wire.width, end_width = start_width } = wire
  const origin = new PlanarPoint(start.x, start.y)
  const vector = new Vector(origin, new PlanarPoint(end.x, end.y))
  const length = vector.length
  return {
    layer,
    outline: getTraceSegmentPolygon(start, end, start_width, end_width),
    origin,
    direction: vector.normalize(),
    length,
    contacts: [
      { key: first, start: 0, end: 0 },
      { key: last, start: length, end: length },
    ],
  }
}
