import type { TraceWire } from "../copper-geometry-types"
import type { RouteNet, RouteView } from "../route-visual-view"
import { routePositionLookup } from "./route-position-lookup"
import type {
  RoutePositionLookup,
  UnrolledWireOffset,
} from "./route-unrolled-shared"

/** The length of each unrolled net and a lookup from a wire position to a net distance. */
type UnrolledRoutes = {
  lengths: Map<RouteNet, number>
  along: RoutePositionLookup
}

/** Selected section wires laid end to end per net, so a position on a wire becomes a distance along its net. */
export function routeUnrolled({
  view,
  wires,
}: {
  view: RouteView
  wires: readonly Pick<
    TraceWire,
    | "wireIndex"
    | "pcbTraceId"
    | "sourceTraceId"
    | "longitudinalMinMm"
    | "longitudinalMaxMm"
  >[]
}): UnrolledRoutes {
  const lengths = new Map<RouteNet, number>()
  const offsets = new Map<TraceWire["wireIndex"], UnrolledWireOffset>()
  for (const wire of wires) {
    if (!view.traces.has(wire.pcbTraceId)) continue
    const net = view.sources.get(wire.sourceTraceId)
    if (!net) continue
    offsets.set(wire.wireIndex, {
      net,
      offset: lengths.get(net) ?? 0,
      start: wire.longitudinalMinMm,
    })
    lengths.set(
      net,
      (lengths.get(net) ?? 0) + wire.longitudinalMaxMm - wire.longitudinalMinMm,
    )
  }
  return {
    lengths,
    along: routePositionLookup(offsets),
  }
}
