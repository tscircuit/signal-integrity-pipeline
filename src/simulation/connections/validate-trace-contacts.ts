import type { Contact } from "../../model"
import { fail } from "../diagnostics"
import type { CircuitNodes } from "../types"
import { failShortedTrace } from "./fail-shorted-trace"

/** Reject grounded traces and traces with shorted contacts. */
export function validateTraceContacts({
  traceContacts,
  node,
  hasImplicitTraceContacts,
}: {
  traceContacts: readonly Contact[]
  node: CircuitNodes["node"]
  hasImplicitTraceContacts: boolean
}): void {
  for (const contacts of traceContacts) {
    const fromSpiceNode = node(contacts.fromSourcePortId)
    const toSpiceNode = node(contacts.toSourcePortId)
    if (
      fromSpiceNode === toSpiceNode ||
      fromSpiceNode === "0" ||
      toSpiceNode === "0"
    ) {
      if (hasImplicitTraceContacts)
        fail(
          "channel_short",
          "Extracted endpoints are shorted by another ideal source trace or reference",
        )
      failShortedTrace({
        contacts,
        reason: "share an ideal group or are bound to ground",
      })
    }
  }
}
