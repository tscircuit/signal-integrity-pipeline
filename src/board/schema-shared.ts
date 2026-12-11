/** A present field that parsing would change. */
interface CanonicalDifference {
  path: string
  raw: unknown
  canonical: unknown
}

export type { CanonicalDifference }
