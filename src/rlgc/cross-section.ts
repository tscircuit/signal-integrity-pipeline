import type { CrossSection } from "../model"
import { assertMatrixPassive } from "./assert-matrix-passive"
import { calculateSkinCoefficients } from "./calculate-skin-coefficients"
import { createZeroMatrix } from "./create-zero-matrix"
import { calculateRegionField } from "./cross-section-field"
import {
  DEFAULT_INTERFACE_EXTENT,
  DEFAULT_PANELS_PER_EDGE,
  MIN_INTERFACE_EXTENT,
  MIN_PANELS_PER_EDGE,
} from "./cross-section-mesh-options"
import { partitionCrossSection } from "./cross-section-regions"
import type { CrossSectionOptions, RlgcMatrices } from "./cross-section-types"
import { validateCrossSection } from "./cross-section-validation"
import { calculateExternalInductance } from "./cross-section-wheeler"
import { fail } from "./diagnostics"
import { hasValidMeshOptions } from "./has-valid-mesh-options"

export type {
  CrossSectionConductor,
  CrossSectionDielectricLayer,
  CrossSectionOptions,
  CrossSectionPlane,
  RlgcMatrices,
} from "./cross-section-types"

/** Recede conductor walls by a small fraction of their clearance for Wheeler loss. */
const DEFAULT_RECESSION_FRACTION = 0.01

/** Keep the recession step small relative to nearby features. */
const MAX_RECESSION_FRACTION = 0.1

/** Cross-sectional area is in square millimeters and DC resistance is computed in SI units. */
const SQUARE_MILLIMETERS_PER_SQUARE_METER = 1e6

/** Calculate quasi-TEM matrices with layered dielectrics and Wheeler conductor loss. */
export function calculateRlgc({
  crossSection,
  options = {},
}: {
  crossSection: CrossSection
  options?: CrossSectionOptions
}): RlgcMatrices {
  validateCrossSection(crossSection)
  const {
    panelsPerEdge = DEFAULT_PANELS_PER_EDGE,
    interfaceExtent = DEFAULT_INTERFACE_EXTENT,
    recessionFraction = DEFAULT_RECESSION_FRACTION,
  } = options
  const hasValidRecessionFraction =
    Number.isFinite(recessionFraction) &&
    recessionFraction > 0 &&
    recessionFraction <= MAX_RECESSION_FRACTION
  if (
    !hasValidMeshOptions({ panelsPerEdge, interfaceExtent }) ||
    !hasValidRecessionFraction
  ) {
    fail({
      code: "cross_section_options",
      text: `Use >=${MIN_PANELS_PER_EDGE} panels per edge, interface extent >=${MIN_INTERFACE_EXTENT} and recession fraction in (0, ${MAX_RECESSION_FRACTION}]`,
    })
  }
  const size = crossSection.conductors.length
  const capacitanceFaradsPerMeter = createZeroMatrix(size)
  const vacuumCapacitanceFaradsPerMeter = createZeroMatrix(size)
  const externalInductanceHenriesPerMeter = createZeroMatrix(size)
  const dielectricLossFaradsPerMeter = createZeroMatrix(size)
  const totalSkinResistanceOhmsPerMeterPerSqrtHz = createZeroMatrix(size)
  const conductorSkinResistanceOhmsPerMeterPerSqrtHz = createZeroMatrix(size)
  const dcResistanceOhmsPerMeter = createZeroMatrix(size)
  let panelCount = 0
  let reciprocityResidual = 0
  let recessionMm = Infinity
  for (const { region, conductorIndices } of partitionCrossSection(
    crossSection,
  )) {
    const mesh = { region, panelsPerEdge, interfaceExtent }
    const vacuumField = calculateRegionField({ ...mesh, isVacuum: true })
    const field = calculateRegionField(mesh)
    const external = calculateExternalInductance(
      vacuumField.capacitanceFaradsPerMeter,
    )
    const skin = calculateSkinCoefficients({ mesh, recessionFraction })
    for (const [i, globalRow] of conductorIndices.entries()) {
      for (const [j, globalColumn] of conductorIndices.entries()) {
        capacitanceFaradsPerMeter[globalRow][globalColumn] =
          field.capacitanceFaradsPerMeter[i][j]
        vacuumCapacitanceFaradsPerMeter[globalRow][globalColumn] =
          vacuumField.capacitanceFaradsPerMeter[i][j]
        externalInductanceHenriesPerMeter[globalRow][globalColumn] =
          external[i][j]
        dielectricLossFaradsPerMeter[globalRow][globalColumn] =
          field.dielectricLossFaradsPerMeter[i][j]
        totalSkinResistanceOhmsPerMeterPerSqrtHz[globalRow][globalColumn] =
          skin.totalSkinResistanceOhmsPerMeterPerSqrtHz[i][j]
        conductorSkinResistanceOhmsPerMeterPerSqrtHz[globalRow][globalColumn] =
          skin.conductorSkinResistanceOhmsPerMeterPerSqrtHz[i][j]
      }
    }
    panelCount += field.panelCount
    reciprocityResidual = Math.max(
      reciprocityResidual,
      field.reciprocityResidual,
      vacuumField.reciprocityResidual,
    )
    recessionMm = Math.min(recessionMm, skin.recessionMm)
  }
  for (const matrix of [
    capacitanceFaradsPerMeter,
    vacuumCapacitanceFaradsPerMeter,
    externalInductanceHenriesPerMeter,
  ])
    assertMatrixPassive({ matrix, isStrict: true })
  for (const matrix of [
    dielectricLossFaradsPerMeter,
    totalSkinResistanceOhmsPerMeterPerSqrtHz,
    conductorSkinResistanceOhmsPerMeterPerSqrtHz,
  ])
    assertMatrixPassive({ matrix })
  for (const [i, c] of crossSection.conductors.entries()) {
    const conductivity = c.conductivitySm
    dcResistanceOhmsPerMeter[i][i] =
      SQUARE_MILLIMETERS_PER_SQUARE_METER /
      (conductivity * c.widthMm * c.thicknessMm)
  }
  return {
    conductorIds: crossSection.conductors.map((c) => c.conductorId),
    capacitanceFaradsPerMeter,
    vacuumCapacitanceFaradsPerMeter,
    externalInductanceHenriesPerMeter,
    dielectricLossFaradsPerMeter,
    dcResistanceOhmsPerMeter,
    totalSkinResistanceOhmsPerMeterPerSqrtHz,
    conductorSkinResistanceOhmsPerMeterPerSqrtHz,
    diagnostics: { panelCount, reciprocityResidual, recessionMm },
  }
}
