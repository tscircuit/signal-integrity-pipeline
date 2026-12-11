import type { SourcePortId } from "./ids"
import {
  getTraceColor,
  type PlanVisualScene,
  planColors,
} from "./plan-visual-types"

/** Prefer the fault indication, then the endpoint marker, then the trace or overlay. */
export function buildPinColors(
  scene: PlanVisualScene,
): Map<SourcePortId, string> {
  const colors = new Map<SourcePortId, string>()
  for (const { fromSourcePortId, toSourcePortId, kind } of scene.overlays) {
    let color: string = planColors.failure
    if (kind === "series" || kind === "ideal") color = planColors[kind]
    colors.set(fromSourcePortId, color)
    colors.set(toSourcePortId, color)
  }
  for (const { fromSourcePortId, toSourcePortId, index } of [
    ...scene.traces,
  ].reverse()) {
    colors.set(fromSourcePortId, getTraceColor(index))
    colors.set(toSourcePortId, getTraceColor(index))
  }
  for (const { sourcePortId, color } of scene.endpoints)
    colors.set(sourcePortId, color)
  for (const sourcePortId of scene.faultSourcePortIds)
    colors.set(sourcePortId, planColors.failure)
  return colors
}
