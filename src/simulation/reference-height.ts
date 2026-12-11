import type { ReferenceSurface } from "../board"

/** Average the adjacent references, falling back to the via's copper end. */
export function referenceHeight({
  references,
  fallback,
}: {
  references: readonly ReferenceSurface[]
  fallback: number
}): number {
  if (!references.length) return fallback
  return (
    references.reduce((sum, reference) => sum + reference.surfaceZMm, 0) /
    references.length
  )
}
