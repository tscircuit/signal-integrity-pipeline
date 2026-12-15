import { IbisError } from "@tscircuit/ibis-to-spice"
import type { DiagnosticSubject } from "../kernel"
import { fail } from "./diagnostics"

/** Preserve converter codes without guessing their meaning from vendor text. */
export function withIbisDiagnostic<T>({
  modelId,
  port,
  read,
}: {
  modelId: string
  port?: string
  read: () => T
}): T {
  try {
    return read()
  } catch (cause) {
    if (!(cause instanceof IbisError)) throw cause
    const subjects: DiagnosticSubject[] = [{ kind: "model", id: modelId }]
    if (port !== undefined) subjects.push({ kind: "record", id: port })
    fail("ibis_model", cause.message, {
      cause,
      upstream: { source: "ibis-to-spice", code: cause.code },
      subjects,
    })
  }
}
