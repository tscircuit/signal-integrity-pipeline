import type { SimulationSignalWaveformResult } from "circuit-json"
import type { Experiment } from "../model"
import { channelIdsByPort } from "./channel-ids-by-port"
import { MILLISECONDS_PER_SECOND } from "./milliseconds-per-second"

/** A waveform result before the caller numbers its id. */
export type UnnumberedSignalWaveformResult = Omit<
  SimulationSignalWaveformResult,
  "simulation_signal_waveform_result_id"
>

/**
 * One waveform per declared voltage probe on a channel's driver or receiver port. Probes the pipeline adds
 * itself (die, rail, supply and split differential legs) are not declared in the experiment's Circuit JSON
 * and are skipped. A differential probe reports P minus N under its P port.
 */
export function signalWaveformResults({
  experiment,
}: {
  experiment: Experiment
}): UnnumberedSignalWaveformResult[] {
  const { id, deck, capture, circuitJson } = experiment
  if (!deck) throw new Error(`Experiment ${id} is missing deck`)
  if (!capture) throw new Error(`Experiment ${id} is missing capture`)
  const channelIds = channelIdsByPort({ circuitJson })
  const declaredProbeIds = new Set(
    circuitJson.flatMap((record) => {
      if (record.type !== "simulation_voltage_probe") return []
      return [record.simulation_voltage_probe_id]
    }),
  )
  const timestampsMs = capture.timestampsSeconds.map(
    (seconds) => seconds * MILLISECONDS_PER_SECOND,
  )
  const results: UnnumberedSignalWaveformResult[] = []
  for (const [i, waveform] of capture.probes.entries()) {
    if (!declaredProbeIds.has(deck.probes[i].simulationVoltageProbeId)) continue
    const channelId = channelIds.get(waveform.sourcePortId)
    if (channelId === undefined) continue
    results.push({
      type: "simulation_signal_waveform_result",
      simulation_pcb_driver_receiver_channel_id: channelId,
      source_port_id: waveform.sourcePortId,
      timestamps_ms: [...timestampsMs],
      voltage_levels: [...waveform.voltageLevels],
    })
  }
  return results
}
