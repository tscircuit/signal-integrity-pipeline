import type { Line } from "graphics-debug"
import type { PlanWire } from "./plan-copper-shared"
import { getTraceColor, type PlanTrace } from "./plan-visual-types"

/** A trace stroke encodes the PCB layer without relying on SVG arrow scaling. */
export function buildTraceStrokes({
  wire,
  planTrace,
  label,
}: {
  wire: PlanWire
  planTrace: PlanTrace
  label: string
}): Line[] {
  const { points, strokeWidthMm, layer } = wire
  let traceStrokeWidthMm = strokeWidthMm
  if (!planTrace.isOnReceiverPath) traceStrokeWidthMm *= 0.7
  const line: Line = {
    points,
    strokeWidth: traceStrokeWidthMm,
    strokeColor: getTraceColor(planTrace.index),
    label: `${label} · ${layer}`,
    layer: "traces",
    zIndex: 2,
  }
  if (layer === "top") return [line]
  if (layer === "bottom")
    return [
      { ...line, strokeColor: "#cbd5e1", strokeWidth: strokeWidthMm },
      { ...line, strokeDash: "10,4" },
    ]
  return [
    line,
    { ...line, strokeColor: "#fff", strokeWidth: strokeWidthMm * 0.18 },
  ]
}
