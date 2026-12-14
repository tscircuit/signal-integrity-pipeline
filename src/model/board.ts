import type { CircuitJson, PcbVia, SourcePort } from "circuit-json"
import type { Dielectric } from "./dielectric"
import type { Experiment } from "./experiment"
import type { Modeling } from "./modeling"

/** The circuit board, its IBIS assets and the transient runs declared on it. */
export interface Board {
  readonly circuitJson: CircuitJson
  readonly ibisSources: Readonly<Record<string, Uint8Array | string>>
  /** Maximum absolute IBIS switching-coefficient interpolation error. Defaults to 0.001. Use 0 to retain all knots. */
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
  readonly ibisCorner?: Modeling["ibisCorner"]
  readonly supplyImpedance?: Modeling["supplyImpedance"]
  /** Equivalent outer diameters for spans with no measured circular opening, keyed by pcb_via_id. */
  readonly viaCoaxDiameterMm?: Readonly<
    Record<
      PcbVia["pcb_via_id"],
      Readonly<{ barrel?: number; bottomStub?: number; topStub?: number }>
    >
  >
  readonly materials?: Partial<Dielectric>
  readonly experiments?: readonly Experiment[]
}
