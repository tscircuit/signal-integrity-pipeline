import type { SimulationVoltageSource } from "circuit-json"
import type { ConnectivityMap } from "circuit-json-to-connectivity-map"
import type { SourcePortId } from "../board"
import { voltageSourceTerminals } from "../simulation"
import { netKey } from "./net-key"

/**
 * Volts each retained source with a DC voltage sets on its positive net,
 * above the channel reference, keyed by net. These are the nets a
 * `<voltagesource>` sets, whose IBIS voltages are then ignored.
 */
export function declaredRailVoltages({
  sources,
  connectivity,
  reference,
}: {
  sources: ReadonlySet<SimulationVoltageSource>
  connectivity: ConnectivityMap
  reference: SourcePortId
}): Record<string, number> {
  const ground = netKey({ connectivity, id: reference })
  const voltages: Record<string, number> = Object.create(null)
  for (const source of sources) {
    const [positive, negative] = voltageSourceTerminals(source)
    if (!positive || !negative || source.voltage === undefined) continue
    if (netKey({ connectivity, id: negative }) !== ground) continue
    voltages[netKey({ connectivity, id: positive })] = source.voltage
  }
  return voltages
}
