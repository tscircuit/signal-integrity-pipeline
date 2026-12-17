import type {
  Point,
  SimulationPcbTraceCrossSection,
  SimulationPcbTraceCrossSectionDielectricLayer,
  SimulationPcbTraceCrossSectionMatrices,
} from "circuit-json"
import { getWirePoint } from "../board"
import type { CrossSection, Experiment, Rlgc } from "../model"

/** A trace cross-section record before the caller numbers its id. */
export type UnnumberedTraceCrossSection = Omit<
  SimulationPcbTraceCrossSection,
  "simulation_pcb_trace_cross_section_id"
>

/**
 * Describe one solved wire section from the center of one of its wires. Conductor x is measured from that
 * wire, keeping the solver's lateral sign; z is measured from the bottom face of the bottom copper layer.
 * A reference plane's z is the face nearer the signal copper, which is where the field solve places it.
 * The start and end are that wire's centerline at the section boundaries.
 */
export function traceCrossSection({
  simulationPcbTransientChannelSimulationId,
  section,
  crossSection,
  conductorIndex,
  boardBottomZMm,
  dielectricLayers,
  matrices,
}: {
  simulationPcbTransientChannelSimulationId: Experiment["id"]
  section: Rlgc["solvedWireSections"][number]
  crossSection: CrossSection
  conductorIndex: number
  boardBottomZMm: number
  dielectricLayers: SimulationPcbTraceCrossSectionDielectricLayer[]
  matrices: SimulationPcbTraceCrossSectionMatrices
}): UnnumberedTraceCrossSection {
  const wire = section.wires[conductorIndex]
  const ownXMm = crossSection.conductors[conductorIndex].xMm
  const [start, end] = [section.startMm, section.endMm].map(
    (positionMm): Point => {
      const [x, y] = getWirePoint({ wire, positionMm })
      return { x, y }
    },
  )
  return {
    type: "simulation_pcb_trace_cross_section",
    simulation_pcb_transient_channel_simulation_id:
      simulationPcbTransientChannelSimulationId,
    pcb_trace_id: wire.pcbTraceId,
    layer: wire.layer,
    start,
    end,
    conductors: crossSection.conductors.map((conductor) => ({
      pcb_trace_id: section.wires[Number(conductor.conductorId)].pcbTraceId,
      x: conductor.xMm - ownXMm,
      z: conductor.zMm - boardBottomZMm,
      width: conductor.widthMm,
      thickness: conductor.thicknessMm,
    })),
    reference_planes: section.references.map((reference) => ({
      layer: reference.layer,
      z: reference.surfaceZMm - boardBottomZMm,
    })),
    dielectric_layers: dielectricLayers,
    matrices: [matrices],
  }
}
