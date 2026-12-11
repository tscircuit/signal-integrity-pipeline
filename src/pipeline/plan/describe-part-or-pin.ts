import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import { getPinName, type SourcePortId } from "../../board"
import { findPinPart } from "./find-pin-part"

/** Use a reference designator for the summary, with the pin as its fallback. */
export function describePartOrPin({
  sourcePortId,
  db,
}: {
  sourcePortId: SourcePortId
  db: CircuitJsonUtilObjects
}): string {
  return (
    findPinPart({ sourcePortId, db })?.name || getPinName({ sourcePortId, db })
  )
}
