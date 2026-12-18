import type {
  CircuitJson,
  SimulationPcbTransientChannelSimulation,
  SourcePort,
} from "circuit-json"
import type { Board } from "./board"
import type { Capture } from "./capture"
import type { Channel } from "./channel"
import type { Contact } from "./contact"
import type { Control } from "./control"
import type { Copper } from "./copper"
import type { Deck } from "./deck"
import type { Dielectric } from "./dielectric"
import type { Modeling } from "./modeling"
import type { Netlist } from "./netlist"
import type { Rlgc } from "./rlgc"
import type { Scope } from "./scope"

/** One transient run lowered from the board's channel simulation declarations. */
export interface Experiment {
  readonly id: SimulationPcbTransientChannelSimulation["simulation_pcb_transient_channel_simulation_id"]
  readonly name: string
  readonly circuitJson: readonly CircuitJson[number][]
  readonly scope: Scope
  readonly requiredSourcePortIds: readonly SourcePort["source_port_id"][]
  readonly receiverPaths: readonly Channel[]
  readonly traceContacts: readonly Contact[]
  readonly modeling: Modeling
  readonly controls: Readonly<Record<string, Control>>
  readonly timing: {
    readonly fastestEdgeSeconds: number
    readonly refinement: number
    readonly panels?: number
    readonly currentToleranceA?: number
    readonly cellsPerRise?: number
    readonly durationSeconds?: number
    readonly startTimeSeconds?: number
    readonly maxStepSeconds?: number
  }
  readonly warnings: readonly string[]
  readonly artifactPrefix: string
  readonly ibisSources: Board["ibisSources"]
  readonly ibisSwitchingCoefficientTolerance?: number
  readonly referenceEdgeLimitMm?: number
  readonly viaCoaxDiameterMm?: Board["viaCoaxDiameterMm"]
  readonly referenceTransferInductanceH?: Board["referenceTransferInductanceH"]
  readonly materials: Dielectric
  readonly panelsPerEdge?: number
  readonly copper?: Copper
  readonly rlgc?: Rlgc
  readonly netlist?: Netlist
  readonly deck?: Deck
  readonly capture?: Capture
}
