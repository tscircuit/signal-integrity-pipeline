import type { z } from "zod"
import { fail } from "./diagnostics"
import { recordSchema } from "./record-schema"
import { validateCanonicalRecord } from "./validate-canonical-record"

export type {
  CircuitJson,
  LayerRef,
  Point,
  SimulationExperiment,
  SimulationIbisModel,
  SourceTrace,
} from "circuit-json"

/** Select the registered record schema directly, avoiding a union diagnostic
 * containing hundreds of unrelated alternatives. Validation never edits input. */
export function validateCircuitRecords(records: unknown): void {
  if (!Array.isArray(records))
    fail("circuit_schema", "Expected a Circuit JSON record array")
  for (const record of records as Array<
    Record<string, unknown> | null | undefined
  >) {
    const type = record?.type
    const id = record?.[`${type}_id`] ?? record?.name ?? "(unnamed)"
    let schema: Partial<z.ZodTypeAny> | undefined
    if (typeof type === "string") {
      schema = recordSchema(
        record as {
          type: string
          ftype?: string
        },
      )
    }
    if (!schema?.safeParse)
      fail(
        "circuit_schema",
        `${type ?? "(missing type)"} ${id}: no registered record schema`,
      )
    const parsed = schema.safeParse(record)
    if (parsed.success) {
      const recordIdKey = `${type}_id`
      if (
        typeof parsed.data[recordIdKey] === "string" &&
        typeof record?.[recordIdKey] !== "string"
      )
        fail(
          "circuit_schema",
          `${type} ${id}: ${recordIdKey}: expected a Circuit JSON record ID`,
        )
      const name = record?.name
      validateCanonicalRecord({
        record,
        canonical: parsed.data,
        type,
        id: name ?? id,
      })
      continue
    }
    const issue = parsed.error.issues[0]
    let path = issue.path?.join(".") ?? ""
    if (path) path += ": "
    fail("circuit_schema", `${type} ${id}: ${path}${issue.message}`)
  }
}
