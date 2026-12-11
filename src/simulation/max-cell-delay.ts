import { type ArcCell, MM_PER_METRE } from "./route-ladder-steps-shared"

/** Longest propagation time across the current set of arc cells. */
export function maxCellDelay({
  cells,
  delaySecondsPerMetre,
}: {
  cells: ArcCell[]
  delaySecondsPerMetre: number
}): number {
  return Math.max(
    ...cells.map(
      (cell) => ((cell.end - cell.start) / MM_PER_METRE) * delaySecondsPerMetre,
    ),
  )
}
