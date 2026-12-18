import {
  endpointPorts,
  type SimulationPcbDriverReceiverChannel,
  type SourcePortId,
} from "../board"
import type { InspectedPin } from "../buffers"
import { fail } from "./diagnostics"

/** Check that each differential pair belongs to one chip and is not swapped relative to the model's [Diff Pin]. */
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
    // Legs that [Diff Pin] does not list, such as two single-ended outputs, are a valid pair.
    const swapped = p.component.differentialPins.some(
      (pair) => pair.pin === n.pin && pair.invertedPin === p.pin,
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
    if (swapped) {
      fail(
        "ibis_mapping",
        `${label}: differential pin order disagrees with IBIS [Diff_pin]; swap p and n.`,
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
