import { cju } from "@tscircuit/circuit-json-util"
import { selectPort } from "../../board"
import type { Contact } from "../../model"
import { buildReceiverGraphs } from "../receiver-paths"
import type { CircuitNodes } from "../types"
import type { CircuitNodesInput } from "./circuit-nodes-input"
import { extractTraceContacts } from "./extract-trace-contacts"
import { numberCircuitNodes } from "./number-circuit-nodes"
import { validateRoutedNodes } from "./validate-routed-nodes"

/** Trace contacts and SPICE nodes shared by validation. */
interface ResolvedRoutedNodes {
  nodes: CircuitNodes
  traceContacts: readonly Contact[]
}

/** Resolve trace contacts once for node numbering and terminal validation. */
export function resolveRoutedNodes({
  circuit,
  receiverPaths,
  traceContacts: explicitTraceContacts,
  modeling,
}: CircuitNodesInput): ResolvedRoutedNodes {
  const db = cju([...circuit])
  const traceContacts =
    explicitTraceContacts || extractTraceContacts({ db, receiverPaths })
  const channels = db.simulation_pcb_driver_receiver_channel.list()
  const groundSourcePortId = selectPort({
    circuit,
    selector: modeling.channelReference,
  }).source_port_id
  const graphs = buildReceiverGraphs({
    db,
    circuit,
    traceContacts,
    channels,
    groundSourcePortId,
    modeling,
  })
  const nodes = numberCircuitNodes({ db, graphs, groundSourcePortId })
  validateRoutedNodes({
    traceContacts,
    receiverPaths,
    graphs,
    channels,
    node: nodes.node,
    hasImplicitTraceContacts: explicitTraceContacts === undefined,
  })
  return { nodes, traceContacts }
}
