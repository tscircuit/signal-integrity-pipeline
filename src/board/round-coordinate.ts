/** Decimal places that group wire ends at one point (in mm). */
const WIRE_END_PRECISION = 6

/** Round one coordinate; adding zero turns a negative zero into zero, so -1e-15 and 1e-15 agree. */
export function roundCoordinate(value: number): string {
  return (Number(value.toFixed(WIRE_END_PRECISION)) + 0).toFixed(
    WIRE_END_PRECISION,
  )
}
