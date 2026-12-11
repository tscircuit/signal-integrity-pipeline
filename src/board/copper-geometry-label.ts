import type { Text } from "graphics-debug"
import { getWirePoint } from "./copper/get-wire-point"
import type {
  ReferencePour,
  UnitDirection,
  WireSection,
} from "./copper-geometry-types"
import { getPourSide } from "./get-pour-side"
import { getTextAnchor } from "./get-text-anchor"

/** Estimate the average advance of a character in the section annotation. */
const SECTION_LABEL_ADVANCE_EM = 0.5

/** Anchor at the first wire and clear the group's copper on the selected side. */
export function drawSectionLabel({
  section,
  pours,
  label,
  color,
  unitMm,
}: {
  section: WireSection
  pours: readonly ReferencePour[]
  label: string
  color: string
  unitMm: number
}): Text | undefined {
  const { startMm, endMm, wires, references } = section
  const [firstWire] = wires
  if (!firstWire) return undefined
  const [directionX, directionY] = firstWire.direction
  const normal: UnitDirection = [-directionY, directionX]
  const center = getWirePoint({
    wire: firstWire,
    positionMm: (startMm + endMm) / 2,
  })
  const wireLayers = [...new Set(wires.map(({ layer }) => layer))].join(" / ")
  const text = `${wireLayers} · ${label}`
  const fontSize = unitMm * 1.65
  const marginMm = unitMm * 0.9
  const firstEdgeMm = firstWire.widthMm / 2
  let side = 1
  if (text.length * fontSize * SECTION_LABEL_ADVANCE_EM > endMm - startMm)
    side = -1
  const edgeReference = references.find(
    ({ lateralGapMm }) =>
      lateralGapMm !== undefined &&
      lateralGapMm < firstEdgeMm + marginMm + fontSize,
  )
  const edgePour = pours.find(
    ({ pcbCopperPourId }) => pcbCopperPourId === edgeReference?.pcbCopperPourId,
  )
  if (edgePour) {
    const pourSide = getPourSide({ center, normal, pour: edgePour })
    if (pourSide !== 0) side = -pourSide
  }
  let offsetMm = -(firstEdgeMm + marginMm)
  if (side > 0) {
    const lastEdgeMm = Math.max(
      ...wires.map(
        ({ lateralOffsetMm, widthMm }) => lateralOffsetMm + widthMm / 2,
      ),
    )
    offsetMm = lastEdgeMm - firstWire.lateralOffsetMm + marginMm
  }
  return {
    x: center[0] + normal[0] * offsetMm,
    y: center[1] + normal[1] * offsetMm,
    text,
    fontSize,
    anchorSide: getTextAnchor([normal[0] * side, normal[1] * side]),
    color,
  }
}
