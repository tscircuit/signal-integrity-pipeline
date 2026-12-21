import type { Polygon } from "@flatten-js/core"
import { cju } from "@tscircuit/circuit-json-util"
import type { Copper, Scope } from "../model"
import { getSourcePortConnectivityMapFromCircuitJson } from "./connectivity"
import { getTraceMembers } from "./connectivity/get-trace-members"
import { sourceNetMembers } from "./connectivity/source-net-members"
import { getViaMembers } from "./copper/get-via-members"
import { getWireOutlines } from "./copper-geometry-contact-outlines"
import type { AssociatedVia } from "./copper-geometry-contacts-shared"
import { CHORD_TOLERANCE_MM } from "./copper-geometry-extraction-steps-shared"
import { findPadContactWire } from "./copper-geometry-pad-contact"
import { simplifyWires } from "./copper-geometry-simplify"
import { extractTraceWires } from "./copper-geometry-traces"
import type { CopperVia, TraceWire } from "./copper-geometry-types"
import { unionWires } from "./copper-geometry-union"
import type { CopperPoint } from "./geometry/types"
import { getPadOutlines } from "./get-pad-outlines"
import { getViaOutline } from "./get-via-outline"
import type { SourcePortId } from "./ids"
import { outlinesTouch } from "./outlines-touch"
import type { CircuitJson, LayerRef } from "./schema"

/** A confirmed route contact point reaching a PCB port on one copper layer. */
export interface PadRouteContact {
  readonly sourcePortId: SourcePortId
  readonly layer: LayerRef
  readonly point: Readonly<CopperPoint>
}

/** Resolve same-net, same-layer wire endpoints and via landings that touch each contacted pad. */
export function padRouteContacts({
  circuit,
  geometry,
  scope,
}: {
  circuit: CircuitJson
  geometry: Copper
  scope: Scope
}): PadRouteContact[] {
  const records = cju([...circuit])
  const wires: TraceWire[] = []
  for (const trace of records.pcb_trace.list()) {
    if (!scope.extractedPcbTraceIds.includes(trace.pcb_trace_id)) continue
    const extracted = extractTraceWires({
      circuit,
      trace,
      firstWireIndex: wires.length,
    })
    wires.push(...extracted.wires)
  }
  const simplified = simplifyWires({
    wires,
    toleranceMm: CHORD_TOLERANCE_MM,
  })
  const connectivity = getSourcePortConnectivityMapFromCircuitJson(circuit)
  const mergedWires = unionWires({
    chords: simplified.chords,
    db: records,
    connectivity,
  })
  const pads = getPadOutlines(records)
  const wireOutlines = getWireOutlines({
    mergedWires,
    chords: simplified.chords,
    copperScope: scope,
  })
  const traceMembers = new Map(
    records.source_trace
      .list()
      .map((trace) => [trace.source_trace_id, getTraceMembers(trace)]),
  )
  const vias = geometry.vias.flatMap((via): AssociatedVia[] => {
    const members = getViaMembers({ db: records, via, traceMembers })
    if (!members.length) return []
    return [{ via, members }]
  })
  const viaOutlines = new Map<CopperVia, Polygon | null>()
  const contacts: PadRouteContact[] = []
  for (const pad of pads) {
    const portPoint: CopperPoint = [pad.pcbPort.x, pad.pcbPort.y]
    if (
      !findPadContactWire({
        geometry,
        pcbPortId: pad.pcbPort.pcb_port_id,
        layer: pad.layer,
        point: portPoint,
      })
    )
      continue
    const netMembers = sourceNetMembers({
      connectivity,
      memberId: pad.pcbPort.source_port_id,
    })
    const compatibleWires = wireOutlines.filter(({ physicalWire }) =>
      traceMembers
        .get(physicalWire.sourceTraceId)
        ?.some((memberId) => netMembers.has(memberId)),
    )
    for (const wireOutline of compatibleWires) {
      const { modeledWire } = wireOutline
      if (pad.layer !== modeledWire.layer) continue
      if (
        wireOutline.startCap &&
        outlinesTouch({ first: wireOutline.startCap, second: pad.outline })
      ) {
        contacts.push({
          sourcePortId: pad.pcbPort.source_port_id,
          layer: pad.layer,
          point: modeledWire.startPoint,
        })
      }
      if (
        wireOutline.endCap &&
        outlinesTouch({ first: wireOutline.endCap, second: pad.outline })
      ) {
        contacts.push({
          sourcePortId: pad.pcbPort.source_port_id,
          layer: pad.layer,
          point: modeledWire.endPoint,
        })
      }
    }
    for (const { via, members } of vias) {
      if (
        !members.every((memberId) => netMembers.has(memberId)) ||
        !via.layers.includes(pad.layer)
      )
        continue
      let outline = viaOutlines.get(via)
      if (outline === undefined) {
        outline = getViaOutline(via) ?? null
        viaOutlines.set(via, outline)
      }
      if (!outline || !outlinesTouch({ first: pad.outline, second: outline }))
        continue
      const connected = compatibleWires.some(
        (wireOutline) =>
          via.layers.includes(wireOutline.modeledWire.layer) &&
          outlinesTouch({ first: wireOutline.outline, second: outline }),
      )
      if (!connected) continue
      contacts.push({
        sourcePortId: pad.pcbPort.source_port_id,
        layer: pad.layer,
        point: via.point,
      })
    }
  }
  return contacts
}
