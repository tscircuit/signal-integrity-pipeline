import type {
  IbisBuffer,
  IbisComponent,
  IbisCorner,
  IbisPackagePin,
} from "@tscircuit/ibis-to-spice"
import type { SimulationIbisModel, SourcePortId } from "../board"
import type { InspectedIbisSource } from "./inspected-ibis-source"
import type { ReferencePorts } from "./reference-ports"

/** The selected IBIS model, pin binding and rails for one source port. */
export type InspectedPin = {
  corner?: IbisCorner
  /** Circuit JSON source port bound to this pin. */
  port: SourcePortId
  /** Physical pin name in the IBIS component. */
  pin: IbisPackagePin["name"]
  /** Circuit JSON model declaration for the chip. */
  model: Omit<
    Readonly<SimulationIbisModel>,
    "ibis_pin_name_to_source_port_id"
  > & {
    readonly ibis_pin_name_to_source_port_id: Readonly<
      SimulationIbisModel["ibis_pin_name_to_source_port_id"]
    >
  }
  /** Parsed IBIS component that owns the physical pin. */
  component: IbisComponent
  ibisSource: InspectedIbisSource
  /** Selected IBIS buffer model for the physical pin. */
  buffer: IbisBuffer
  /** Source ports of the separate IBIS reference rails. */
  references: ReferencePorts
}
