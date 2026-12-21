import type { Experiment } from "../model"
import type { RouteEndpoint } from "./channel-network-assembly"
import { type RouteContactKey, routeContactKey } from "./route-contact-key"

/** Rail wires are explicit ideal AC electrodes; all other route junctions share physical coordinates. */
export function createRouteEndpoint({
  scope,
  known,
  attachments,
}: {
  scope: Experiment["scope"]
  known: ReadonlyMap<RouteContactKey, string>
  attachments?: ReadonlyMap<RouteContactKey, string>
}): RouteEndpoint {
  const nodes = new Map(known)
  return ({ wire, point }) => {
    if (scope.nearbyRailPcbTraceIds.includes(wire.pcbTraceId)) return "0"
    const id = routeContactKey({ layer: wire.layer, point })
    const existing = nodes.get(id) ?? attachments?.get(id)
    if (existing) return existing
    const node = `route${nodes.size}`
    nodes.set(id, node)
    return node
  }
}
