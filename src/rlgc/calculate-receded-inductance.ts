import type { Matrix } from "../kernel"
import { calculateRegionField } from "./cross-section-field"
import type { FieldRegion, RegionMeshInput } from "./cross-section-types"
import { calculateExternalInductance } from "./cross-section-wheeler"

/** Compute external inductance after displacing the requested conducting walls. */
export function calculateRecededInductance({
  mesh,
  region,
}: {
  mesh: RegionMeshInput
  region: FieldRegion
}): Matrix {
  return calculateExternalInductance(
    calculateRegionField({ ...mesh, region, isVacuum: true })
      .capacitanceFaradsPerMeter,
  )
}
