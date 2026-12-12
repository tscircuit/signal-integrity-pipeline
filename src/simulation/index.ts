/**
 * simulation — experiments as declared on the board, the routed deck, and running it in ngspice.
 * Owns: Experiment declarations from simulation_* records (timing, probes, stimuli, pin
 * states), electrical node mapping + ideal sources/passives, the converter run definition per
 * model, the channel netlist (ChannelNetlistSolver), the routed ladder/network deck
 * (ChannelNetworkAssemblySolver), and the live transient (ChannelTransientAnalysisSolver).
 * Artifacts: electrical-node-map.json, simulation.cir, evidence.json and the transient capture.
 * Imports: kernel, solver, board, extraction, observation, buffers.
 */

export { branchSaves } from "./branch-saves"
export { ChannelNetlistSolver } from "./channel-netlist"
export {
  ChannelNetworkAssemblySolver,
  standardSpiceOptions,
} from "./channel-network-assembly"
export { ChannelTransientAnalysisSolver } from "./channel-transient-analysis"
export { buildConnectionGraph } from "./connections/build-connection-graph"
export { findConnectionPath } from "./connections/find-connection-path"
/** @internal */
export { findReceiverPath } from "./connections/find-receiver-path"
/** @internal */
export { numberCircuitNodes } from "./connections/number-circuit-nodes"
/** @internal */
export type { ReceiverGraphs } from "./connections/receiver-graphs"
/** @internal */
export { validateRoutedNodes } from "./connections/validate-routed-nodes"
export { generalDeclarations } from "./declarations"
export { electricalSources } from "./netlist"
export { modelRunDefinition } from "./netlist/model-run-definition"
export { namespaceSpice } from "./netlist/namespace-spice"
export { voltageSourceTerminals } from "./netlist/voltage-source-terminals"
/** @internal */
export { buildReceiverGraphs } from "./receiver-paths"
export { type RouteLadder, routeLadder } from "./route-ladder"
export { routeOblique } from "./route-oblique"
export { type RouteTransitions, routeTransitions } from "./route-transitions"
export { routedControl } from "./routed-control"
/** @internal */
export { circuitNodes } from "./routed-nodes"
/** @internal */
export { collectSignalRailIds, type SignalRailIds } from "./signal-rails"
export { transmittedBits } from "./stimulus"
export { barrelCapacitance } from "./transitions/barrel-capacitance"
export { barrelInductance } from "./transitions/barrel-inductance"
export { terminalInductance } from "./transitions/terminal-inductance"
export type {
  CircuitNodes,
  Declarations,
  ElectricalSources,
  PipelineIbisModel,
} from "./types"

export {
  type ReceiverThreshold,
  receiverThreshold,
} from "./waveform/receiver-threshold"
export { roundStep } from "./waveform/round-step"
export { roundTicks } from "./waveform/round-ticks"
export {
  routeWaveformDrawing,
  type WaveformProbe,
  type WaveformState,
} from "./waveform-visual"
