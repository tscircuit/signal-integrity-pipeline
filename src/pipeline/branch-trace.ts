import type { PcbTrace, SourceTrace } from "circuit-json"

/** A routed port-to-net trace waiting for the copper its net end lands on. */
export interface BranchTrace {
  sourceTrace: SourceTrace
  pcbTrace: PcbTrace
  name: string
}
