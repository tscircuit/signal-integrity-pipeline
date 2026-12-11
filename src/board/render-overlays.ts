import { buildOverlayLine } from "./plan/build-overlay-line"
import { buildOverlayShapes } from "./plan-marks"
import type { PlanOverlays } from "./plan-visual-shared"
import type {
  PlanLine,
  PlanPolygon,
  PlanVisualScene,
} from "./plan-visual-types"

/** Resolve overlay endpoints and keep bypasses above the corresponding ideal connection. */
export function renderOverlays({
  scene,
  unitMm,
}: {
  scene: PlanVisualScene
  unitMm: number
}): PlanOverlays {
  const { ports } = scene
  const lines: PlanLine[] = []
  const polygons: PlanPolygon[] = []
  for (const overlay of scene.overlays) {
    if (
      overlay.kind === "ideal" &&
      scene.overlays.some(
        ({ kind, fromSourcePortId, toSourcePortId }) =>
          kind === "short" &&
          fromSourcePortId === overlay.fromSourcePortId &&
          toSourcePortId === overlay.toSourcePortId,
      )
    )
      continue
    const from = ports.get(overlay.fromSourcePortId)
    const to = ports.get(overlay.toSourcePortId)
    if (!from || !to) continue
    const line: PlanLine = buildOverlayLine({ overlay, from, to, unitMm })
    if (overlay.kind === "ideal" || overlay.kind === "missing")
      line.mark = overlay.kind
    if (overlay.kind === "short") line.mark = "bypass"
    lines.push(line)
    polygons.push(...buildOverlayShapes({ overlay, from, to, unitMm }))
  }
  return { lines, polygons }
}
