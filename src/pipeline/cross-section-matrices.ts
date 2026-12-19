import type { SimulationPcbTraceCrossSectionMatrices } from "circuit-json"
import type { Rlgc } from "../model"

/**
 * Per-metre matrices at one frequency, rows and columns in conductor order.
 * Resistance is DC plus smooth-foil skin resistance (`dc + skin·√f`); foil roughness is not applied.
 * Inductance is the external inductance only: the skin-effect internal inductance is excluded.
 * Capacitance is the dielectric capacitance; conductance is the dielectric loss times `2πf`.
 */
export function crossSectionMatrices({
  rlgcMatrices,
  frequencyHz,
}: {
  rlgcMatrices: Rlgc["crossSectionSolutions"][number]["rlgcMatrices"]
  frequencyHz: number
}): SimulationPcbTraceCrossSectionMatrices {
  const sqrtFrequency = Math.sqrt(frequencyHz)
  const angularFrequency = 2 * Math.PI * frequencyHz
  const skin = rlgcMatrices.totalSkinResistanceOhmsPerMeterPerSqrtHz
  return {
    frequency_hz: frequencyHz,
    resistance_ohms_per_meter: rlgcMatrices.dcResistanceOhmsPerMeter.map(
      (row, i) => row.map((dc, j) => dc + skin[i][j] * sqrtFrequency),
    ),
    inductance_henries_per_meter:
      rlgcMatrices.externalInductanceHenriesPerMeter.map((row) => [...row]),
    capacitance_farads_per_meter: rlgcMatrices.capacitanceFaradsPerMeter.map(
      (row) => [...row],
    ),
    conductance_siemens_per_meter:
      rlgcMatrices.dielectricLossFaradsPerMeter.map((row) =>
        row.map((loss) => loss * angularFrequency),
      ),
  }
}
