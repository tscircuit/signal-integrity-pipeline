import { type CircuitJsonUtilObjects, cju } from "@tscircuit/circuit-json-util"
import type { PcbTrace, SourceComponentBase, SourceTrace } from "circuit-json"
import {
  ConnectivityMap,
  findConnectedNetworks,
} from "circuit-json-to-connectivity-map"
import {
  type CircuitJson,
  type CopperScope,
  hasBuiltInPassiveModel,
  type SourceNetId,
  type SourcePortId,
  sourcePinTies,
} from "../board"
import type { InspectedPin } from "../buffers"
import { voltageSourceTerminals } from "../simulation"
import type { NumericalSettings } from "./modeling"

/** Canonical identifier for one ideal electrical net in load resolution. */
type LoadNetId = string

/** Ideal electrical nets that exist independently of the passive loads. */
type LoadNetIds = Set<LoadNetId>

/** Source component identifier in Circuit JSON. */
type SourceComponentId = SourceComponentBase["source_component_id"]

/** Source component identifiers whose passive models remain connected. */
type SelectedPassiveComponentIds = Set<SourceComponentId>

/** Source trace IDs for scoped signal routes with separate terminal nodes. */
type RoutedLoadTraceIds = Set<PcbTrace["source_trace_id"]>

/** Source port and net identifiers connected by one source trace. */
type TraceMemberIds = Array<SourcePortId | SourceNetId>

/** A modeled passive component with its terminals and ideal net memberships. */
interface PassiveCandidate {
  sourceComponentId: SourceComponentId
  terminals: SourcePortId[]
  terminalNets: LoadNetId[]
}

/** Read the ports and optional named nets declared on one source trace. */
function traceMemberIds(trace: SourceTrace): TraceMemberIds {
  const members: TraceMemberIds = [...trace.connected_source_port_ids]
  if (trace.connected_source_net_ids)
    members.push(...trace.connected_source_net_ids)
  return members
}

/** Identify scoped nonrail routes whose copper creates separate terminals. */
function routedLoadTraceIds({
  pcbTraces,
  copperScope,
}: {
  pcbTraces: readonly PcbTrace[]
  copperScope: CopperScope
}): RoutedLoadTraceIds {
  const scoped = new Set(copperScope.extractedPcbTraceIds)
  const railTraces = new Set(copperScope.nearbyRailPcbTraceIds)
  return new Set(
    pcbTraces
      .filter(
        (trace) =>
          scoped.has(trace.pcb_trace_id) && !railTraces.has(trace.pcb_trace_id),
      )
      .map((trace) => trace.source_trace_id),
  )
}

/** Resolve an ideal electrical net key, keeping isolated contacts distinct. */
function idealNetId({
  connectivity,
  memberId,
}: {
  connectivity: ConnectivityMap
  memberId: SourcePortId | SourceNetId
}): LoadNetId {
  return connectivity.getNetConnectedToId(memberId) ?? memberId
}

/** Build unrouted source connectivity while preserving internal component pin ties. */
function idealLoadConnectivity({
  db,
  routed,
}: {
  db: CircuitJsonUtilObjects
  routed: RoutedLoadTraceIds
}): ConnectivityMap {
  const idealTraces = db.source_trace
    .list()
    .filter((trace) => !routed.has(trace.source_trace_id))
    .map(traceMemberIds)
  return new ConnectivityMap(
    findConnectedNetworks([...idealTraces, ...sourcePinTies(db)]),
  )
}

/** Find ideal electrical nets anchored by routed copper, buffers or supplies. */
function externalLoadNets({
  db,
  routed,
  ideal,
  pins,
}: {
  db: CircuitJsonUtilObjects
  routed: RoutedLoadTraceIds
  ideal: ConnectivityMap
  pins: Map<SourcePortId, InspectedPin>
}): LoadNetIds {
  const routeTerminals = db.source_trace.list().flatMap((trace) => {
    if (!routed.has(trace.source_trace_id)) return []
    return traceMemberIds(trace)
  })
  const bufferTerminals = [...pins.values()].flatMap((pin) =>
    [pin.port].concat(Object.values(pin.references)),
  )
  const sourceTerminals = db.simulation_voltage_source
    .list()
    .flatMap(voltageSourceTerminals)
  const nets: LoadNetIds = new Set()
  for (const terminal of [
    ...routeTerminals,
    ...bufferTerminals,
    ...sourceTerminals,
  ]) {
    if (terminal === undefined) continue
    nets.add(idealNetId({ connectivity: ideal, memberId: terminal }))
  }
  return nets
}

/** Collect components with a placed SPICE subcircuit or built-in passive model. */
function passiveCandidates({
  db,
  ideal,
}: {
  db: CircuitJsonUtilObjects
  ideal: ConnectivityMap
}): PassiveCandidate[] {
  return db.source_component.list().flatMap((component) => {
    const sourceComponentId = component.source_component_id
    const model = db.simulation_spice_subcircuit.getWhere({
      source_component_id: sourceComponentId,
    })
    if (!model && !hasBuiltInPassiveModel(component)) return []
    let terminals = db.source_port
      .list({ source_component_id: sourceComponentId })
      .map((port) => port.source_port_id)
    if (model) terminals = Object.values(model.spice_pin_to_source_port_map)
    if (!terminals.length) return []
    const terminalNets = terminals.map((memberId) =>
      idealNetId({ connectivity: ideal, memberId }),
    )
    return [{ sourceComponentId, terminals, terminalNets }]
  })
}

/** Count distinct candidate passives attached to each ideal net. */
function countCandidateNets(
  candidates: readonly PassiveCandidate[],
): Map<LoadNetId, number> {
  const counts = new Map<LoadNetId, number>()
  for (const candidate of candidates) {
    for (const net of new Set(candidate.terminalNets))
      counts.set(net, (counts.get(net) ?? 0) + 1)
  }
  return counts
}

/** Repeatedly drop passive candidates that still have an open terminal. */
function removeOpenCandidates({
  candidates,
  externalNets,
}: {
  candidates: readonly PassiveCandidate[]
  externalNets: ReadonlySet<LoadNetId>
}): PassiveCandidate[] {
  let current = [...candidates]
  while (current.length) {
    const counts = countCandidateNets(current)
    const next = current.filter((candidate) =>
      candidate.terminalNets.every(
        (net) => externalNets.has(net) || (counts.get(net) ?? 0) >= 2,
      ),
    )
    if (next.length === current.length) return current
    current = next
  }
  return current
}

/** Keep passive groups anchored to external nets and touching a retained signal port. */
function connectedComponentIds({
  candidates,
  externalNets,
  retained,
  rails,
}: {
  candidates: readonly PassiveCandidate[]
  externalNets: ReadonlySet<LoadNetId>
  retained: ReadonlySet<SourcePortId | SourceNetId>
  rails: ReadonlySet<SourcePortId | SourceNetId>
}): SelectedPassiveComponentIds {
  const byKey = new Map(
    candidates.map((candidate) => [
      `component:${candidate.sourceComponentId}`,
      candidate,
    ]),
  )
  const groups = candidates.map((candidate) => {
    const junctionNets = candidate.terminalNets
      .filter((net) => !externalNets.has(net))
      .map((net) => `net:${net}`)
    return [`component:${candidate.sourceComponentId}`].concat(junctionNets)
  })
  const selected: SelectedPassiveComponentIds = new Set()
  for (const members of Object.values(findConnectedNetworks(groups))) {
    const groupCandidates = members.flatMap((key) => {
      const candidate = byKey.get(key)
      if (!candidate) return []
      return [candidate]
    })
    const hasExternalNet = groupCandidates.some((candidate) =>
      candidate.terminalNets.some((net) => externalNets.has(net)),
    )
    const hasScopedSignalPort = groupCandidates.some((candidate) =>
      candidate.terminals.some(
        (port) => retained.has(port) && !rails.has(port),
      ),
    )
    if (!hasExternalNet || !hasScopedSignalPort) continue
    for (const { sourceComponentId } of groupCandidates)
      selected.add(sourceComponentId)
  }
  return selected
}

/** Keep a retained load only when every modeled terminal belongs to a connected network. */
export function retainedPassiveComponents({
  circuit,
  copperScope,
  pins,
  retained,
  rails,
}: {
  circuit: CircuitJson
  copperScope: CopperScope
  pins: Map<SourcePortId, InspectedPin>
  retained: ReadonlySet<SourcePortId | SourceNetId>
  rails: ReadonlySet<SourcePortId | SourceNetId>
}): NonNullable<NumericalSettings["passiveComponents"]> {
  const db = cju([...circuit])
  const routed = routedLoadTraceIds({
    pcbTraces: db.pcb_trace.list(),
    copperScope,
  })
  const ideal = idealLoadConnectivity({ db, routed })
  const externalNets = externalLoadNets({ db, routed, ideal, pins })
  const candidates = passiveCandidates({ db, ideal })
  const kept = removeOpenCandidates({ candidates, externalNets })
  const selected = connectedComponentIds({
    candidates: kept,
    externalNets,
    retained,
    rails,
  })
  return candidates
    .filter(({ sourceComponentId }) => selected.has(sourceComponentId))
    .map(({ sourceComponentId }) => ({ sourceComponentId }))
}
