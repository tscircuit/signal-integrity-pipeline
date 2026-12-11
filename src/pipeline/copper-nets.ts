import { findConnectedNetworks } from "circuit-json-to-connectivity-map"
import type { CopperGraph } from "./topology-copper"
import type { CopperNets } from "./validate-signal-graph-shared"

/** Index physical nets, including junctions with no neighbors. */
export function copperNets(graph: CopperGraph): CopperNets {
  const networks = findConnectedNetworks(
    Object.entries(graph).map(([key, neighbors]) => [key, ...neighbors]),
  )
  return Object.fromEntries(
    Object.values(networks).flatMap((keys) => keys.map((key) => [key, keys])),
  )
}
