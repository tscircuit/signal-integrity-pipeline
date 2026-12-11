import { SCALE_LENGTHS_MM } from "./plan-header-shared"

/** Pick a standard length near one eighth of the drawn width. */
export function getScaleLengthMm(widthMm: number): number {
  const targetLengthMm = widthMm / 8
  return SCALE_LENGTHS_MM.reduce((best, length) => {
    if (
      Math.abs(Math.log(length / targetLengthMm)) <
      Math.abs(Math.log(best / targetLengthMm))
    )
      return length
    return best
  })
}
