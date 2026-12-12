import type { Copper } from "./copper"
import type { Dielectric } from "./dielectric"

/** Solved line sections, their per-unit-length matrices and the coupling and material decisions. */
export interface Rlgc {
  readonly solvedWireSections: readonly (Copper["sections"][number] &
    Rlgc["crossSectionSolutions"][number] & {
      readonly wireSectionIndex: number
    })[]
  readonly crossSectionSolutions: readonly {
    readonly crossSectionKey: string
    readonly rlgcMatrices: {
      readonly conductorIds: readonly string[]
      readonly capacitanceFaradsPerMeter: readonly (readonly number[])[]
      readonly vacuumCapacitanceFaradsPerMeter: readonly (readonly number[])[]
      readonly externalInductanceHenriesPerMeter: readonly (readonly number[])[]
      /** Multiply by 2πf to get conductance in siemens per meter at frequency f in hertz. */
      readonly dielectricLossFaradsPerMeter: readonly (readonly number[])[]
      /** Ohm/m at DC; infinite reference planes have zero DC resistance. */
      readonly dcResistanceOhmsPerMeter: readonly (readonly number[])[]
      /** High-frequency Wheeler resistance divided by sqrt(f in Hz), in ohm/m/sqrt(Hz). */
      readonly totalSkinResistanceOhmsPerMeterPerSqrtHz: readonly (readonly number[])[]
      /** Skin coefficient from the conductor walls with the reference planes held fixed. */
      readonly conductorSkinResistanceOhmsPerMeterPerSqrtHz: readonly (readonly number[])[]
      readonly diagnostics: {
        readonly panelCount: number
        readonly reciprocityResidual: number
        readonly recessionMm: number
      }
    }
  }[]
  readonly pairCouplings: readonly {
    readonly wireSectionIndex: number
    readonly wireIndices: readonly [number, number]
    readonly normalizedMutualCapacitance: number
    readonly normalizedMutualInductance: number
    readonly isCoupled: boolean
  }[]
  readonly foilConductivitySm?: number
  readonly materials: Dielectric
  readonly maskThicknessSource: "explicit" | "stackup" | "assumed"
  readonly panelsPerEdge: number
  readonly warnings: readonly string[]
}
