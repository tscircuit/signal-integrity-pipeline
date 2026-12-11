import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import {
  getTraceColor,
  type PlanHeaderRow,
  type PlanTrace,
  planColors,
  type SourceTraceId,
} from "../../board"
import { buildPathRow } from "./build-path-row"
import { describeSeriesPart } from "./describe-series-part"
import { describeTrace } from "./describe-trace"
import { getSegmentKey } from "./get-segment-key"
import type { TraceMeasure } from "./trace-measure"
import type { PlanTopology } from "./visual-topology"

/** Render path segments in signal order, sharing common segments across receivers. */
export function buildDetailedRows({
  topology,
  extras,
  measures,
  db,
}: {
  topology: PlanTopology
  extras: readonly PlanTrace[]
  measures: ReadonlyMap<SourceTraceId, TraceMeasure>
  db: CircuitJsonUtilObjects
}): PlanHeaderRow[] {
  const tracesBySourceTraceId = new Map(
    topology.traces.map((trace) => [trace.sourceTraceId, trace]),
  )
  const seen = new Set<string>()
  const rows: PlanHeaderRow[] = []
  for (const { legLabel, pathSegments } of topology.paths) {
    for (const segment of pathSegments) {
      const key = `${legLabel}: ${getSegmentKey(segment)} ${segment.fromSourcePortId}`
      if (seen.has(key)) continue
      seen.add(key)
      if (segment.kind === "trace") {
        const trace = tracesBySourceTraceId.get(segment.sourceTraceId)
        if (trace)
          rows.push(
            buildPathRow({
              ...segment,
              legLabel,
              detail: describeTrace(measures.get(segment.sourceTraceId)),
              color: getTraceColor(trace.index),
              db,
            }),
          )
      } else if (segment.kind === "series") {
        const detail = `series ${describeSeriesPart({ fromSourcePortId: segment.fromSourcePortId, db })}`
        rows.push(
          buildPathRow({
            ...segment,
            legLabel,
            detail,
            color: planColors.series,
            db,
          }),
        )
      } else {
        rows.push(
          buildPathRow({
            ...segment,
            legLabel,
            detail: "ideal connection",
            color: planColors.ideal,
            db,
          }),
        )
      }
    }
  }
  for (const trace of extras)
    rows.push(
      buildPathRow({
        ...trace,
        legLabel: "Extra trace",
        detail: describeTrace(measures.get(trace.sourceTraceId)),
        color: getTraceColor(trace.index),
        db,
      }),
    )
  return rows
}
