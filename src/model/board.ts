import type { CircuitJson, PcbVia, SourcePort } from "circuit-json"
import type { Experiment } from "./experiment"
import type { Modeling } from "./modeling"

/** The circuit board, its IBIS assets and the transient runs declared on it. */
export interface Board {
  readonly circuitJson: CircuitJson
  readonly ibisSources: Readonly<Record<string, Uint8Array | string>>
  /** Maximum absolute IBIS switching-coefficient interpolation error. Omit or set to zero to retain all knots. */
  readonly ibisSwitchingCoefficientTolerance?: number
  /** Use refined for a denser mesh, smaller time steps and tighter ngspice tolerances. */
  readonly accuracy?:
    | "standard"
    | "refined"
    | Readonly<{
        mode: "checked"
        /** Permitted voltage spread between numerical trials in volts. */
        voltageV: number
        /** Permitted timing change between numerical trials in seconds. */
        timeSeconds: number
      }>
  readonly nearbyGapMm?: number
  readonly captureDrivers?: boolean
  readonly disabledAggressorPorts?: readonly SourcePort["source_port_id"][]
  readonly ibisCorner: NonNullable<Modeling["ibisCorner"]>
  readonly supplyImpedance: "ideal" | NonNullable<Modeling["supplyImpedance"]>
  /** Opt into displaced-plane estimates across gaps shorter than this distance. Omit for direct coverage only. */
  readonly referenceEdgeLimitMm?: number
  /** Equivalent outer diameters for spans with no measured circular opening, keyed by pcb_via_id. */
  readonly viaCoaxDiameterMm?: Readonly<
    Record<
      PcbVia["pcb_via_id"],
      Readonly<{ barrel?: number; bottomStub?: number; topStub?: number }>
    >
  >
  /** Loop inductances in henries of a signal barrel and its return transfer, keyed by pcb_via_id, for references the solver cannot join. */
  readonly referenceTransferInductanceH?: Readonly<
    Record<PcbVia["pcb_via_id"], number>
  >
  readonly experiments?: readonly Experiment[]
}
