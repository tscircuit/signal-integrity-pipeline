import { cju } from "@tscircuit/circuit-json-util"
import type { CircuitJson, SimulationPcbDriverReceiverChannel } from "../board"
import { checkSignalRoutes } from "./check-signal-routes"
import { copperNets } from "./copper-nets"
import { differentialLegs } from "./differential-legs"
import { portNames } from "./port-names"
import { selectCopper } from "./select-copper"
import type { SignalTopology } from "./signal-topology"
import { buildRoutedCopper } from "./topology-copper"
import { withPassiveBridges } from "./with-passive-bridges"

/** Verify that routed copper forms a linear path from each driver to its receivers. */
export function validateSignalGraph({
  circuit,
  topology,
  driverReceiverChannels,
  allowUnroutedTraces,
}: {
  circuit: CircuitJson
  topology: SignalTopology
  driverReceiverChannels: readonly SimulationPcbDriverReceiverChannel[]
  allowUnroutedTraces: boolean
}): void {
  const db = cju([...circuit])
  const selected = selectCopper({ db, topology, driverReceiverChannels })
  const { graph, terminals, routed } = buildRoutedCopper({
    circuit,
    rails: topology.rails,
    ...selected,
  })
  const differential = differentialLegs({
    driverReceiverChannels,
    terminals,
    nets: copperNets(graph),
  })
  const connected = withPassiveBridges({
    bridges: topology.bridges,
    differential,
    graph,
    terminals,
  })
  checkSignalRoutes({
    driverReceiverChannels,
    graph: connected,
    terminals,
    routed,
    names: portNames(db),
    allowUnroutedTraces,
  })
}
