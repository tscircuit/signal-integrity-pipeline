import type {
  CircuitJson,
  SimulationPcbDriverReceiverChannel,
  SimulationPcbTransientChannelSimulation,
} from "../board"
import { Diagnostic } from "../kernel"
import type { Contact, Scope } from "../model"
import { auditChannelTraces } from "./audit-channel-traces"
import { compareNames } from "./signal-names"
import type { SignalPins } from "./signal-pins"
import { validateRoutedDrivers } from "./validate-routed-drivers"

/** Validate scoped traces and order them by stable physical endpoint identity. */
export function prepareTraceContacts({
  circuit,
  copperScope,
  channelSimulation,
  driverReceiverChannels,
  signalPins,
}: {
  circuit: CircuitJson
  copperScope: Scope
  channelSimulation: SimulationPcbTransientChannelSimulation
  driverReceiverChannels: SimulationPcbDriverReceiverChannel[]
  signalPins: Pick<SignalPins, "topology" | "driven" | "rails">
}): Contact[] {
  const { topology, driven, rails } = signalPins
  const { traceContacts, rejections } = auditChannelTraces({
    circuit,
    channelPcbTraceIds: copperScope.channelPcbTraceIds,
    topology,
    driven: new Set(driven.keys()),
    rails,
  })
  const rejection = rejections[0]
  if (rejection) {
    const { source_trace_id, connected_source_port_ids } = rejection.sourceTrace
    throw Object.assign(
      new Diagnostic("pipeline", "channel_fanout", rejection.message, {
        subjects: [source_trace_id, ...connected_source_port_ids].map((id) => ({
          kind: "record",
          id,
        })),
      }),
      { rejections: rejections.map(({ message }) => message), copperScope },
    )
  }
  validateRoutedDrivers({
    channelSimulation,
    driverReceiverChannels,
    traceContacts,
  })
  return traceContacts.toSorted((a, b) =>
    compareNames({ a: a.fromSourcePortId, b: b.fromSourcePortId }),
  )
}
