import type { PcbTrace } from "circuit-json"
import { readCopperVia } from "./copper/read-copper-via"
import type { CopperVia, TraceWire } from "./copper-geometry-types"
import { extractWire } from "./extract-wire"
import { resolveTraceRoute } from "./geometry/ports"
import type { CircuitJson } from "./schema"

/** The planar conductors and vias present in a single trace. */
interface TraceWires {
  wires: TraceWire[]
  vias: CopperVia[]
}

/** Read each pair in routing order and read via positions for pad contact. */
export function extractTraceWires({
  circuit,
  trace,
  firstWireIndex,
}: {
  circuit: CircuitJson
  trace: PcbTrace
  firstWireIndex: number
}): TraceWires {
  const { pcb_trace_id: pcbTraceId, source_trace_id: sourceTraceId } = trace
  if (sourceTraceId === undefined)
    throw new Error(`${pcbTraceId}: missing source trace`)

  const wires: TraceWire[] = []
  const vias: CopperVia[] = []
  const { route, pcbViasByRouteIndex } = resolveTraceRoute({ circuit, trace })
  for (const [index, end] of route.entries()) {
    if (end.route_type === "via") {
      const physicalVia = pcbViasByRouteIndex.get(index)
      if (physicalVia) vias.push(readCopperVia(physicalVia))
      else {
        const { outer_diameter = 0 } = end
        vias.push({
          pcbTraceId,
          sourceTraceId,
          point: [end.x, end.y],
          layers: [end.from_layer, end.to_layer],
          outerDiameterMm: outer_diameter,
          holeDiameterMm: end.hole_diameter,
        })
      }
    }
    if (index === 0) continue
    const wire = extractWire({
      start: route[index - 1],
      end,
      pcbTraceId,
      sourceTraceId,
      wireIndex: firstWireIndex + wires.length,
    })
    if (wire) wires.push(wire)
  }
  return { vias, wires }
}
