import { snapshot } from "../kernel"
import type { Capture, Deck } from "../model"
import type { SpiceProbeRow } from "../observation"

/** Capture the adaptive timestamps and voltage column corresponding to each declared probe. */
export function completedCapture({
  compiled,
  rows,
}: {
  compiled: Deck
  rows: SpiceProbeRow[]
}): Capture {
  return snapshot<Capture>({
    kind: "completed",
    qualification: "candidate-unqualified",
    timestampsSeconds: rows.map((row) => row[0]),
    probes: compiled.probes.map((probe, i) => ({
      name: probe.name,
      sourcePortId: probe.signalSourceId,
      voltageLevels: rows.map((row) => row[i + 1]),
    })),
  })
}
