import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import {
  getPinName,
  getTraceColor,
  type PlanHeaderRow,
  planColors,
  type SourceTraceId,
} from "../../board"
import { formatCount } from "./format-count"
import { formatTotalLengthMm } from "./format-total-length-mm"
import type { TraceMeasure } from "./trace-measure"
import type { PlanTopology, ResolvedPlanPath } from "./visual-topology"

/** Collapse a long route to one row per leg or one line for the whole board. */
export function buildCompactRows({
  topology,
  extraTraceCount,
  limit,
  measures,
  db,
}: {
  topology: PlanTopology
  extraTraceCount: number
  limit: number
  measures: ReadonlyMap<SourceTraceId, TraceMeasure>
  db: CircuitJsonUtilObjects
}): PlanHeaderRow[] {
  const groups = new Map<string, ResolvedPlanPath[]>()
  for (const path of topology.paths) {
    const key = JSON.stringify([
      path.simulationPcbDriverReceiverChannelId,
      path.fromSourcePortId,
    ])
    const group = groups.get(key)
    if (group) group.push(path)
    else groups.set(key, [path])
  }
  if (groups.size > limit || !groups.size) {
    const signals = new Set(
      topology.paths.map(({ channelName }) => channelName),
    )
    const sourceTraceIds = new Set(
      topology.traces.map(({ sourceTraceId }) => sourceTraceId),
    )
    return [
      {
        text: `${formatCount({ count: signals.size, noun: "signal" })} across ${formatCount({ count: sourceTraceIds.size, noun: "trace" })} (${formatTotalLengthMm({ sourceTraceIds, measures })} total).`,
      },
    ]
  }
  let suffix = ""
  if (extraTraceCount) suffix = `, +${extraTraceCount} extra`
  const indices = new Map(
    topology.traces.map(({ sourceTraceId, index }) => [sourceTraceId, index]),
  )
  return [...groups.values()].map((paths, index) => {
    const [firstPath] = paths
    const sourceTraceIds = new Set(
      paths.flatMap(({ pathSegments }) =>
        pathSegments.flatMap((segment) => {
          if (segment.kind === "trace") return [segment.sourceTraceId]
          return []
        }),
      ),
    )
    const first = indices.get([...sourceTraceIds][0])
    let color: string = planColors.ideal
    if (first !== undefined) color = getTraceColor(first)
    const driver = getPinName({ sourcePortId: firstPath.fromSourcePortId, db })
    const receivers = paths
      .map(({ toSourcePortId }) =>
        getPinName({ sourcePortId: toSourcePortId, db }),
      )
      .join(", ")
    const detail = `${formatCount({ count: sourceTraceIds.size, noun: "trace" })}, ${formatTotalLengthMm({ sourceTraceIds, measures })}`
    let text = `${firstPath.legLabel}: ${driver} → ${receivers} (${detail})`
    if (index === groups.size - 1) text += suffix
    return {
      text,
      color,
    }
  })
}
