import type { PcbTraceId } from "./ids"
import type { PlanCopperStyle } from "./plan-copper-shared"
import { type PlanVisualScene, planColors } from "./plan-visual-types"

/** Resolve per-trace scope membership once before rendering its wire runs. */
export function resolveCopperStyles(
  scene: PlanVisualScene,
): Map<PcbTraceId, PlanCopperStyle> {
  const { db, copperScope, existingSourceTraceIds } = scene
  const extractedPcbTraceIds = new Set(copperScope?.extractedPcbTraceIds)
  const railPcbTraceIds = new Set(copperScope?.nearbyRailPcbTraceIds)
  const channelPcbTraceIds = new Set(copperScope?.channelPcbTraceIds)
  return new Map(
    db.pcb_trace.list().map((trace) => {
      const { pcb_trace_id: pcbTraceId, source_trace_id: sourceTraceId } = trace
      const traceLabel = sourceTraceId || pcbTraceId
      let style: PlanCopperStyle = {
        strokeColor: planColors.excluded,
        label: `Out of scope · ${traceLabel}`,
        layer: "board",
        zIndex: 0,
      }
      if (
        channelPcbTraceIds.has(pcbTraceId) ||
        (sourceTraceId !== undefined &&
          existingSourceTraceIds.has(sourceTraceId))
      )
        style = {
          strokeColor: planColors.existing,
          label: `Routed copper · ${traceLabel}`,
          layer: "traces",
          zIndex: 2,
        }
      else if (railPcbTraceIds.has(pcbTraceId))
        style = {
          strokeColor: planColors.rail,
          label: `Nearby rail · ${traceLabel}`,
          layer: "scope",
          zIndex: 1,
        }
      else if (extractedPcbTraceIds.has(pcbTraceId))
        style = {
          strokeColor: planColors.nearby,
          label: `Nearby signal · ${traceLabel}`,
          layer: "scope",
          zIndex: 1,
          strokeDash: "10,3",
        }
      else if (!copperScope && !scene.diagnostic)
        style = { ...style, label: `Board copper · ${traceLabel}` }
      return [pcbTraceId, style]
    }),
  )
}
