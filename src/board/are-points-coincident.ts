import { hypotenuse } from "../kernel"
import { CONTACT_TOLERANCE_MM } from "./contact-tolerance"
import type { CopperPoint } from "./geometry/types"

/** Compare physical endpoints on the copper geometry precision grid. */
export function arePointsCoincident({
  first,
  second,
}: {
  first: Readonly<CopperPoint>
  second: Readonly<CopperPoint>
}): boolean {
  return (
    hypotenuse(first[0] - second[0], first[1] - second[1]) <
    CONTACT_TOLERANCE_MM
  )
}
