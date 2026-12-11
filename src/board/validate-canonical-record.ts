import { canonicalDifference } from "./canonical-difference"
import { fail } from "./diagnostics"

/** Keep the parsed diagnostic and add the original value when a field was converted. */
export function validateCanonicalRecord({
  record,
  canonical,
  type,
  id,
}: {
  record: unknown
  canonical: unknown
  type: unknown
  id: unknown
}): void {
  const difference = canonicalDifference({ raw: record, canonical, path: "" })
  if (!difference) return
  const { path, raw, canonical: expected } = difference
  fail(
    "circuit_schema",
    `${type} ${id}: ${path}: expected ${typeof expected} ${JSON.stringify(expected)} (canonical Circuit JSON), got ${JSON.stringify(raw)}`,
  )
}
