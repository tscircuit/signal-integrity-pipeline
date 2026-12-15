import { buildEdgePanels } from "./build-edge-panels"
import type { BoundaryPanel, RegionMeshInput } from "./cross-section-types"
import { planRegionEdges } from "./plan-region-edges"

/** Build quartically graded panels for every planned region edge. */
export function buildRegionPanels(mesh: RegionMeshInput): BoundaryPanel[] {
  return [...planRegionEdges(mesh)].flatMap(buildEdgePanels)
}
