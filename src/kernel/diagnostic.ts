import { z } from "zod"
import {
  type DiagnosticCode,
  type DomainName,
  diagnosticCodes,
  diagnosticDomains,
} from "../modules.generated"
import type { DiagnosticInit } from "./diagnostic-init"
import { type DiagnosticSubject, subjectKinds } from "./diagnostic-subject"

const record = z.object({
  name: z.literal("Diagnostic"),
  domain: z.enum(diagnosticDomains),
  code: z.enum(diagnosticCodes),
  text: z.string(),
  subjects: z.array(z.object({ kind: z.enum(subjectKinds), id: z.string() })),
  artifacts: z.array(z.string()),
  hint: z.string().optional(),
  upstream: z
    .object({
      source: z.enum(["ngspice", "ibis-to-spice", "http"]),
      code: z.union([z.string(), z.number().finite()]),
    })
    .optional(),
})

/** A pipeline failure with stable identifiers and separate human-readable text. */
export class Diagnostic extends Error {
  readonly subjects: readonly DiagnosticSubject[]
  readonly artifacts: readonly string[]
  readonly hint?: string
  readonly upstream?: DiagnosticInit["upstream"]
  constructor(
    readonly domain: DomainName,
    readonly code: DiagnosticCode,
    readonly text: string,
    init: DiagnosticInit = {},
  ) {
    super(`${code}: ${text}`, { cause: init.cause })
    this.name = "Diagnostic"
    this.subjects = init.subjects ?? []
    this.artifacts = init.artifacts ?? []
    this.hint = init.hint
    this.upstream = init.upstream
  }

  /** Read a caught error, another package copy's error, or a JSON record. */
  static from(value: unknown): Diagnostic | undefined {
    if (value instanceof Diagnostic) return value
    const parsed = record.safeParse(value)
    if (!parsed.success) return
    const { domain, code, text } = parsed.data
    return new Diagnostic(domain, code, text, parsed.data)
  }

  /** Only ship the public fields, excluding stack, cause and attached board data. */
  toJSON(): z.output<typeof record> {
    return record.parse(this)
  }
}
