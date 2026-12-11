import { cju } from "@tscircuit/circuit-json-util"
import type { Copper, Experiment } from "../model"
import type { CopperGeometryExtractionSolver as BoardCopperGeometryExtractionSolver } from "./copper-geometry-extraction"
import type { DrawingGeometry } from "./copper-geometry-extraction-stage-shared"
import { extractTraceWires } from "./copper-geometry-traces"
import type { TraceWire } from "./copper-geometry-types"
import type { CircuitJson } from "./schema"

/** Reconstruct completed steps on demand for the pipeline's animated drawing. */
export function getDrawingGeometry({
  solver,
  input,
  circuit,
}: {
  solver: BoardCopperGeometryExtractionSolver
  input: Experiment
  circuit: CircuitJson
}): DrawingGeometry {
  if (solver.solved) return solver.getOutput().copper!
  const traceCount = Number(solver.stats.traces) || 0
  const traceIds = new Set(input.scope.extractedPcbTraceIds)
  const db = cju(circuit)
  const traces = db.pcb_trace
    .list()
    .filter((trace) => traceIds.has(trace.pcb_trace_id))
    .slice(0, traceCount)
  const wires: TraceWire[] = []
  const vias: Copper["vias"][number][] = []
  for (const trace of traces) {
    const extracted = extractTraceWires({
      circuit,
      trace,
      firstWireIndex: wires.length,
    })
    wires.push(...extracted.wires)
    vias.push(...extracted.vias)
  }
  return { wires, vias }
}
