import {
  endpointPorts,
  type SimulationPcbDriverReceiverChannel,
  type SourceNetId,
  type SourcePortId,
  sourceNetMembers,
} from "../board"
import { edgeDurationSeconds } from "../buffers"
import { safeId } from "../kernel"
import { checkDifferentialPairs } from "./check-differential-pairs"
import { fail } from "./diagnostics"
import type { SignalIndex } from "./signal-index"
import type { SignalIndexOptions } from "./signal-pins-shared"
import { validateReceivers } from "./validate-receivers"
import { validatedDriverPin } from "./validated-driver-pin"

/** Index checked driver pins and copper nets in declaration order. */
export function indexDriverReceiverChannels({
  driverReceiverChannels,
  pins,
  signalConnectivity,
}: SignalIndexOptions): SignalIndex {
  const driven = new Map<SourcePortId, SimulationPcbDriverReceiverChannel>()
  const topology = new Map<SourcePortId | SourceNetId, string>()
  const edgeTimesSeconds: number[] = []
  for (const signal of driverReceiverChannels) {
    safeId(signal.simulation_pcb_driver_receiver_channel_id)
    const driverPorts = endpointPorts(signal.driver)
    for (const port of driverPorts) {
      const pin = validatedDriverPin({ pins, port, signal })
      driven.set(port, signal)
      edgeTimesSeconds.push(edgeDurationSeconds(pin))
      for (const net of sourceNetMembers({
        connectivity: signalConnectivity,
        memberId: port,
      })) {
        const owner = topology.get(net)
        if (owner && owner !== signal.name) {
          fail(
            "channel_net",
            `Signals "${owner}" and "${signal.name}" are on the same net; one signal per net.`,
            {
              subjects: [
                { kind: "record", id: port },
                { kind: "record", id: net },
              ],
            },
          )
        }
        topology.set(net, signal.name)
      }
    }
    validateReceivers({ signal, pins, driverPorts, signalConnectivity })
    if ("p_source_port_id" in signal.driver)
      checkDifferentialPairs({ signal, pins })
  }
  return { driven, topology, edgeTimesSeconds }
}
