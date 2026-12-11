import { findConnectedNetworks } from "circuit-json-to-connectivity-map"
import type { SourcePortId } from "../board"
import { copperRegions } from "./copper-regions"
import { outlineContacts } from "./outline-contacts"
import { pointKey } from "./point-key"
import type { CopperPointKey, CopperSelection } from "./topology-copper-shared"
import { traceCopper } from "./trace-copper"
import { wireJunctions } from "./wire-junctions"

/** Distinct physical neighbors at each junction. */
export type CopperGraph = Record<CopperPointKey, Set<CopperPointKey>>

/** Selected PCB terminal junctions by their source port. */
export type CopperTerminals = ReadonlyMap<SourcePortId, CopperPointKey[]>

/** Copper adjacency and the terminals it connects to. */
interface RoutedCopper {
  graph: CopperGraph
  terminals: CopperTerminals
  routed: ReadonlySet<CopperPointKey>
}

/** Resolve the copper junctions and connect each pair of consecutive stops on a trace. */
export function buildRoutedCopper(selection: CopperSelection): RoutedCopper {
  const pads = copperRegions(selection)
  const { wires, regions, groups: barrels } = traceCopper(selection.traces)
  const { wireContacts, groups: contacts } = outlineContacts({
    wires,
    regions: [...pads.regions, ...regions],
  })
  const ordered = Array.from(wireContacts.values(), wireJunctions)
  const terminalPoints = selection.ports.flatMap((port) =>
    port.layers.map((layer) => ({
      port: port.source_port_id,
      key: pointKey({ point: port, layer }),
    })),
  )
  const groups = [
    ...pads.groups,
    ...barrels,
    ...contacts,
    ...ordered.flatMap(({ route, groups }) => [
      ...groups,
      ...route.map((key) => [key]),
    ]),
    ...terminalPoints.map(({ key }) => [key]),
  ]
  const networks = Object.entries(findConnectedNetworks(groups))
  const junctions = Object.fromEntries(
    networks.flatMap(([id, keys]) => keys.map((key) => [key, id])),
  )
  const graph: CopperGraph = Object.fromEntries(
    networks.map(([id]) => [id, new Set<CopperPointKey>()]),
  )
  const routed = new Set<CopperPointKey>()
  for (const { route: keys } of ordered) {
    for (const [index, key] of keys.entries()) {
      const a = junctions[key]
      routed.add(a)
      if (index === 0) continue
      const b = junctions[keys[index - 1]]
      if (a === b) continue
      graph[a].add(b)
      graph[b].add(a)
    }
  }
  const terminals = new Map<SourcePortId, CopperPointKey[]>()
  for (const { port, key } of terminalPoints) {
    const terminal = terminals.get(port)
    if (terminal) terminal.push(junctions[key])
    else terminals.set(port, [junctions[key]])
  }
  return { graph, terminals, routed }
}

export type { CopperPointKey } from "./topology-copper-shared"
