import type { IbisCorner } from "@tscircuit/ibis-to-spice"
import type { SourcePort, SourceSimpleResistor } from "circuit-json"

/** Electrical declarations derived from the selected circuit and IBIS buffers. */
export interface Modeling {
  ibisCorner?: IbisCorner
  /** Effective series feed and optional board-side shunt per retained voltage source, in SI units. */
  supplyImpedance?: {
    readonly resistanceOhms: number
    readonly inductanceH: number
    readonly capacitanceF?: number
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
