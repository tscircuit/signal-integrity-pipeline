import {
  crossesDifferentialLegs,
  type PassiveBridge,
  type SimulationPcbDriverReceiverChannel,
} from "../board"
import { buildConnectionGraph } from "./connections/build-connection-graph"
import { getIdealGroupId } from "./connections/get-ideal-group-id"
import { groupConnectedVertices } from "./connections/group-connected-vertices"
import { resolveDifferentialGroups } from "./connections/resolve-differential-groups"
import type { SourceContactId } from "./connections/source-contact-id"
import { listDifferentialContacts } from "./differential-contacts"
import { findLegSeriesBridges } from "./find-leg-series-bridges"
import type { WireOrPassive } from "./receiver-paths-shared"

/** Exclude terminations across combined wire groups and retain genuine shorted series paths. */
export function filterReceiverSeriesBridges({
  bridges,
  channels,
  wires,
}: {
  bridges: readonly PassiveBridge[]
  channels: readonly SimulationPcbDriverReceiverChannel[]
  wires: SourceContactId[][]
}): PassiveBridge[] {
  const contacts = listDifferentialContacts(channels)
  if (!contacts.length) return [...bridges]
  const groups = groupConnectedVertices(wires)
  const differential = resolveDifferentialGroups({ contacts, groups })
  const wireConnections = wires.flatMap(([fromVertexId, ...toVertexIds]) =>
    toVertexIds.map(
      (toVertexId): WireOrPassive => ({
        fromVertexId,
        toVertexId,
        evidence: null,
      }),
    ),
  )
  const wireGraph = buildConnectionGraph(wireConnections)
  const connections = [
    ...wireConnections,
    ...bridges.map(
      (bridge): WireOrPassive => ({
        fromVertexId: bridge[0],
        toVertexId: bridge[1],
        evidence: bridge,
      }),
    ),
  ]
  const terminations = new Set<PassiveBridge>()
  for (const [
    index,
    { positiveSourcePortIds, negativeSourcePortIds },
  ] of contacts.entries()) {
    const crossing = bridges.filter(([fromSourcePortId, toSourcePortId]) => {
      const from = getIdealGroupId({ groups, sourcePortId: fromSourcePortId })
      const to = getIdealGroupId({ groups, sourcePortId: toSourcePortId })
      return (
        from !== to &&
        crossesDifferentialLegs({
          from,
          to,
          differential: [differential[index]],
        })
      )
    })
    if (!crossing.length) continue
    const positiveSeries = findLegSeriesBridges({
      sourcePortIds: positiveSourcePortIds,
      oppositeSourcePortIds: negativeSourcePortIds,
      wireGraph,
      connections,
    })
    const negativeSeries = findLegSeriesBridges({
      sourcePortIds: negativeSourcePortIds,
      oppositeSourcePortIds: positiveSourcePortIds,
      wireGraph,
      connections,
    })
    for (const bridge of crossing)
      if (!positiveSeries.has(bridge) && !negativeSeries.has(bridge))
        terminations.add(bridge)
  }
  return bridges.filter((bridge) => !terminations.has(bridge))
}
