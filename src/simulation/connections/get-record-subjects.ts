import type { DiagnosticSubject } from "../../kernel"

/** Attach physical evidence without changing the diagnostic's error message. */
export function getRecordSubjects(
  recordIds: readonly string[],
): DiagnosticSubject[] {
  return [...new Set(recordIds)].map((id) => ({ kind: "record", id }))
}
