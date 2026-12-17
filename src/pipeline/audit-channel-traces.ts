import { cju } from "@tscircuit/circuit-json-util"
import type { PcbTrace } from "circuit-json"
import type {
  CircuitJson,
  SourceNetId,
  SourcePortId,
  SourceTraceId,
} from "../board"
import type { Contact, Scope } from "../model"
import type { ChannelTraceAudit, TraceRejection } from "./channel-traces-shared"
import { orientTraceContacts } from "./orient-trace-contacts"
import { compareNames } from "./signal-names"

/** Build channel traces and report unsupported routed traces on the channel. */
export function auditChannelTraces({
  circuit,
  channelPcbTraceIds,
  topology,
  driven,
  rails,
}: {
  circuit: CircuitJson
  channelPcbTraceIds: Readonly<Scope["channelPcbTraceIds"]>
  topology: Map<SourcePortId | SourceNetId, string>
  driven: Set<SourcePortId>
  rails: Set<SourcePortId | SourceNetId>
}): ChannelTraceAudit {
  const traceContacts: Contact[] = []
  const rejections: TraceRejection[] = []
  const db = cju([...circuit])
  const selectedPcbTraceIds = new Set(channelPcbTraceIds)
  const pcbTracesBySourceTraceId = new Map<SourceTraceId, PcbTrace[]>()
  for (const pcbTrace of db.pcb_trace.list()) {
    const { source_trace_id: sourceTraceId } = pcbTrace
    if (sourceTraceId === undefined) continue
    const pcbTraces = pcbTracesBySourceTraceId.get(sourceTraceId)
    if (pcbTraces) pcbTraces.push(pcbTrace)
    else pcbTracesBySourceTraceId.set(sourceTraceId, [pcbTrace])
  }
  const sourceTraces = db.source_trace
    .list()
    .toSorted((a, b) =>
      compareNames({ a: a.source_trace_id, b: b.source_trace_id }),
    )
  for (const trace of sourceTraces) {
    const sourcePortIds = trace.connected_source_port_ids
    const pcbTraces = pcbTracesBySourceTraceId.get(trace.source_trace_id)
    if (
      !pcbTraces?.some(({ pcb_trace_id }) =>
        selectedPcbTraceIds.has(pcb_trace_id),
      )
    )
      continue
    const members = [
      ...sourcePortIds,
      ...(trace.connected_source_net_ids ?? []),
    ]
    if (members.some((port) => rails.has(port))) continue
    if (sourcePortIds.length !== 2 || pcbTraces.length !== 1) {
      const name =
        topology.get(sourcePortIds[0]) ??
        trace.name ??
        trace.display_name ??
        "unnamed"
      rejections.push({
        sourceTrace: trace,
        message: `Signal "${name}": a routed trace must join exactly two ports; route each branch as its own trace.`,
      })
      continue
    }
    traceContacts.push(orientTraceContacts({ trace, driven }))
  }
  return { traceContacts, rejections }
}
