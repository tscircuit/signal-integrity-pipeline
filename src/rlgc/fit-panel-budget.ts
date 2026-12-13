import type { BoundaryEdge } from "./boundary-edge"
import { DIELECTRIC_INTERFACE } from "./cross-section-mesh-shared"
import { fail } from "./diagnostics"

/** Scale the dielectric interface panels above the base edge resolution so
 * the region fits its panel budget; conductor edges keep every panel. */
export function fitPanelBudget({
  edges,
  panelsPerEdge,
  maxPanels,
}: {
  edges: readonly BoundaryEdge[]
  panelsPerEdge: number
  maxPanels: number
}): BoundaryEdge[] {
  let requested = 0
  let fixed = 0
  for (const edge of edges) {
    requested += edge.steps
    if (edge.conductorIndex === DIELECTRIC_INTERFACE)
      fixed += Math.min(edge.steps, panelsPerEdge)
    else fixed += edge.steps
  }
  if (!Number.isSafeInteger(requested) || fixed > maxPanels)
    fail({
      code: "mesh_panel_limit",
      text: `Cross-section region exceeds the panel limit of ${maxPanels} (at least ${fixed} requested). Reduce the resolution or interface extent.`,
    })
  if (requested <= maxPanels) return [...edges]
  const scale = (maxPanels - fixed) / (requested - fixed)
  return edges.map((edge) => {
    if (edge.conductorIndex !== DIELECTRIC_INTERFACE) return edge
    const baseSteps = Math.min(edge.steps, panelsPerEdge)
    const steps = baseSteps + Math.floor((edge.steps - baseSteps) * scale)
    return { ...edge, steps }
  })
}
