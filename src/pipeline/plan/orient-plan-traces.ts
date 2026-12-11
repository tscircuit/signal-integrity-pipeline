import type { PlanTrace, SourcePortId, SourceTraceId } from "../../board"
import type { Contact } from "../../model"
import type { ResolvedPlanPath } from "./visual-topology"

/** Number traces in receiver path order, then show the remaining scoped copper. */
export function orientPlanTraces({
  paths,
  traceContacts,
}: {
  paths: readonly ResolvedPlanPath[]
  traceContacts: readonly Contact[]
}): PlanTrace[] {
  const oriented = new Map<SourceTraceId, SourcePortId>()
  for (const { pathSegments } of paths)
    for (const segment of pathSegments)
      if (segment.kind === "trace" && !oriented.has(segment.sourceTraceId))
        oriented.set(segment.sourceTraceId, segment.fromSourcePortId)
  const traceContactsBySourceTraceId = new Map(
    traceContacts.map((contacts) => [contacts.sourceTraceId, contacts]),
  )
  const orderedSourceTraceIds = new Set([
    ...oriented.keys(),
    ...traceContactsBySourceTraceId.keys(),
  ])
  return [...orderedSourceTraceIds].flatMap(
    (sourceTraceId, index): PlanTrace[] => {
      const contacts = traceContactsBySourceTraceId.get(sourceTraceId)
      if (!contacts) return []
      const pathFromSourcePortId = oriented.get(sourceTraceId)
      const isOnReceiverPath = pathFromSourcePortId !== undefined
      if (pathFromSourcePortId === contacts.toSourcePortId)
        return [
          {
            ...contacts,
            fromSourcePortId: contacts.toSourcePortId,
            toSourcePortId: contacts.fromSourcePortId,
            index,
            isOnReceiverPath,
          },
        ]
      return [{ ...contacts, index, isOnReceiverPath }]
    },
  )
}
