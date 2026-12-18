import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { SourcePortId } from "../board"
import type { Contact } from "../model"
import type { BranchTrace } from "./branch-trace"
import type { ChannelTraceAudit } from "./channel-traces-shared"
import { landBranch } from "./land-branch"

/**
 * Land each port-to-net trace on the pad or routed trace its net end touches. A landing on a
 * trace joins the branch at that trace's far port: contracting the junction along that trace
 * keeps the graph's connectivity and loops, and SPICE nodes still come from copper positions.
 */
export function landBranchTraces({
  db,
  branches,
  contacts,
  driven,
}: {
  db: CircuitJsonUtilObjects
  branches: readonly BranchTrace[]
  contacts: readonly Contact[]
  driven: ReadonlySet<SourcePortId>
}): ChannelTraceAudit {
  const traceContacts = [...contacts]
  let pending = [...branches]
  let landed = true
  // Each pass lands at least one branch or stops, so a branch on a branch lands after it.
  while (landed && pending.length) {
    landed = false
    const waiting: BranchTrace[] = []
    for (const branch of pending) {
      const contact = landBranch({
        db,
        branch,
        contacts: traceContacts,
        driven,
      })
      if (contact) traceContacts.push(contact)
      else waiting.push(branch)
      if (contact) landed = true
    }
    pending = waiting
  }
  const rejections = pending.map(({ sourceTrace, name }) => ({
    sourceTrace,
    message: `Signal "${name}": a routed trace to the net must end on a pad or on a route point of the signal's other routed traces.`,
  }))
  return { traceContacts, rejections }
}
