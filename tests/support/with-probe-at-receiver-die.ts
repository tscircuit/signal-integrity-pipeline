import type { CircuitJson } from "circuit-json"

/** Ask every channel simulation to record its receivers at their die. */
export function withProbeAtReceiverDie({
  circuitJson,
}: {
  circuitJson: CircuitJson
}): CircuitJson {
  return circuitJson.map((record) => {
    if (record.type !== "simulation_pcb_transient_channel_simulation")
      return record
    return { ...record, probe_at_receiver_die: true }
  })
}
