import type { Line, Rect, Text } from "graphics-debug"
import { buildHeaderRows } from "./build-header-rows"
import { getScaleLengthMm } from "./get-scale-length-mm"
import { estimateTextWidthEms } from "./plan/estimate-text-width-ems"
import { getPlanTextSizeMm } from "./plan/get-plan-text-size-mm"
import type { PlanHeaderScene } from "./plan-header-shared"
import type { PlanFrame } from "./plan-view"
import { planColors } from "./plan-visual-types"

/** Primitives reserved above the highest board mark. */
interface PlanHeader {
  lines: Line[]
  rects: Rect[]
  texts: Text[]
}

/** Gap between the board and its surrounding text bands, in text-size units. */
export const PLAN_BAND_GAP = 1.54

/** Vertical spacing of consecutive text rows, in text-size units. */
export const PLAN_LINE_STEP = 1.31

/** Center each line above the board at its normal reading size. */
export function buildPlanHeader({
  scene,
  frame,
  boardTopMm,
  legend,
}: {
  scene: PlanHeaderScene
  frame: PlanFrame
  boardTopMm: number
  legend: readonly string[]
}): PlanHeader {
  const { widthMm, box } = frame
  const x = (box.minX + box.maxX) / 2
  const fontSizeMm = getPlanTextSizeMm(widthMm)
  const scaleLengthMm = getScaleLengthMm(widthMm)
  const scaleYMm = boardTopMm + fontSizeMm * PLAN_BAND_GAP
  const labelYMm = scaleYMm + fontSizeMm * 0.88
  const lines: Line[] = [
    {
      points: [
        { x: x - scaleLengthMm / 2, y: scaleYMm + fontSizeMm * 0.23 },
        { x: x - scaleLengthMm / 2, y: scaleYMm },
        { x: x + scaleLengthMm / 2, y: scaleYMm },
        { x: x + scaleLengthMm / 2, y: scaleYMm + fontSizeMm * 0.23 },
      ],
      strokeColor: planColors.quiet,
      strokeWidth: fontSizeMm * 0.085,
      label: `${scaleLengthMm} mm`,
      layer: "header",
    },
  ]
  const texts: Text[] = [
    {
      x,
      y: labelYMm,
      text: `${scaleLengthMm} mm`,
      anchorSide: "center",
      fontSize: fontSizeMm,
      color: planColors.quiet,
      layer: "header",
    },
  ]
  const rects: Rect[] = []
  let y = labelYMm + fontSizeMm * 1.66
  const rows = buildHeaderRows({ scene, fontSizeMm, widthMm, legend })
  for (const row of rows.reverse()) {
    texts.push({
      x,
      y,
      text: row.text,
      color: row.color || planColors.ink,
      fontSize: row.fontSizeMm,
      anchorSide: "center",
      layer: "header",
    })
    if ("label" in row && row.label)
      rects.push({
        center: { x, y },
        width: estimateTextWidthEms(row.text) * row.fontSizeMm,
        height: fontSizeMm * 1.25,
        fill: "transparent",
        stroke: "none",
        label: row.label,
        layer: "header",
      })
    y += row.fontSizeMm * PLAN_LINE_STEP
  }
  const top = y + fontSizeMm * 0.3
  const bottom = box.minY - fontSizeMm * 0.9
  rects.push({
    center: { x, y: (top + bottom) / 2 },
    width: widthMm + fontSizeMm * 3.6,
    height: top - bottom,
    fill: "none",
    stroke: "none",
    layer: "frame",
  })
  return { texts, rects, lines }
}

export type { PlanHeaderRow } from "./plan-header-shared"
