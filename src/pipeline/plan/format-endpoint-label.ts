import type { SourcePortId } from "../../board"
import type { CircuitNodes } from "../../simulation"

/** Keep the binding node in geometry hover labels. */
export function formatEndpointLabel({
  sourcePortId,
  labels,
  spiceNodeNamesBySourceContactId,
}: {
  sourcePortId: SourcePortId
  labels: ReadonlyMap<SourcePortId, string>
  spiceNodeNamesBySourceContactId?: CircuitNodes["mapping"]
}): string {
  const label = labels.get(sourcePortId) || sourcePortId
  const spiceNodeName = spiceNodeNamesBySourceContactId?.[sourcePortId]
  if (spiceNodeName !== undefined) return `${label} (${spiceNodeName})`
  return label
}
