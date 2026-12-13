import type { SimulationVoltageSource } from "circuit-json"
import type { ConnectivityMap } from "circuit-json-to-connectivity-map"
import type { SourcePortId } from "../board"
import type { InspectedPin } from "../buffers"
import { voltageSourceTerminals } from "../simulation"
import { netKey } from "./net-key"

/** Voltage that each declared source sets on the IBIS reference ports of its net, above the channel reference. */
export function declaredDieRailVoltages({
  sources,
  pins,
  connectivity,
  reference,
}: {
  sources: ReadonlySet<SimulationVoltageSource>
  pins: Map<SourcePortId, InspectedPin>
  connectivity: ConnectivityMap
  reference: SourcePortId
}): Record<SourcePortId, number> {
  const ground = netKey({ connectivity, id: reference })
  const voltages: Record<SourcePortId, number> = {}
  for (const source of sources) {
    const [positive, negative] = voltageSourceTerminals(source)
    if (!positive || !negative || source.voltage === undefined) continue
    if (netKey({ connectivity, id: negative }) !== ground) continue
    const rail = netKey({ connectivity, id: positive })
    for (const pin of pins.values()) {
      for (const port of Object.values(pin.references)) {
        if (port === undefined) continue
        if (netKey({ connectivity, id: port }) === rail)
          voltages[port] = source.voltage
      }
    }
  }
  return voltages
}
