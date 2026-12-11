import {
  endpointPorts,
  type SimulationPcbDriverReceiverChannel,
} from "../board"
import { copperNets } from "./copper-nets"
import { fail } from "./diagnostics"
import { reachable } from "./reachable"
import type {
  CopperGraph,
  CopperPointKey,
  CopperTerminals,
} from "./topology-copper"
import {
  MAX_DRIVER_NEIGHBORS,
  MAX_PATH_NEIGHBORS,
  type PortNames,
} from "./validate-signal-graph-shared"

/** Check linearity for routed drivers and enforce receiver coverage under strict routing. */
export function checkSignalRoutes({
  driverReceiverChannels,
  graph,
  terminals,
  routed,
  names,
  allowUnroutedTraces,
}: {
  driverReceiverChannels: readonly SimulationPcbDriverReceiverChannel[]
  graph: CopperGraph
  terminals: CopperTerminals
  routed: ReadonlySet<CopperPointKey>
  names: PortNames
  allowUnroutedTraces: boolean
}): void {
  const nets = copperNets(graph)
  for (const { name, driver, receivers } of driverReceiverChannels) {
    const drivers = endpointPorts(driver)
    const targets = receivers.map(endpointPorts)
    for (const [leg, port] of drivers.entries()) {
      const driverName = names[port]
      const starts = terminals.get(port)
      if (!starts) {
        if (!allowUnroutedTraces)
          fail(
            "channel_driver_terminal_missing",
            `Signal "${name}" is not routed from ${driverName}: the driver has no PCB terminal.`,
            { subjects: [{ kind: "record", id: port }] },
          )
        continue
      }
      const connected = reachable({ starts, nets })
      if (
        starts.some((key) => routed.has(key)) &&
        (starts.some((key) => graph[key].size > MAX_DRIVER_NEIGHBORS) ||
          [...connected].some((key) => graph[key].size > MAX_PATH_NEIGHBORS))
      )
        fail(
          "channel_fanout",
          `Signal "${name}" from ${driverName}: branched routes are not supported yet.`,
          { subjects: [{ kind: "record", id: port }] },
        )
      if (allowUnroutedTraces) continue
      for (const ports of targets) {
        const target = ports[leg]
        const targetName = names[target]
        const unrouted = `Signal "${name}" is not routed between ${driverName} and ${targetName}`
        const subjects = [port, target].map((id) => ({
          kind: "record" as const,
          id,
        }))
        const ends =
          terminals.get(target) ??
          fail(
            "channel_receiver_terminal_missing",
            `${unrouted}: the receiver has no PCB terminal on the signal net.`,
            { subjects },
          )
        if (!ends.some((key) => connected.has(key)))
          fail("channel_net", `${unrouted}.`, { subjects })
      }
    }
  }
}
