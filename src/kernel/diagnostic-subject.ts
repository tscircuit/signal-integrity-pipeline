export const subjectKinds = [
  "record",
  "lane",
  "cell",
  "experiment",
  "probe",
  "model",
  "artifact",
  "option",
  "solver",
] as const

/** A record or input identified independently of display text. */
export interface DiagnosticSubject {
  kind: (typeof subjectKinds)[number]
  id: string
}
