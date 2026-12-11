import type { Polygon } from "graphics-debug"
import { buildPathChevrons } from "./build-path-chevrons"
import { buildTraceStrokes } from "./build-trace-strokes"
import { buildTraceTicks } from "./build-trace-ticks"
import { extractPlanWires } from "./extract-plan-wires"
import type { SourcePortId } from "./ids"
import { buildFaultCross } from "./plan/build-fault-cross"
import { getDirection } from "./plan/get-direction"
import type { PlanPort } from "./plan/index-plan-ports"
import { offsetPoint } from "./plan/offset-point"
import {
  getTraceColor,
  type PlanLine,
  type PlanVisualScene,
  planColors,
} from "./plan-visual-types"
import { resolveCopperStyles } from "./resolve-copper-styles"

/** The physical copper plus trace and path overlays. */
interface PlanCopperDrawing {
  lines: PlanLine[]
  chevrons: Polygon[]
  faults: Polygon[]
}

/** Build trace layers in copper order; diagnostic paths retain the real trace vertices. */
export function drawCopper({
  scene,
  ports,
  unitMm,
}: {
  scene: PlanVisualScene
  ports: ReadonlyMap<SourcePortId, PlanPort>
  unitMm: number
}): PlanCopperDrawing {
  const lines: PlanLine[] = []
  const chevrons: Polygon[] = []
  const faults: Polygon[] = []
  const styles = resolveCopperStyles(scene)
  const planTracesBySourceTraceId = new Map(
    scene.traces.map((planTrace) => [planTrace.sourceTraceId, planTrace]),
  )
  for (const trace of scene.db.pcb_trace.list()) {
    const { source_trace_id: sourceTraceId } = trace
    const planTrace =
      sourceTraceId && planTracesBySourceTraceId.get(sourceTraceId)
    const wires = extractPlanWires(trace)
    const style = styles.get(trace.pcb_trace_id)
    if (planTrace) {
      const label = `Trace ${planTrace.index + 1} · ${ports.get(planTrace.fromSourcePortId)?.label || planTrace.fromSourcePortId} → ${ports.get(planTrace.toSourcePortId)?.label || planTrace.toSourcePortId}`
      lines.push(
        ...wires.flatMap((wire) =>
          buildTraceStrokes({ wire, planTrace, label }),
        ),
      )
      const color = getTraceColor(planTrace.index)
      lines.push(...buildTraceTicks({ wires, unitMm, label, color }))
      if (planTrace.isOnReceiverPath)
        chevrons.push(
          ...buildPathChevrons({
            wires,
            from: ports.get(planTrace.fromSourcePortId),
            unitMm,
            label: `Receiver path · ${label}`,
            color,
          }),
        )
    } else {
      lines.push(
        ...wires.map(({ points, strokeWidthMm }) => ({
          points,
          strokeWidth: strokeWidthMm,
          ...style,
        })),
      )
    }
    if (!sourceTraceId || !scene.faultSourceTraceIds.has(sourceTraceId))
      continue
    const label = `Fault trace · ${sourceTraceId}`
    for (const { points, strokeWidthMm } of wires)
      lines.push({
        points,
        strokeColor: planColors.failure,
        strokeWidth: Math.max(strokeWidthMm, unitMm * 0.64),
        strokeDash: "6,3",
        mark: "traceFault",
        zIndex: 4,
        layer: "failure",
        label,
      })
    const middle = wires.at(Math.floor(wires.length / 2))
    if (!middle) continue
    const i = Math.floor((middle.points.length - 1) / 2)
    const from = middle.points[i]
    const axis = getDirection({ from, to: middle.points[i + 1] })
    faults.push(
      buildFaultCross({
        point: offsetPoint({ point: from, axis, along: axis.lengthMm / 2 }),
        unitMm,
        label,
      }),
    )
  }
  return { lines, chevrons, faults }
}
