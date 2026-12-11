import { Box } from "@flatten-js/core"
import type { Line, Polygon, Text } from "graphics-debug"
import { buildLabelLeader } from "./build-label-leader"
import { collectPlanLabels } from "./collect-plan-labels"
import type { SourcePortId } from "./ids"
import { indexLabelObstacles } from "./index-label-obstacles"
import { placeLabel } from "./place-label"
import { getBoxPoints } from "./plan/get-box-points"
import { getPlanTextSizeMm } from "./plan/get-plan-text-size-mm"
import type { PlanPort } from "./plan/index-plan-ports"
import type { PlanFrame } from "./plan-view"
import type { PlanPolygon, PlanVisualScene } from "./plan-visual-types"

/** Board annotations to draw above the copper. */
interface PlanLabels {
  texts: Text[]
  backgrounds: Polygon[]
  leaders: Line[]
  pourLegendEntries: string[]
}

/** Lay out readable pin and component names without crossing visible marks. */
export function placePlanLabels({
  scene,
  frame,
  ports,
  radiusMm,
  polygons,
  lines,
}: {
  scene: PlanVisualScene
  frame: PlanFrame
  ports: ReadonlyMap<SourcePortId, PlanPort>
  radiusMm: number
  polygons: readonly PlanPolygon[]
  lines: readonly Line[]
}): PlanLabels {
  const { box } = frame
  const window = new Box(box.minX, box.minY, box.maxX, box.maxY)
  const fontSizeMm = getPlanTextSizeMm(frame.widthMm)
  const { marks, bodies, obstacles, strokes } = indexLabelObstacles({
    polygons,
    lines,
  })
  const candidates = collectPlanLabels({
    scene,
    ports,
    radiusMm,
    window,
    marks,
    bodies,
    polygons,
  })
  const texts: Text[] = []
  const backgrounds: Polygon[] = []
  const leaders: Line[] = []
  const namedPours = new Set<string>()
  const pourLegendEntries = new Map<string, string>()
  for (const label of candidates) {
    let labelFontSizeMm = fontSizeMm
    if (label.kind === "pour") {
      if (namedPours.has(label.text)) continue
      labelFontSizeMm = fontSizeMm * 0.86
    }
    let blocked = obstacles
    if (label.kind !== "pin") blocked = [...obstacles, ...bodies]
    const placement = placeLabel({
      label,
      fontSizeMm: labelFontSizeMm,
      window,
      clearance: { obstacles: blocked, strokes },
    })
    if (placement === undefined) {
      if (label.kind === "pour") pourLegendEntries.set(label.text, label.legend)
      continue
    }
    const { x, y } = placement.center
    const layer = `${label.kind} labels`
    if (label.kind === "pour") {
      namedPours.add(label.text)
      pourLegendEntries.delete(label.text)
    }
    texts.push({
      x,
      y,
      text: label.text,
      color: label.color,
      anchorSide: "center",
      fontSize: labelFontSizeMm,
      layer,
    })
    obstacles.push(placement)
    if (label.kind === "pin") {
      backgrounds.push({
        points: getBoxPoints({
          minX: placement.xmin,
          minY: placement.ymin,
          maxX: placement.xmax,
          maxY: placement.ymax,
        }),
        fill: "#fff",
        stroke: "none",
        layer,
      })
      const leader = buildLabelLeader({ label, box: placement, fontSizeMm })
      if (leader !== undefined) leaders.push(leader)
    }
  }
  return {
    texts,
    backgrounds,
    leaders,
    pourLegendEntries: [...pourLegendEntries.values()],
  }
}
