import type { PcbVia } from "circuit-json"
import { fail } from "./diagnostics"

/** Declared loop inductance for a via whose reference change has no solved return, in henries. */
export function referenceTransfer({
  viaId,
  declaredH,
  required,
}: {
  viaId: PcbVia["pcb_via_id"]
  declaredH?: number
  required: boolean
}): number | undefined {
  const path = `referenceTransferInductanceH["${viaId}"]`
  const subjects = [
    { kind: "record", id: viaId },
    { kind: "option", id: "referenceTransferInductanceH" },
  ] as const
  if (declaredH === undefined) return undefined
  if (!required)
    fail(
      "reference_transfer_unexpected",
      `Remove ${path}. This via has reference copper on both sides and either keeps its reference or joins it with solved stitches.`,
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
