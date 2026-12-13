import type { BoundaryEdge } from "./boundary-edge"
import { MIN_PANELS_PER_EDGE } from "./cross-section-mesh-options"
import { DIELECTRIC_INTERFACE } from "./cross-section-mesh-shared"
import { fail } from "./diagnostics"

/** Scale dielectric interface panels above the minimum edge resolution so the
 * region fits its panel budget; conductor edges keep every panel. Panels left
 * by rounding go to the interfaces with the largest remainders. */
export function fitPanelBudget({
  edges,
  maxPanels,
}: {
  edges: readonly BoundaryEdge[]
  maxPanels: number
}): BoundaryEdge[] {
  let requested = 0
  let fixed = 0
  for (const edge of edges) {
    requested += edge.steps
    if (edge.conductorIndex === DIELECTRIC_INTERFACE)
      fixed += Math.min(edge.steps, MIN_PANELS_PER_EDGE)
    else fixed += edge.steps
  }
  if (!Number.isSafeInteger(requested) || fixed > maxPanels)
    fail({
      code: "mesh_panel_limit",
      text: `Cross-section region exceeds the panel limit of ${maxPanels} (at least ${fixed} requested). Reduce the resolution or interface extent.`,
    })
  if (requested <= maxPanels) return [...edges]
  const scale = (maxPanels - fixed) / (requested - fixed)
  const fitted = edges.map((edge) => ({ ...edge }))
  const remainders: { index: number; remainder: number }[] = []
  let total = 0
  for (const [index, edge] of fitted.entries()) {
    if (edge.conductorIndex === DIELECTRIC_INTERFACE) {
      const baseSteps = Math.min(edge.steps, MIN_PANELS_PER_EDGE)
      const scaled = (edge.steps - baseSteps) * scale
      edge.steps = baseSteps + Math.floor(scaled)
      remainders.push({ index, remainder: scaled - Math.floor(scaled) })
    }
    total += edge.steps
  }
  remainders.sort((a, b) => b.remainder - a.remainder || a.index - b.index)
  for (const { index } of remainders.slice(0, maxPanels - total))
    fitted[index].steps++
  return fitted
}
