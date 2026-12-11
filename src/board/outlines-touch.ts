import type { Polygon } from "@flatten-js/core"
import { copperPolygonsTouch } from "@tscircuit/circuit-json-util"
import { CONTACT_TOLERANCE_MM } from "./copper-geometry-pad-contact"

/** Test coplanar contact with the same occupied outlines used by topology. */
export function outlinesTouch({
  first,
  second,
}: {
  first: Polygon
  second: Polygon
}): boolean {
  return (
    first.box.extend(CONTACT_TOLERANCE_MM).intersect(second.box) &&
    copperPolygonsTouch(first, second, CONTACT_TOLERANCE_MM)
  )
}
