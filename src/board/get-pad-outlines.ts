import {
  type cju,
  getPlatedHolePolygon,
  getSmtPadPolygon,
} from "@tscircuit/circuit-json-util"
import type { PadOutline } from "./copper-geometry-contacts-shared"

/** Read physical pads and plated holes connected to PCB ports. */
export function getPadOutlines(db: ReturnType<typeof cju>): PadOutline[] {
  const smtPads = db.pcb_smtpad.list().flatMap((pad): PadOutline[] => {
    if (pad.pcb_port_id === undefined) return []
    const pcbPort = db.pcb_port.get(pad.pcb_port_id)
    if (!pcbPort) return []
    return [{ pcbPort, layer: pad.layer, outline: getSmtPadPolygon(pad) }]
  })
  const platedHoles = db.pcb_plated_hole
    .list()
    .flatMap((hole): PadOutline[] => {
      if (hole.pcb_port_id === undefined) return []
      const pcbPort = db.pcb_port.get(hole.pcb_port_id)
      if (!pcbPort) return []
      let rotationDegrees: number | undefined
      if (hole.pcb_component_id !== undefined)
        rotationDegrees = db.pcb_component.get(hole.pcb_component_id)?.rotation
      const outline = getPlatedHolePolygon(hole, rotationDegrees)
      return hole.layers.map((layer) => ({ pcbPort, layer, outline }))
    })
  return [...smtPads, ...platedHoles]
}
