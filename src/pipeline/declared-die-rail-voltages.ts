import type { ConnectivityMap } from "circuit-json-to-connectivity-map"
import type { SourcePortId } from "../board"
import { netKey } from "./net-key"
import type { ChannelSimulationSupplyOptions } from "./supplies-shared"

/**
 * The voltage a declared source sets on each IBIS reference port of its net,
 * for that port's ideal die rail.
 */
export function declaredDieRailVoltages({
  railVoltages,
  pins,
  connectivity,
}: {
  railVoltages: Record<string, number>
  pins: ChannelSimulationSupplyOptions["pins"]
  connectivity: ConnectivityMap
}): Record<SourcePortId, number> {
  const voltages: Record<SourcePortId, number> = {}
  for (const pin of pins.values()) {
    for (const port of Object.values(pin.references)) {
      if (port === undefined) continue
      const volts = railVoltages[netKey({ connectivity, id: port })]
      if (volts !== undefined) voltages[port] = volts
    }
  }
  return voltages
}
