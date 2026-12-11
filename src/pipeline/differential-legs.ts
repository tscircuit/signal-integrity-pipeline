import type { SimulationPcbDriverReceiverChannel } from "../board"
import { reachable } from "./reachable"
import type { CopperPointKey, CopperTerminals } from "./topology-copper"
import type {
  CopperNets,
  DifferentialCopper,
} from "./validate-signal-graph-shared"

/** Find each differential leg before joining components across series passives. */
export function differentialLegs({
  driverReceiverChannels,
  terminals,
  nets,
}: {
  driverReceiverChannels: readonly SimulationPcbDriverReceiverChannel[]
  terminals: CopperTerminals
  nets: CopperNets
}): DifferentialCopper[] {
  return driverReceiverChannels.flatMap(({ driver, receivers }) => {
    if ("source_port_id" in driver) return []
    const ends = [
      driver,
      ...receivers.filter((receiver) => "p_source_port_id" in receiver),
    ]
    const positive: CopperPointKey[] = []
    const negative: CopperPointKey[] = []
    for (const end of ends) {
      const p = terminals.get(end.p_source_port_id)
      if (p) positive.push(...p)
      const n = terminals.get(end.n_source_port_id)
      if (n) negative.push(...n)
    }
    return [
      {
        positive: reachable({ starts: positive, nets }),
        negative: reachable({ starts: negative, nets }),
      },
    ]
  })
}
