import { type IbisBuffer, IbisError } from "@tscircuit/ibis-to-spice"
import { fail } from "./diagnostics"

/** Translate a missing typical voltage into the pipeline diagnostic. */
export function failReferenceVoltage({
  buffer,
  error,
}: {
  buffer: IbisBuffer
  error: unknown
}): never {
  if (!(error instanceof IbisError) || error.code !== "missing_corner")
    throw error
  fail("ibis_reference_voltage_missing", `${buffer.name}: ${error.message}`, {
    cause: error,
    upstream: { source: "ibis-to-spice", code: error.code },
    subjects: [{ kind: "model", id: buffer.name }],
  })
}
