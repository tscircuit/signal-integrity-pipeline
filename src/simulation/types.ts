import type { Control, Probe } from "../model"
// Declaration and plan shapes the routed bindings and deck consume.

import type { SourcePort } from "circuit-json"
import type {
  SimulationExperiment,
  SimulationIbisModel,
  SourceNetId,
  SourcePortId,
} from "../board"

/** A SPICE node name in the generated circuit. */
export type SpiceNodeName = string

/** SPICE node names indexed by source port or net id. */
type CircuitNodeNames = Readonly<
  Record<SourcePortId | SourceNetId, SpiceNodeName>
>

/** The SPICE node lookup and mapping for an experiment's source connectivity. */
export interface CircuitNodes {
  node(id: SourcePortId | SourceNetId): SpiceNodeName
  groundSourcePortId: SourcePortId
  mapping: CircuitNodeNames
}
export type PipelineIbisModel = Readonly<SimulationIbisModel> & {
  pipelineId: string
}
/** Electrical nodes and validated native declarations in Circuit JSON order. */
export interface Declarations {
  models: PipelineIbisModel[]
  nodes: CircuitNodes
  experiments: (Control & {
    id: SimulationExperiment["simulation_experiment_id"]
    durationSeconds: number
    startTimeSeconds: number
    maxStepSeconds: number
    probes: Probe[]
    models: PipelineIbisModel[]
  })[]
  ports: ReadonlyMap<SourcePortId, SourcePort>
}

/** Deck lines and electrical node evidence for the modeled voltage sources and passives. */
export interface ElectricalSources {
  lines: string[]
  activeNodes: Set<string>
  grounded: Set<string>
  sourceBindings: Array<{
    hasFeed: boolean
    name: string
    positive: SourcePortId | SourceNetId
    negative: SourcePortId | SourceNetId
    positiveNode: string
    negativeNode: string
  }>
  scope: {
    voltageSources: number
    passiveComponents: number
    unselectedBoardComponents: string
  }
}
