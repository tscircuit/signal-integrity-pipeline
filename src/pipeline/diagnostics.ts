import { type DiagnosticInit, diagnostics } from "../kernel"

const raise = diagnostics("pipeline", [
  "channel_driver_terminal_missing",
  "channel_fanout",
  "channel_net",
  "channel_receiver_terminal_missing",
  "channel_model",
  "ibis_capability_unsupported",
  "ibis_mapping",
  "ibis_model_choice",
  "ibis_state",
  "simulation_duration",
  "simulation_id",
  "simulation_reference",
  "simulation_scope",
  "simulation_start",
  "simulation_timing",
  "stackup",
  "stimulus_coverage",
  "stimulus_missing",
  "stimulus_pattern",
  "supply_missing",
  "supply_reference",
  "supply_short",
] as const)

/** Keep control-flow narrowing at every planning rejection. */
export function fail(
  code: Parameters<typeof raise>[0],
  text: string,
  init?: DiagnosticInit,
): never {
  return raise(code, text, init)
}
