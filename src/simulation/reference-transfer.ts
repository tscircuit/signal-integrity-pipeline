import type { PcbVia } from "circuit-json"
import { fail } from "./diagnostics"

/** Declared loop inductance for a via whose reference change has no solved return, in henries. */
export function referenceTransfer({
  viaId,
  declaredH,
  referenced,
  joined,
}: {
  viaId: PcbVia["pcb_via_id"]
  declaredH?: number
  /** Both sides of the via have reference copper. */
  referenced: boolean
  /** The references are the same copper or a solved loop joins them. */
  joined: boolean
}): number | undefined {
  const path = `referenceTransferInductanceH["${viaId}"]`
  const subjects = [
    { kind: "record", id: viaId },
    { kind: "option", id: "referenceTransferInductanceH" },
  ] as const
  if (declaredH === undefined) return undefined
  if (!referenced || joined)
    fail(
      "reference_transfer_unexpected",
      `Remove ${path}. A declared transfer applies only where both sides of the via have reference copper and no solved loop joins them.`,
      { subjects },
    )
  if (!Number.isFinite(declaredH) || declaredH <= 0)
    fail(
      "supply_reference",
      `${path} must be a finite positive loop inductance in henries.`,
      { subjects },
    )
  return declaredH
}
