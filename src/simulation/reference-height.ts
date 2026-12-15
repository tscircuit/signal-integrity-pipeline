import type { ReferenceSurface } from "../board"

/** Average the adjacent references when available. */
export function referenceHeight({
  references,
}: {
  references: readonly ReferenceSurface[]
}): number | undefined {
  if (!references.length) return undefined
  return (
    references.reduce((sum, reference) => sum + reference.surfaceZMm, 0) /
    references.length
  )
}
