import type { CrossSection, Experiment } from "../model"
import { crossSectionDielectricLayers } from "./cross-section-dielectric-layers"
import { crossSectionMatrices } from "./cross-section-matrices"
import {
  traceCrossSection,
  type UnnumberedTraceCrossSection,
} from "./trace-cross-section"

/**
 * One record per wire of every solved wire section, so each trace sees the section from its own center.
 * Matrices are evaluated at the laminate's declared permittivity frequency, the frequency at which the
 * solved capacitance and dielectric loss are defined.
 */
export function traceCrossSections({
  experiment,
}: {
  experiment: Experiment
}): UnnumberedTraceCrossSection[] {
  const { id, copper, rlgc } = experiment
  if (!copper) throw new Error(`Experiment ${id} is missing copper`)
  if (!rlgc) throw new Error(`Experiment ${id} is missing RLGC matrices`)
  const { stackup } = copper
  const boardBottomZMm = Math.min(
    ...stackup.copperLayers.map((layer) => layer.zMinMm),
  )
  const frequencyHz = rlgc.materials.permittivityFrequencyHz
  return rlgc.solvedWireSections.flatMap((section) => {
    // The key is the exact solved cross-section, serialized by TransmissionLineRlgcSolver.
    const crossSection: CrossSection = JSON.parse(section.crossSectionKey)
    const dielectricLayers = crossSectionDielectricLayers({
      crossSection,
      dielectrics: stackup.dielectrics,
      boardBottomZMm,
    })
    const matrices = crossSectionMatrices({
      rlgcMatrices: section.rlgcMatrices,
      frequencyHz,
    })
    return section.wires.map((_, conductorIndex) =>
      traceCrossSection({
        simulationPcbTransientChannelSimulationId: id,
        section,
        crossSection,
        conductorIndex,
        boardBottomZMm,
        dielectricLayers,
        matrices,
      }),
    )
  })
}
