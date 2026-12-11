import type { BoundaryEdge } from "./boundary-edge"
import { buildEdgePanels } from "./build-edge-panels"
import type { BoundaryPanel, RegionMeshInput } from "./cross-section-types"
import { fail } from "./diagnostics"
import { planRegionEdges } from "./plan-region-edges"

/** Bound each dense field matrix to fewer than ten million coefficients. */
const MAX_REGION_PANELS = 3072

/** Build quartically graded panels, or reject an oversized region before panel allocation. */
export function buildRegionPanels(mesh: RegionMeshInput): BoundaryPanel[] {
  const edges: BoundaryEdge[] = []
  let panelCount = 0
  for (const edge of planRegionEdges(mesh)) {
    panelCount += edge.steps
    if (!Number.isSafeInteger(panelCount) || panelCount > MAX_REGION_PANELS) {
      fail({
        code: "mesh_panel_limit",
        text: `Cross-section region exceeds the panel limit of ${MAX_REGION_PANELS} (at least ${panelCount} requested). Reduce the resolution or interface extent.`,
      })
    }
    edges.push(edge)
  }
  return edges.flatMap(buildEdgePanels)
}
