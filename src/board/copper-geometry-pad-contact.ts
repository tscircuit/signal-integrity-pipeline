import type { Copper } from "../model"
import { arePointsCoincident } from "./are-points-coincident"
import type { TraceWire } from "./copper-geometry-types"
import type { CopperPoint } from "./geometry/types"
import type { PcbPortId } from "./ids"
import type { LayerRef } from "./schema"

/** Locate the wire a physical PCB pad contacts, including a via on that pad. */
export function findPadContactWire({
  geometry,
  layer,
  point,
  pcbPortId,
}: {
  geometry: Copper
  layer: LayerRef
  point: Readonly<CopperPoint>
  pcbPortId?: PcbPortId
}): TraceWire | undefined {
  const contact = geometry.padContacts.find(
    (contact) =>
      contact.layer === layer &&
      (pcbPortId === undefined || pcbPortId === contact.pcbPortId) &&
      arePointsCoincident({ first: contact.point, second: point }),
  )
  if (!contact) return undefined
  const wire = geometry.wires[contact.wireIndex]
  return wire
}

export { CONTACT_TOLERANCE_MM } from "./contact-tolerance"
