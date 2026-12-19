import { test } from "bun:test"
import assert from "node:assert/strict"
import {
  type SimulationPcbDriverReceiverChannel,
  simulation_signal_waveform_result,
} from "circuit-json"
import { simulationResultRecords } from "../../../src/pipeline"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("each declared channel probe becomes one waveform result in milliseconds from zero", async () => {
  const { root } = await routedVisualFixture()
  const experiments = root.experimentsAfter("ChannelTransientAnalysisSolver")
  const records = simulationResultRecords({ experiments })
  const waveforms = records.filter(
    (record) => record.type === "simulation_signal_waveform_result",
  )
  assert.equal(records.length, 5, "three waveforms and two cross-sections")
  const [experiment] = experiments
  const channels = experiment.circuitJson.filter(
    (record): record is SimulationPcbDriverReceiverChannel =>
      record.type === "simulation_pcb_driver_receiver_channel",
  )
  const channelIds = Object.fromEntries(
    channels.map((channel) => [
      channel.name,
      channel.simulation_pcb_driver_receiver_channel_id,
    ]),
  )
  // DATA is probed at its receiver; VICTIM at its receiver and its quiet driver. Die and rail probes are skipped.
  assert.deepEqual(
    waveforms.map(
      (waveform) => waveform.simulation_pcb_driver_receiver_channel_id,
    ),
    [channelIds.DATA, channelIds.VICTIM, channelIds.VICTIM],
  )
  const capture = experiment.capture!
  for (const waveform of waveforms) {
    assert.deepEqual(
      simulation_signal_waveform_result.parse(waveform),
      waveform,
    )
    assert.equal(waveform.timestamps_ms[0], 0)
    assert.equal(
      waveform.timestamps_ms.length,
      capture.timestampsSeconds.length,
    )
    assert.ok(
      Math.abs(waveform.timestamps_ms.at(-1)! - 4e-6) < 1e-18,
      "4 ns capture in milliseconds",
    )
    const channel = channels.find(
      (candidate) =>
        candidate.simulation_pcb_driver_receiver_channel_id ===
        waveform.simulation_pcb_driver_receiver_channel_id,
    )!
    const endpointPortIds = [channel.driver, ...channel.receivers].map(
      (endpoint) => "source_port_id" in endpoint && endpoint.source_port_id,
    )
    assert.ok(endpointPortIds.includes(waveform.source_port_id))
    const probe = capture.probes.find(
      (candidate) => candidate.sourcePortId === waveform.source_port_id,
    )!
    assert.deepEqual(waveform.voltage_levels, probe.voltageLevels)
  }
}, 120000)
