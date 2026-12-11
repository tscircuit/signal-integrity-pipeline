import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import { type PlanHeaderRow, planColors, type SourceTraceId } from "../../board"
import { buildConnectionGraph, findConnectionPath } from "../../simulation"
import { buildPathRow } from "./build-path-row"
import { describeTrace } from "./describe-trace"
import type { PlanFault } from "./fault"
import type { TraceMeasure } from "./trace-measure"
import type { PlanPath } from "./visual"

/** Descriptive lines for declared legs whose topology could not be built. */
export function buildPartialRows({
  paths,
  fault,
  measures,
  db,
}: {
  paths: readonly PlanPath[]
  fault: PlanFault
  measures: ReadonlyMap<SourceTraceId, TraceMeasure>
  db: CircuitJsonUtilObjects
}): PlanHeaderRow[] {
  const graph = buildConnectionGraph(
    db.source_trace
      .list()
      .flatMap(({ source_trace_id, connected_source_port_ids }) => {
        const evidence = measures.get(source_trace_id)
        if (!evidence || connected_source_port_ids.length !== 2) return []
        const [fromVertexId, toVertexId] = connected_source_port_ids
        return [{ fromVertexId, toVertexId, evidence }]
      }),
  )
  return paths.flatMap((path) => {
    const { fromSourcePortId, toSourcePortId } = path
    if (
      fault.incompletePaths.some(
        (incomplete) =>
          incomplete.simulationPcbDriverReceiverChannelId ===
            path.simulationPcbDriverReceiverChannelId &&
          incomplete.fromSourcePortId === fromSourcePortId &&
          incomplete.toSourcePortId === toSourcePortId,
      )
    )
      return [
        buildPathRow({
          ...path,
          detail: "incomplete route",
          color: planColors.failure,
          db,
        }),
      ]
    const route = findConnectionPath({
      graph,
      fromVertexId: fromSourcePortId,
      toVertexId: toSourcePortId,
    })
    if (!route?.length) return []
    const measure = {
      lengthMm: route.reduce(
        (total, { evidence }) => total + evidence.lengthMm,
        0,
      ),
      layers: new Set(route.flatMap(({ evidence }) => [...evidence.layers])),
    }
    return [
      buildPathRow({
        ...path,
        detail: describeTrace(measure),
        color: planColors.existing,
        db,
      }),
    ]
  })
}
