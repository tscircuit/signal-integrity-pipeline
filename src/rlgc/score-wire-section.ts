import type { PcbTrace, WireSection } from "../board"

/** Prioritize channel wires and use section length to break ties. */
export function scoreWireSection({
  wireSection,
  channelPcbTraceIds,
}: {
  wireSection: WireSection
  channelPcbTraceIds: ReadonlySet<PcbTrace["pcb_trace_id"]>
}): number {
  const channelWireCount = wireSection.wires.filter((wire) =>
    channelPcbTraceIds.has(wire.pcbTraceId),
  ).length
  return channelWireCount * 1e6 + wireSection.endMm - wireSection.startMm
}
