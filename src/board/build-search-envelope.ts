import type { Viewbox } from "graphics-debug"
import { getBoxPoints } from "./plan/get-box-points"
import { type PlanLine, planColors } from "./plan-visual-types"

/** Scope envelope, separated from the board outline when fully in scope. */
export function buildSearchEnvelope({
  searchBox,
  board,
  unitMm,
}: {
  searchBox: Viewbox
  board: Viewbox
  unitMm: number
}): PlanLine {
  const insetMm = unitMm * 0.6
  const points = getBoxPoints({
    minX: Math.max(board.minX + insetMm, searchBox.minX),
    maxX: Math.min(board.maxX - insetMm, searchBox.maxX),
    minY: Math.max(board.minY + insetMm, searchBox.minY),
    maxY: Math.min(board.maxY - insetMm, searchBox.maxY),
  })
  return {
    points: [...points, points[0]],
    strokeColor: planColors.scope,
    strokeWidth: unitMm * 0.37,
    strokeDash: "4,4",
    mark: "envelope",
    layer: "scope",
    label: "Copper search envelope",
  }
}
