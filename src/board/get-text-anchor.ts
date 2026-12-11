import type { Text } from "graphics-debug"
import { roundWireCoordinate } from "./copper/round-wire-coordinate"
import type { UnitDirection } from "./copper-geometry-types"

/** Place the text box on the outward side of its anchor for any normal. */
export function getTextAnchor([x, y]: UnitDirection): NonNullable<
  Text["anchorSide"]
> {
  let horizontal: "left" | "center" | "right" = "center"
  let vertical: "top" | "center" | "bottom" = "center"
  if (roundWireCoordinate(x) > 0) horizontal = "left"
  if (roundWireCoordinate(x) < 0) horizontal = "right"
  if (roundWireCoordinate(y) > 0) vertical = "bottom"
  if (roundWireCoordinate(y) < 0) vertical = "top"
  if (vertical !== "center") return `${vertical}_${horizontal}`
  if (horizontal === "center") return "center"
  return `center_${horizontal}`
}
