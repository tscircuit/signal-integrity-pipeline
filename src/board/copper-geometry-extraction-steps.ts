import { cju } from "@tscircuit/circuit-json-util"
import type { Copper } from "../model"
import type { CopperGeometryExtractionOptions } from "./copper-geometry-extraction-options"
import { extractTraceWires } from "./copper-geometry-traces"
import type { CopperVia, TraceWire } from "./copper-geometry-types"
import { finalizeGeometry } from "./finalize-geometry"

/** Work completed before computing sections and contacts. */
export interface CopperGeometryExtractionProgress {
  traces: number
  wires: number
}

/** Extract one trace per step and report counts independent of the working geometry. */
export function* stepCopperGeometryExtraction({
  circuit,
  copperScope,
  referenceEdgeLimitMm,
  copperConductivitySm,
}: CopperGeometryExtractionOptions): Generator<
  CopperGeometryExtractionProgress,
  Copper
> {
  const db = cju([...circuit])
  const wires: TraceWire[] = []
  const embeddedVias: CopperVia[] = []
  const traces = db.pcb_trace
    .list()
    .filter((trace) =>
      copperScope.extractedPcbTraceIds.includes(trace.pcb_trace_id),
    )
  for (const [index, trace] of traces.entries()) {
    const extracted = extractTraceWires({
      circuit,
      trace,
      firstWireIndex: wires.length,
    })
    wires.push(...extracted.wires)
    embeddedVias.push(...extracted.vias)
    yield { traces: index + 1, wires: wires.length }
  }
  return finalizeGeometry({
    referenceEdgeLimitMm,
    copperConductivitySm,
    circuit,
    copperScope,
    wires,
    embeddedVias,
  })
}
