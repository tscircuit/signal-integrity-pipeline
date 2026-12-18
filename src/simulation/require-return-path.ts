import { fail } from "./diagnostics"
import type { RouteTransition } from "./route-transitions"

/** Reject incomplete return loops before a diagnostic extraction becomes a runnable deck. */
export function requireReturnPath(records: readonly RouteTransition[]): void {
  for (const record of records) {
    if (!record.unresolvedReturn) continue
    fail(
      "supply_reference",
      `${record.id}: unresolved reference transfer. Supply continuous reference copper and a spanning ground stitch for a ground-plane change. For a transfer the solver cannot join, such as power to ground through decoupling capacitors, declare referenceTransferInductanceH["${record.id}"] with the loop inductance of the barrel and its return transfer in henries.`,
      { subjects: [{ kind: "record", id: record.id }] },
    )
  }
}
