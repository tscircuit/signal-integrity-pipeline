import { Polygon as BoardPolygon, type Box } from "@flatten-js/core"
import { getLabelBox } from "./get-label-box"
import { isLabelBoxClear } from "./is-label-box-clear"
import { estimateTextWidthEms } from "./plan/estimate-text-width-ems"
import type { LabelClearance, PlanLabel } from "./plan-labels-shared"

/** Place labels against a mark first, then step outward if that space is occupied. */
export function placeLabel({
  label,
  fontSizeMm,
  window,
  clearance,
}: {
  label: PlanLabel
  fontSizeMm: number
  window: Box
  clearance: LabelClearance
}): Box | undefined {
  const { anchor, text } = label
  const widthMm = (estimateTextWidthEms(text) + 0.45) * fontSizeMm
  const heightMm = fontSizeMm * 1.27
  const center = anchor.center
  if (label.kind === "pour") {
    for (const xFraction of [0.5, 0.34, 0.66, 0.25, 0.75]) {
      for (const yFraction of [0.27, 0.5, 0.73]) {
        const box = getLabelBox({
          x: anchor.xmin + anchor.width * xFraction,
          y: anchor.ymin + anchor.height * yFraction,
          widthMm,
          heightMm,
        })
        if (
          window.contains(box) &&
          label.outline.contains(new BoardPolygon(box)) &&
          isLabelBoxClear({ box, clearance })
        )
          return box
      }
    }
    return
  }
  let sides = [-1, 1]
  if (label.kind === "pin") sides = [1, -1]
  const marginMm = fontSizeMm * 0.19
  if (widthMm + marginMm * 2 < window.width) {
    const x = Math.max(
      window.xmin + widthMm / 2 + marginMm,
      Math.min(window.xmax - widthMm / 2 - marginMm, center.x),
    )
    for (let step = 0; step * fontSizeMm <= window.height; step++) {
      for (const side of sides) {
        let edge = anchor.ymin
        if (side > 0) edge = anchor.ymax
        const y = edge + side * ((step + 0.5) * heightMm + marginMm)
        for (const dx of [0, -step * fontSizeMm, step * fontSizeMm]) {
          const box = getLabelBox({ x: x + dx, y, widthMm, heightMm })
          if (window.contains(box) && isLabelBoxClear({ box, clearance }))
            return box
        }
      }
      if (label.kind === "part") {
        const gapMm = widthMm / 2 + marginMm + step * fontSizeMm
        for (const x of [anchor.xmax + gapMm, anchor.xmin - gapMm]) {
          const box = getLabelBox({ x, y: center.y, widthMm, heightMm })
          if (window.contains(box) && isLabelBoxClear({ box, clearance }))
            return box
        }
      }
    }
  }
  // A crowded crop can run out of room. Continue into the margin at full size.
  const x = window.xmax + widthMm / 2 + fontSizeMm
  for (let y = center.y; ; y -= heightMm + marginMm) {
    const box = getLabelBox({ x, y, widthMm, heightMm })
    if (isLabelBoxClear({ box, clearance })) return box
  }
}
