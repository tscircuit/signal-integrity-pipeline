import type { Viewbox } from "graphics-debug"
import {
  CACHED_CAMERAS_PER_BOARD,
  type CameraKey,
  CROP_MARGIN,
  crops,
} from "./board-picture-shared"
import { recordPoints } from "./record-points"
import { getPointBounds } from "./route-visual"
import type { CircuitJson } from "./schema"

/**
 * Only records near the camera reach circuit-to-svg, and silkscreen text never does, so the board layer stays
 * small and wordless.
 */
export function cropCircuit({
  circuit,
  view,
}: {
  circuit: CircuitJson
  view: Viewbox
}): CircuitJson {
  const key = JSON.stringify(view)
  const cache = crops.get(circuit) ?? new Map<CameraKey, CircuitJson>()
  crops.set(circuit, cache)
  const margin =
    Math.max(view.maxX - view.minX, view.maxY - view.minY) * CROP_MARGIN
  const cropped =
    cache.get(key) ??
    circuit.filter((record) => {
      if (
        record.type === "pcb_silkscreen_text" ||
        record.type.startsWith("pcb_fabrication_note")
      )
        return false
      if (
        !record.type.startsWith("pcb_") ||
        record.type === "pcb_board" ||
        record.type === "pcb_copper_pour"
      ) {
        return true
      }
      const box = getPointBounds(recordPoints(record))
      if (!box) return true
      const overlapsX =
        box.maxX >= view.minX - margin && box.minX <= view.maxX + margin
      const overlapsY =
        box.maxY >= view.minY - margin && box.minY <= view.maxY + margin
      return overlapsX && overlapsY
    })
  cache.set(key, cropped)
  if (cache.size > CACHED_CAMERAS_PER_BOARD)
    cache.delete(cache.keys().next().value!)
  return cropped
}
