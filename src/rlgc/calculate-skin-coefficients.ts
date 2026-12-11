import type { Matrix } from "../kernel"
import { calculateConductorFaceCounts } from "./calculate-conductor-face-counts"
import { calculateRecededInductance } from "./calculate-receded-inductance"
import { calculateRecessionMm } from "./calculate-recession-mm"
import { calculateWheelerCoefficient } from "./calculate-wheeler-coefficient"
import type { RegionMeshInput } from "./cross-section-types"
import { recedeWalls } from "./recede-walls"

/** Skin coefficients from all walls and from conductor walls alone. */
interface SkinCoefficients {
  totalSkinResistanceOhmsPerMeterPerSqrtHz: Matrix
  conductorSkinResistanceOhmsPerMeterPerSqrtHz: Matrix
  recessionMm: number
}

/** Differentiate the inductance on the same vacuum mesh for all four displacements. */
export function calculateSkinCoefficients({
  mesh,
  recessionFraction,
}: {
  mesh: RegionMeshInput
  recessionFraction: number
}): SkinCoefficients {
  const { region } = mesh
  const recessionMm = calculateRecessionMm({ region, recessionFraction })
  const tighterRegion = recedeWalls({ region, displacementMm: -recessionMm })
  // Closing both reference gaps gives the highest horizontal panel count of the four perturbations.
  const facePanelCounts = calculateConductorFaceCounts({
    ...mesh,
    region: tighterRegion,
  })
  const lossMesh = { ...mesh, facePanelCounts }
  const totalPlus = calculateRecededInductance({
    mesh: lossMesh,
    region: recedeWalls({ region, displacementMm: recessionMm }),
  })
  const totalMinus = calculateRecededInductance({
    mesh: lossMesh,
    region: tighterRegion,
  })
  const conductorPlus = calculateRecededInductance({
    mesh: lossMesh,
    region: recedeWalls({
      region,
      displacementMm: recessionMm,
      keepPlanesFixed: true,
    }),
  })
  const conductorMinus = calculateRecededInductance({
    mesh: lossMesh,
    region: recedeWalls({
      region,
      displacementMm: -recessionMm,
      keepPlanesFixed: true,
    }),
  })
  return {
    totalSkinResistanceOhmsPerMeterPerSqrtHz: totalPlus.map((row, i) =>
      row.map((coefficient, j) =>
        calculateWheelerCoefficient({
          positiveDisplacementInductanceHenriesPerMeter: coefficient,
          negativeDisplacementInductanceHenriesPerMeter: totalMinus[i][j],
          recessionMm,
        }),
      ),
    ),
    conductorSkinResistanceOhmsPerMeterPerSqrtHz: conductorPlus.map((row, i) =>
      row.map((coefficient, j) =>
        calculateWheelerCoefficient({
          positiveDisplacementInductanceHenriesPerMeter: coefficient,
          negativeDisplacementInductanceHenriesPerMeter: conductorMinus[i][j],
          recessionMm,
        }),
      ),
    ),
    recessionMm,
  }
}
