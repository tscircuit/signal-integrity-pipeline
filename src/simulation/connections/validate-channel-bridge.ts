import type { SourcePortId, SourceTraceId } from "../../board"
import { fail } from "../diagnostics"
import type { Connection } from "./connection"
import type { ConnectionGraph } from "./connection-graph"
import { describeSegmentPath } from "./describe-segment-path"
import { findConnectionPath } from "./find-connection-path"
import { getSegmentSubjects } from "./get-segment-subjects"

/** The physical contacts of an extracted trace or series passive. */
export interface ChannelSegment {
  fromSourcePortId: SourcePortId
  toSourcePortId: SourcePortId
  sourceTraceId?: SourceTraceId
}

/** Require a connection to be a bridge and report its concrete cycle otherwise. */
export function validateChannelBridge<VertexId>({
  graph,
  connection,
  physicalGraph,
}: {
  graph: ConnectionGraph<VertexId, ChannelSegment>
  physicalGraph: ConnectionGraph<SourcePortId, ChannelSegment>
  connection: Connection<VertexId, ChannelSegment>
}): void {
  const { fromVertexId, toVertexId, evidence } = connection
  const alternate = findConnectionPath({
    graph,
    fromVertexId,
    toVertexId,
    omitted: connection,
  })
  if (!alternate) return
  const { fromSourcePortId, toSourcePortId } = evidence
  const projectedPath = [...alternate.map((edge) => edge.evidence), evidence]
  if (evidence.sourceTraceId === undefined)
    fail(
      "channel_short",
      `Series passive contacts ${fromSourcePortId} and ${toSourcePortId} are bypassed`,
      { subjects: getSegmentSubjects(projectedPath) },
    )
  const physicalAlternate = findConnectionPath({
    graph: physicalGraph,
    fromVertexId: fromSourcePortId,
    toVertexId: toSourcePortId,
    omitted: physicalGraph
      .get(fromSourcePortId)
      ?.find((edge) => edge.evidence === evidence),
  })
  if (physicalAlternate) {
    const path = [...physicalAlternate.map((edge) => edge.evidence), evidence]
    fail(
      "channel_fanout",
      `Routed traces form a loop: ${describeSegmentPath(path)}`,
      { subjects: getSegmentSubjects(path) },
    )
  }
  fail(
    "channel_short",
    `Ideal connections close a path across routed traces: ${describeSegmentPath(projectedPath)}`,
    { subjects: getSegmentSubjects(projectedPath) },
  )
}
