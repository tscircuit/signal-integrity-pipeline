import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import { getPinName } from "../../board"
import type { Diagnostic } from "../../kernel"
import { INVALID_NEARBY_GAP_MESSAGE } from "../validate-nearby-gap-mm"
import { describeBypass } from "./describe-bypass"
import { describePartOrPin } from "./describe-part-or-pin"
import type { PlanFault } from "./fault"
import { findPinPart } from "./find-pin-part"
import type { PlanPath } from "./visual"
import type { PlanTopology } from "./visual-topology"

/** State the problem supported by the diagnostic's board and path evidence. */
export function describePlanFailure({
  issue,
  error,
  paths,
  topology,
  fault,
  db,
}: {
  issue?: Diagnostic
  error: unknown
  paths: readonly PlanPath[]
  topology?: PlanTopology
  fault: PlanFault
  db: CircuitJsonUtilObjects
}): string {
  if (error instanceof Error && error.cause === "nearbyGapMm")
    return INVALID_NEARBY_GAP_MESSAGE
  const path = fault.incompletePaths[0]
  if (issue?.code === "circuit_schema" || issue?.code === "ibis_asset")
    return issue.message
  if (
    issue?.code === "simulation_timing" ||
    issue?.code === "ibis_asset_missing"
  )
    return issue.message.slice(issue.code.length + 2)
  if (path) {
    const { fromSourcePortId, toSourcePortId, legLabel } = path
    const fromPart = findPinPart({ sourcePortId: fromSourcePortId, db })?.name
    const toPart = findPinPart({ sourcePortId: toSourcePortId, db })?.name
    if (issue?.code === "channel_receiver_terminal_missing")
      return `${getPinName({ sourcePortId: toSourcePortId, db })} has no board pad to receive ${legLabel} from ${describePartOrPin({ sourcePortId: fromSourcePortId, db })}.`
    if (fromPart && toPart && fromPart !== toPart)
      return `${legLabel} has an incomplete route between ${fromPart} and ${toPart}.`
    return `${legLabel} has an incomplete route from ${getPinName({ sourcePortId: fromSourcePortId, db })} to ${getPinName({ sourcePortId: toSourcePortId, db })}.`
  }
  const pins = [...fault.sourcePortIds]
  const names = pins.map((sourcePortId) => getPinName({ sourcePortId, db }))
  if (issue?.code === "channel_driver_terminal_missing" && names.length) {
    const driver = paths.find(({ fromSourcePortId }) =>
      fault.sourcePortIds.has(fromSourcePortId),
    )
    return `${names[0]} has no board pad to drive ${driver?.legLabel || "the signal"}.`
  }
  if (issue?.code === "channel_fanout") {
    if ("rejections" in issue) return issue.message.slice(issue.code.length + 2)
    if (issue.hint) return issue.hint
  }
  if (issue?.code === "channel_fanout" && fault.sourceTraceIds.size) {
    const parts = new Set(
      pins.map((sourcePortId) => describePartOrPin({ sourcePortId, db })),
    )
    return `Traces through ${[...parts].join(", ")} form a loop.`
  }
  if (issue?.code === "channel_fanout" && names.length)
    return `Route from ${names[0]} branches; only a single path is supported.`
  if (issue?.code === "channel_short") {
    const grounded = pins.find(
      (sourcePortId) =>
        topology?.spiceNodeNamesBySourceContactId[sourcePortId] === "0",
    )
    if (grounded)
      return `${getPinName({ sourcePortId: grounded, db })} is shorted to ground.`
    const bypass = fault.overlays.find(({ kind }) => kind === "short")
    if (bypass) return describeBypass({ ...bypass, paths, topology, fault, db })
    if (names.length === 2)
      return `${names.join(" and ")} are shorted together.`
    if (names.length) return `Short found at ${names.join(", ")}.`
  }
  return "Simulation setup could not be planned; check the board and settings."
}
