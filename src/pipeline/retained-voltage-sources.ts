import type { SimulationVoltageSource } from "circuit-json"
import { findConnectedNetworks } from "circuit-json-to-connectivity-map"
import type { SourceNetId, SourcePortId } from "../board"
import { voltageSourceTerminals } from "../simulation"
import { netKey } from "./net-key"
import type {
  ChannelSimulationSupplyOptions,
  RetainedSupplies,
} from "./supplies-shared"

/**
 * Include sources reachable from the retained nets, or from the far terminals of their passive
 * loads, without traversing the shared reference.
 */
export function retainedVoltageSources({
  voltageSources,
  connectivity,
  pins,
  retained,
  loadTerminals,
  reference,
}: Omit<ChannelSimulationSupplyOptions, "circuit" | "rails"> & {
  voltageSources: SimulationVoltageSource[]
  loadTerminals: readonly SourcePortId[]
}): RetainedSupplies {
  const candidates = voltageSources.map((source) => {
    const terminals = voltageSourceTerminals(source)
    const nets = terminals
      .filter((id) => id !== undefined)
      .map((id) => netKey({ connectivity, id }))
    return { source, nets }
  })
  const seeds = new Set(
    [...retained, ...loadTerminals].map((id) => netKey({ connectivity, id })),
  )
  for (const pin of pins.values()) {
    for (const port of Object.values(pin.references)) {
      if (port !== undefined) seeds.add(netKey({ connectivity, id: port }))
    }
  }
  const ground = netKey({ connectivity, id: reference })
  seeds.delete(ground)
  const connections = candidates.map(({ nets }) =>
    nets.filter((net) => net !== ground),
  )
  const groups = Object.values(findConnectedNetworks(connections))
  const reachable = new Set(
    groups.filter((nets) => nets.some((net) => seeds.has(net))).flat(),
  )
  const sources = new Set<SimulationVoltageSource>()
  const sourceNets = new Set<SourceNetId>()
  for (const candidate of candidates) {
    if (!candidate.nets.some((net) => reachable.has(net))) continue
    sources.add(candidate.source)
    for (const net of candidate.nets) sourceNets.add(net)
  }
  return { sources, sourceNets }
}
