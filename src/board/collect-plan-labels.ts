import { Point as BoardPoint, type Box } from "@flatten-js/core"
import { buildPinColors } from "./build-pin-colors"
import { getLabelBox } from "./get-label-box"
import type { SourcePortId } from "./ids"
import { getPinName } from "./plan/get-pin-name"
import { getPlanPolygonOutline } from "./plan/get-plan-polygon-outline"
import type { PlanPort } from "./plan/index-plan-ports"
import type { BoardMark, PlanLabel } from "./plan-labels-shared"
import {
  type PlanPolygon,
  type PlanVisualScene,
  planColors,
  planPourFills,
} from "./plan-visual-types"

/** Gather candidate labels in pin, part, then pour order. */
export function collectPlanLabels({
  scene,
  ports,
  radiusMm,
  window,
  marks,
  bodies,
  polygons,
}: {
  scene: PlanVisualScene
  ports: ReadonlyMap<SourcePortId, PlanPort>
  radiusMm: number
  window: Box
  marks: readonly BoardMark[]
  bodies: readonly Box[]
  polygons: readonly PlanPolygon[]
}): PlanLabel[] {
  const pins = [...buildPinColors(scene)].flatMap(
    ([sourcePortId, color]): PlanLabel[] => {
      const port = ports.get(sourcePortId)
      if (
        port === undefined ||
        !window.contains(new BoardPoint(port.x, port.y))
      )
        return []
      let markerSizeMm = radiusMm * 2
      if (scene.faultSourcePortIds.has(sourcePortId))
        markerSizeMm = radiusMm * 2.5
      return [
        {
          text: getPinName({ sourcePortId, db: scene.db }),
          color,
          anchor: getLabelBox({
            ...port,
            widthMm: markerSizeMm,
            heightMm: markerSizeMm,
          }),
          kind: "pin",
        },
      ]
    },
  )
  const parts = marks.flatMap(({ polygon, bounds }): PlanLabel[] => {
    if (polygon.layer !== "parts" || !polygon.label) return []
    // A footprint inside a larger body reads as part of that body.
    if (
      bodies.some(
        (body) =>
          body.xmin < bounds.xmin &&
          body.xmax > bounds.xmax &&
          body.ymin < bounds.ymin &&
          body.ymax > bounds.ymax,
      )
    )
      return []
    return [
      {
        text: polygon.label,
        color: planColors.ink,
        anchor: bounds,
        kind: "part",
      },
    ]
  })
  const pours = polygons.flatMap((polygon): PlanLabel[] => {
    if (polygon.layer !== "pours" || !polygon.label) return []
    const outline = getPlanPolygonOutline(polygon)
    let glyph = "□"
    if (polygon.fill === planPourFills.pink) glyph = "■"
    return [
      {
        kind: "pour",
        text: polygon.label,
        color: planColors.quiet,
        anchor: outline.box,
        outline,
        legend: `${glyph} ${polygon.label}`,
      },
    ]
  })
  return [...pins, ...parts, ...pours]
}
