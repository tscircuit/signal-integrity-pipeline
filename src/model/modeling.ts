import type { IbisCorner } from "@tscircuit/ibis-to-spice"
import type { SourcePort, SourceSimpleResistor } from "circuit-json"

/** Electrical declarations derived from the selected circuit and IBIS buffers. */
export interface Modeling {
  /** Bias envelope by signal pin from the effective pullup and pulldown references. */
  railRanges?: Readonly<
    Record<SourcePort["source_port_id"], { lowV: number; highV: number }>
  >
  parallelRailPins?: Readonly<
    Record<SourcePort["source_port_id"], readonly string[]>
  >
  ibisCorner: IbisCorner
  /** Ideal die bias, in volts, of each IBIS reference port whose net a declared source sets. */
  dieRailVoltages?: Readonly<Record<SourcePort["source_port_id"], number>>
  /** Physical DC sources identified during planning across IBIS references. */
  dcRailSourceIds?: readonly string[]
  /** Effective series feed and optional board-side shunt per identified DC rail, in SI units. */
  supplyImpedance?: {
    readonly resistanceOhms: number
    readonly inductanceH: number
    readonly capacitanceF?: number
    /** One caller-specified series RLC across each selected buffer's shared die rails. */
    readonly dieBypass?: readonly {
      readonly signal: NonNullable<Modeling["channelReference"]>
      readonly capacitanceF: number
      readonly resistanceOhms: number
      readonly inductanceH: number
    }[]
  }
  channelReference?:
    | {
        sourcePortId: SourcePort["source_port_id"]
        component?: never
        port?: never
      }
    | { sourcePortId?: never; component: string; port: string }
  supplies?: readonly {
    positive: NonNullable<Modeling["channelReference"]>
    negative: NonNullable<Modeling["channelReference"]>
    voltageV: number
  }[]
  passiveComponents?: readonly {
    sourceComponentId?: SourceSimpleResistor["source_component_id"]
    component?: string
  }[]
}
