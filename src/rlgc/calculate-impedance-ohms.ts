import type { RlgcMatrices } from "./cross-section"

/** Characteristic impedance of conductor `i` from its self terms. */
export function calculateImpedanceOhms({
  line,
  i,
}: {
  line: RlgcMatrices
  i: number
}): number {
  return Math.sqrt(
    line.externalInductanceHenriesPerMeter[i][i] /
      line.capacitanceFaradsPerMeter[i][i],
  )
}
