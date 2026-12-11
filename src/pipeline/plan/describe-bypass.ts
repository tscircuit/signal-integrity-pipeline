import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { SourcePortId } from "../../board"
import { describePartOrPin } from "./describe-part-or-pin"
import { describeSeriesPart } from "./describe-series-part"
import type { PlanFault } from "./fault"
import { joinParts } from "./join-parts"
import type { PlanPath } from "./visual"
import type { PlanTopology } from "./visual-topology"

/** Describe the traces and series parts the bypass skips. */
export function describeBypass({
  fromSourcePortId,
  toSourcePortId,
  paths,
  topology,
  fault,
  db,
}: {
  fromSourcePortId: SourcePortId
  toSourcePortId: SourcePortId
  paths: readonly PlanPath[]
  topology?: PlanTopology
  fault: PlanFault
  db: CircuitJsonUtilObjects
}): string {
  const route = topology?.paths.find(({ pathSegments }) =>
    [fromSourcePortId, toSourcePortId].every((sourcePortId) =>
      pathSegments.some(
        (segment) =>
          segment.fromSourcePortId === sourcePortId ||
          segment.toSourcePortId === sourcePortId,
      ),
    ),
  )
  const path =
    paths.find(
      (path) =>
        path.fromSourcePortId === fromSourcePortId &&
        path.toSourcePortId === toSourcePortId,
    ) ||
    paths.find(
      (path) =>
        path.fromSourcePortId === toSourcePortId &&
        path.toSourcePortId === fromSourcePortId,
    ) ||
    route
  const contacts = new Set(
    topology?.traces
      .filter(({ sourceTraceId }) => fault.sourceTraceIds.has(sourceTraceId))
      .flatMap(({ fromSourcePortId, toSourcePortId }) => [
        fromSourcePortId,
        toSourcePortId,
      ]),
  )
  const series =
    topology?.overlays.filter(
      (overlay) =>
        overlay.kind === "series" &&
        [overlay.fromSourcePortId, overlay.toSourcePortId].every(
          (sourcePortId) =>
            contacts.has(sourcePortId) || fault.sourcePortIds.has(sourcePortId),
        ),
    ) || []
  const skipped = series.map(({ fromSourcePortId }) => {
    if (fault.sourceTraceIds.size)
      return describePartOrPin({ sourcePortId: fromSourcePortId, db })
    return describeSeriesPart({ fromSourcePortId, db })
  })
  if (fault.sourceTraceIds.size === 1) skipped.push("the trace")
  else if (fault.sourceTraceIds.size === 2) skipped.push("both traces")
  else if (fault.sourceTraceIds.size > 2)
    skipped.push(`${fault.sourceTraceIds.size} traces`)
  let start = fromSourcePortId
  let end = toSourcePortId
  if (path?.fromSourcePortId === toSourcePortId)
    [start, end] = [toSourcePortId, fromSourcePortId]
  const text = `${path?.legLabel || "The signal"} has a bypass from ${describePartOrPin({ sourcePortId: start, db })} to ${describePartOrPin({ sourcePortId: end, db })}`
  if (!skipped.length) return `${text}.`
  return `${text}, skipping ${joinParts(skipped)}.`
}
