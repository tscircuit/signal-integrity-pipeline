import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { SourceTraceId } from "../../board"
import type { Channel, Contact } from "../../model"
import { fail } from "../diagnostics"

/** Extract physical contacts from the traces in receiver paths. */
export function extractTraceContacts({
  db,
  receiverPaths,
}: {
  db: CircuitJsonUtilObjects
  receiverPaths: readonly Channel[]
}): Contact[] {
  const contactsBySourceTraceId = new Map<SourceTraceId, Contact>()
  for (const { sourceTraceId, sourceTraceIds } of receiverPaths) {
    for (const pathSourceTraceId of sourceTraceIds ?? [sourceTraceId]) {
      if (contactsBySourceTraceId.has(pathSourceTraceId)) continue
      const ports =
        db.source_trace.get(pathSourceTraceId)?.connected_source_port_ids
      if (ports?.length !== 2)
        return fail(
          "channel_net",
          `${pathSourceTraceId}: expected two physical trace endpoints`,
        )
      const [fromSourcePortId, toSourcePortId] = ports
      contactsBySourceTraceId.set(pathSourceTraceId, {
        sourceTraceId: pathSourceTraceId,
        fromSourcePortId,
        toSourcePortId,
      })
    }
  }
  return [...contactsBySourceTraceId.values()]
}
