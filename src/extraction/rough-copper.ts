import { causalLossPoles } from "./causal-loss"
import type { LossPole } from "./loss-pole"

/** Nonmagnetic copper, in S/m and H/m. */
const CONDUCTIVITY = 5.8e7
const PERMEABILITY = 4e-7 * Math.PI
const METRES_PER_MICRON = 1e-6
/** Hammerstad–Jensen coefficient on squared roughness / skin depth. */
const ROUGHNESS_COEFFICIENT = 1.4
/** Sample the full nine-pole calibration band logarithmically. */
const START_HZ = 10e6
const STOP_HZ = 5e9
const INTERVALS = 64
const SWEEPS = 60

/** Fit only added wall resistance with nonnegative Foster weights, preserving DC and dielectric terms. */
export function roughCopper({
  rmsUm,
  conductivitySm = CONDUCTIVITY,
}: {
  rmsUm: number
  conductivitySm?: number
}): LossPole[] {
  const poles = causalLossPoles()
  const squaredRatioPerHz =
    (rmsUm * METRES_PER_MICRON) ** 2 * Math.PI * PERMEABILITY * conductivitySm
  const samples = Array.from({ length: INTERVALS + 1 }, (_, i) => {
    const frequency = START_HZ * (STOP_HZ / START_HZ) ** (i / INTERVALS)
    const omega = 2 * Math.PI * frequency
    const row = poles.map(
      ({ rate, skin }) =>
        skin / (1 + (rate / omega) ** 2) / Math.sqrt(frequency),
    )
    const residual =
      (2 / Math.PI) *
      Math.atan(ROUGHNESS_COEFFICIENT * squaredRatioPerHz * frequency)
    return { row, residual }
  })
  // Coordinate descent on relative resistance error. Bound work independently of the number of cells.
  const gains = poles.map(() => 0)
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    for (let j = 0; j < poles.length; j++) {
      let gradient = 0
      let norm = 0
      for (const { row, residual } of samples) {
        gradient += row[j] * residual
        norm += row[j] ** 2
      }
      const delta = Math.max(-gains[j], gradient / norm)
      gains[j] += delta
      for (const sample of samples) sample.residual -= delta * sample.row[j]
    }
  }
  return poles.map((pole, i) => ({
    ...pole,
    roughness: pole.skin * gains[i],
    skin: pole.skin * (1 + gains[i]),
  }))
}
