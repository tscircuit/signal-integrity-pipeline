import { defaultCopperConductivitySm } from "../board"
import { MILLIMETERS_PER_METER } from "./calculate-skin-coefficients-shared"
import { VACUUM_PERMEABILITY_H_PER_M } from "./cross-section-types"

/** Wheeler resistance per sqrt(Hz) from inductances with walls receded by +step and -step. */
export function calculateWheelerCoefficient({
  positiveDisplacementInductanceHenriesPerMeter,
  negativeDisplacementInductanceHenriesPerMeter,
  recessionMm,
}: {
  positiveDisplacementInductanceHenriesPerMeter: number
  negativeDisplacementInductanceHenriesPerMeter: number
  recessionMm: number
}): number {
  const gradient =
    (positiveDisplacementInductanceHenriesPerMeter -
      negativeDisplacementInductanceHenriesPerMeter) /
    ((2 * recessionMm) / MILLIMETERS_PER_METER)
  return (
    (gradient *
      Math.sqrt(
        (Math.PI * VACUUM_PERMEABILITY_H_PER_M) / defaultCopperConductivitySm,
      )) /
    VACUUM_PERMEABILITY_H_PER_M
  )
}
