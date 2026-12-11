import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import {
  type CircuitJson,
  getSourcePortConnectivityMapFromCircuitJson,
  passiveBridges,
  type SimulationPcbDriverReceiverChannel,
  type SourcePortId,
  selectPort,
} from "../board"
import type { Contact, Modeling } from "../model"
import { buildConnectionGraph } from "./connections/build-connection-graph"
import type { ReceiverConnection } from "./connections/receiver-connection"
import type { ReceiverGraphs } from "./connections/receiver-graphs"
import { filterReceiverSeriesBridges } from "./filter-receiver-series-bridges"
import { resolveIdealConnectivity } from "./ideal-connectivity"
import { selectedPassiveShorts } from "./netlist/selected-passive-shorts"
import { projectReceiverConnection } from "./project-receiver-connection"
import { selectChannelConnections } from "./select-channel-connections"
import { collectSignalRailIds } from "./signal-rails"
import { connectTraces } from "./trace-connections"

/** Resolve ideal groups and index the same series connections for channel planning and binding. */
export function buildReceiverGraphs({
  db,
  circuit,
  groundSourcePortId,
  modeling,
  traceContacts,
  channels,
}: {
  db: CircuitJsonUtilObjects
  circuit: CircuitJson
  groundSourcePortId: SourcePortId
  modeling: Modeling
  traceContacts: readonly Contact[]
  channels: readonly SimulationPcbDriverReceiverChannel[]
}): ReceiverGraphs {
  const passiveShorts = selectedPassiveShorts({ db, modeling })
  const idealConnectivity = resolveIdealConnectivity({
    db,
    traceContacts,
    passiveShorts,
  })
  const physicalTraceConnections = connectTraces({
    traceContacts,
    getVertexId: (sourcePortId) => sourcePortId,
  })
  const referenceSourcePortIds = (modeling.supplies ?? []).flatMap(
    ({ positive, negative }) =>
      [positive, negative].map(
        (selector) => selectPort({ circuit, selector }).source_port_id,
      ),
  )
  const rails = collectSignalRailIds({
    db,
    connectivity: getSourcePortConnectivityMapFromCircuitJson(circuit),
    referenceSourcePortIds: [groundSourcePortId, ...referenceSourcePortIds],
  })
  const seriesBridges = filterReceiverSeriesBridges({
    bridges: passiveBridges({ circuit, excluded: rails }),
    channels,
    wires: [
      ...idealConnectivity.wireConnections,
      ...physicalTraceConnections.map(({ fromVertexId, toVertexId }) => [
        fromVertexId,
        toVertexId,
      ]),
    ],
  })
  const physical: ReceiverConnection[] = [
    ...physicalTraceConnections,
    ...seriesBridges.map(([fromSourcePortId, toSourcePortId]) => ({
      fromVertexId: fromSourcePortId,
      toVertexId: toSourcePortId,
      evidence: { fromSourcePortId, toSourcePortId },
    })),
  ]
  // Keep the physical jumper in receiver paths, but omit its collapsed edge.
  const shortPorts = new Set(passiveShorts.flat())
  const idealConnections = physical
    .filter(
      ({ evidence }) =>
        evidence.sourceTraceId !== undefined ||
        !shortPorts.has(evidence.fromSourcePortId),
    )
    .map(({ evidence }) =>
      projectReceiverConnection({ evidence, groups: idealConnectivity.groups }),
    )
  return {
    ...idealConnectivity,
    physical: buildConnectionGraph(physical),
    ideal: buildConnectionGraph(idealConnections),
    channelConnections: selectChannelConnections({
      idealConnections,
      channels,
      groups: idealConnectivity.groups,
    }),
  }
}
