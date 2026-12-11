import type { PcbTrace } from "circuit-json"
import type { SourceNetId, SourcePortId } from "../board"

type LoadNodeIds = Set<SourcePortId | SourceNetId>

/** Source trace IDs for scoped signal routes with separate terminal nodes. */
type RoutedLoadTraceIds = Set<PcbTrace["source_trace_id"]>

export type { RoutedLoadTraceIds, LoadNodeIds }
