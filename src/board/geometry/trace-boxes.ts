import type { LayerRef, PcbTrace } from "circuit-json"
import type { PcbTraceId } from "../ids"
import type { CopperBox } from "./copper-box"
import { segmentBox } from "./segment-box"

/** Bounding boxes associated with one PCB trace record. */
type TraceBoxes = [pcbTraceId: PcbTraceId, boxes: CopperBox[]]

/** Bound wire segments. Through-pad primitives are outside the routed solver’s geometry. */
export function traceBoxes({
  trace,
  boardLayers,
}: {
  trace: PcbTrace
  boardLayers: readonly LayerRef[]
}): TraceBoxes {
  const boxes = trace.route.slice(1).flatMap((end, index) => {
    const start = trace.route[index]
    if (start.route_type === "through_pad" || end.route_type === "through_pad")
      return []
    return [segmentBox({ start, end, boardLayers })]
  })
  return [trace.pcb_trace_id, boxes]
}
