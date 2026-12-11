import type { PcbComponent, PcbPort } from "circuit-json"

/** Circuit lookups and drawing scale shared by all component outlines. */
interface PortOutlineContext {
  pcbPorts: ReadonlyMap<PcbPort["source_port_id"], PcbPort>
  components: ReadonlyMap<
    PcbComponent["pcb_component_id"],
    Readonly<PcbComponent>
  >
  unit: number
}

export type { PortOutlineContext }
