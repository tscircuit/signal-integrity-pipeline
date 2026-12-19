import type {
  SimulationPcbTraceCrossSection,
  SimulationSignalWaveformResult,
} from "circuit-json"
import type { Experiment } from "../model"
import { reportedExperiments } from "./reported-experiments"
import { signalWaveformResults } from "./signal-waveform-results"
import { traceCrossSections } from "./trace-cross-sections"

/** A Circuit JSON record that reports what a completed routed channel simulation measured or solved. */
export type SimulationResultRecord =
  | SimulationSignalWaveformResult
  | SimulationPcbTraceCrossSection

/**
 * Report completed experiments as Circuit JSON result records: probe waveforms first, then the solved
 * trace cross-sections. Pass `solver.experimentsAfter("ChannelTransientAnalysisSolver")`. With resolution
 * trials only the base run of each channel simulation is reported. Record ids are numbered in output order.
 */
export function simulationResultRecords({
  experiments,
}: {
  experiments: readonly Experiment[]
}): SimulationResultRecord[] {
  const reported = reportedExperiments({ experiments })
  const waveforms = reported
    .flatMap((experiment) => signalWaveformResults({ experiment }))
    .map(
      (waveform, i): SimulationSignalWaveformResult => ({
        ...waveform,
        simulation_signal_waveform_result_id: `simulation_signal_waveform_result_${i}`,
      }),
    )
  const crossSections = reported
    .flatMap((experiment) => traceCrossSections({ experiment }))
    .map(
      (crossSection, i): SimulationPcbTraceCrossSection => ({
        ...crossSection,
        simulation_pcb_trace_cross_section_id: `simulation_pcb_trace_cross_section_${i}`,
      }),
    )
  return [...waveforms, ...crossSections]
}
