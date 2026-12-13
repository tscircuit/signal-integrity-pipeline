import { buildEdgePanels } from "./build-edge-panels"
import type { BoundaryPanel, RegionMeshInput } from "./cross-section-types"
import { fitPanelBudget } from "./fit-panel-budget"
import { planRegionEdges } from "./plan-region-edges"

/** Bound each dense field matrix to fewer than ten million coefficients. */
const MAX_REGION_PANELS = 3072

/** Build quartically graded panels within the region's panel budget. */
export function buildRegionPanels(mesh: RegionMeshInput): BoundaryPanel[] {
  const edges = fitPanelBudget({
    edges: [...planRegionEdges(mesh)],
    panelsPerEdge: mesh.panelsPerEdge,
    maxPanels: MAX_REGION_PANELS,
  })
  return edges.flatMap(buildEdgePanels)
}
