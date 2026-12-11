import type { Polygon } from "@flatten-js/core"
import type { cju } from "@tscircuit/circuit-json-util"
import type { Copper, Scope } from "../model"
import type { ConnectivityMap } from "./connectivity"
import { getTraceMembers } from "./connectivity/get-trace-members"
import { sourceNetMembers } from "./connectivity/source-net-members"
import { getViaMembers } from "./copper/get-via-members"
import { getWireOutlines } from "./copper-geometry-contact-outlines"
import type { AssociatedVia } from "./copper-geometry-contacts-shared"
import type { WireChord } from "./copper-geometry-simplify"
import type { CopperVia, PadContact } from "./copper-geometry-types"
import type { UnionedWire } from "./copper-geometry-union"
import { findPadWire } from "./find-pad-wire"
import { getPadOutlines } from "./get-pad-outlines"
import { outlinesTouch } from "./outlines-touch"

/** Physical pad contacts and modeled wires with their endpoint flags. */
type PadContacts = Pick<Copper, "wires" | "padContacts">

/** Resolve the pads on the same nets as modeled wires and mark their ends. */
export function resolvePadContacts({
  db,
  connectivity,
  chords,
  mergedWires,
  vias,
  copperScope,
}: {
  db: ReturnType<typeof cju>
  connectivity: ConnectivityMap
  chords: WireChord[]
  mergedWires: UnionedWire[]
  vias: CopperVia[]
  copperScope: Scope
}): PadContacts {
  const pads = getPadOutlines(db)
  const wireOutlines = getWireOutlines({ mergedWires, chords, copperScope })
  const traceMembers = new Map(
    db.source_trace
      .list()
      .map((trace) => [trace.source_trace_id, getTraceMembers(trace)]),
  )
  const associatedVias = vias.flatMap((via): AssociatedVia[] => {
    const members = getViaMembers({ db, via, traceMembers })
    if (!members.length) return []
    return [{ via, members }]
  })
  const viaOutlines = new Map<CopperVia, Polygon | null>()
  const padContacts: PadContact[] = []
  const startContactWireIndices = new Set<number>()
  const endContactWireIndices = new Set<number>()
  for (const pad of pads) {
    const netMembers = sourceNetMembers({
      connectivity,
      memberId: pad.pcbPort.source_port_id,
    })
    const compatibleWires = wireOutlines.filter(({ physicalWire }) =>
      traceMembers
        .get(physicalWire.sourceTraceId)
        ?.some((memberId) => netMembers.has(memberId)),
    )
    for (const { modeledWire, startCap, endCap } of compatibleWires) {
      if (pad.layer !== modeledWire.layer) continue
      if (startCap && outlinesTouch({ first: startCap, second: pad.outline }))
        startContactWireIndices.add(modeledWire.wireIndex)
      if (endCap && outlinesTouch({ first: endCap, second: pad.outline }))
        endContactWireIndices.add(modeledWire.wireIndex)
    }
    const wire = findPadWire({
      pad,
      wireOutlines: compatibleWires,
      vias: associatedVias,
      viaOutlines,
      netMembers,
    })
    if (wire)
      padContacts.push({
        pcbPortId: pad.pcbPort.pcb_port_id,
        point: [pad.pcbPort.x, pad.pcbPort.y],
        layer: pad.layer,
        wireIndex: wire.wireIndex,
      })
  }
  return {
    padContacts,
    wires: mergedWires.map(({ wire }) => ({
      ...wire,
      startTouchesPad: startContactWireIndices.has(wire.wireIndex),
      endTouchesPad: endContactWireIndices.has(wire.wireIndex),
    })),
  }
}
