import { type DriverPattern, isQuiet, type SourcePortId } from "../board"
import type { Control } from "../model"
import { MILLISECONDS_PER_SECOND } from "./milliseconds-per-second"

/** Lower a bit pattern to the converter's stimulus for one physical port. */
export function driverStimulus({
  name,
  signal,
  port,
  bits,
  inverted,
}: {
  name: string
  signal: DriverPattern
  port: SourcePortId
  bits: string
  inverted: boolean
}): Control["stimuli"][number] {
  let initialState: 0 | 1 = 0
  if (bits[0] === "1") initialState = 1
  let startTimeMs = signal.offset_ms
  if (isQuiet(signal)) startTimeMs = 0
  return {
    name,
    source_port_id: port,
    bit_duration_ms: MILLISECONDS_PER_SECOND / signal.bit_rate_bps,
    start_time_ms: startTimeMs,
    initial_state: initialState,
    inverted,
    transmission_pattern: { transmission_type: "bits", bits, repeat: true },
  }
}
