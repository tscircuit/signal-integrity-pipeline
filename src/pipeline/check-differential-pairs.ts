import {
  endpointPorts,
  type SimulationPcbDriverReceiverChannel,
  type SourcePortId,
} from "../board"
import type { InspectedPin } from "../buffers"
import { fail } from "./diagnostics"

/** Check that each differential pair belongs to one chip and follows the model's pin order. */
export function checkDifferentialPairs({
  signal,
  pins,
}: {
  signal: SimulationPcbDriverReceiverChannel
  pins: Map<SourcePortId, InspectedPin>
}): void {
  const label = `Signal "${signal.name}"`
  for (const endpoint of [signal.driver, ...signal.receivers]) {
    const [p, n] = endpointPorts(endpoint).map((port) => pins.get(port)!)
    const pair = p.component.differentialPins.find(
      (pair) => pair.pin === p.pin && pair.invertedPin === n.pin,
    )
    if (p.model.source_component_id !== n.model.source_component_id) {
      fail(
        "ibis_mapping",
        `${label}: both differential legs must belong to the same chip.`,
        {
          subjects: [
            { kind: "record", id: p.port },
            { kind: "record", id: n.port },
          ],
        },
      )
    }
    if (!pair) {
      const mismatch = `${label}: differential pin order disagrees with IBIS [Diff_pin];`
      fail(
        "ibis_mapping",
        `${mismatch} swap p and n or repair the model mapping.`,
        {
          subjects: [
            { kind: "record", id: p.port },
            { kind: "record", id: n.port },
          ],
        },
      )
    }
    // The vendor's model Polarity is already applied by the converter.
  }
}
