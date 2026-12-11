import type { CanonicalDifference } from "./schema-shared"

/** Compare values shared by the raw record and the schema output, ignoring omitted and stripped keys. */
export function canonicalDifference({
  raw,
  canonical,
  path,
}: {
  raw: unknown
  canonical: unknown
  path: string
}): CanonicalDifference | undefined {
  if (Object.is(raw, canonical)) return
  if (
    raw === null ||
    canonical === null ||
    typeof raw !== "object" ||
    typeof canonical !== "object" ||
    Array.isArray(raw) !== Array.isArray(canonical)
  )
    return { path, raw, canonical }
  if (
    Array.isArray(raw) &&
    Array.isArray(canonical) &&
    raw.length !== canonical.length
  )
    return { path, raw, canonical }
  for (const [key, canonicalField] of Object.entries(canonical)) {
    if (!Object.hasOwn(raw, key)) continue
    const rawField: unknown = Reflect.get(raw, key)
    if (rawField === undefined) continue
    let field = key
    if (path) field = `${path}.${key}`
    const difference = canonicalDifference({
      raw: rawField,
      canonical: canonicalField,
      path: field,
    })
    if (difference) return difference
  }
}
