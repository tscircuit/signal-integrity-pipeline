import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import { findPinPart } from "./find-pin-part"
import { orderExtraTraces } from "./order-extra-traces"
import type { PlanTopology } from "./visual-topology"

/** Choose the final clause that explains how the diagram includes extra copper. */
export function describeExtraTraces({
  topology,
  db,
}: {
  topology: PlanTopology
  db: CircuitJsonUtilObjects
}): string {
  const extras = orderExtraTraces(topology)
  if (!extras.length) return ""
  if (extras.length > 1) return `; ${extras.length} extra traces are included.`
  const part = findPinPart({ sourcePortId: extras[0].toSourcePortId, db })?.name
  if (part) return `; 1 extra trace to ${part} is included.`
  return "; 1 extra trace is included."
}
