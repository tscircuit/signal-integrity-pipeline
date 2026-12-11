import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { Line } from "graphics-debug"
import type { PcbTraceId, SourceTraceId } from "../ids"
import { drawRouteRun } from "./draw-route-run"
import type { RouteDrawing } from "./route-drawing"
import type {
  RouteCopperNet,
  RouteNetColor,
  RouteRun,
} from "./route-nets-shared"

/** Selected copper as layer-aware strokes, one colour per electrical net. */
/** @internal */
export function routeNets<Net extends RouteCopperNet>({
  db,
  view,
  color,
}: {
  db: CircuitJsonUtilObjects
  view: {
    traces: ReadonlySet<PcbTraceId>
    sources: ReadonlyMap<SourceTraceId, Net>
  }
  color?: RouteNetColor<Net>
}): RouteDrawing["lines"] {
  const lines: Line[] = []
  for (const trace of db.pcb_trace.list()) {
    if (!view.traces.has(trace.pcb_trace_id)) continue
    let net: Net | undefined
    if (trace.source_trace_id !== undefined)
      net = view.sources.get(trace.source_trace_id)
    let run: RouteRun | undefined
    for (const point of trace.route) {
      if (point.route_type !== "wire") {
        if (run) lines.push(...drawRouteRun({ run, net, color }))
        run = undefined
        continue
      }
      if (!run) {
        run = { points: [point], layer: point.layer, width: point.width }
        continue
      }
      if (run.layer !== point.layer || run.width !== point.width) {
        lines.push(...drawRouteRun({ run, net, color }))
        run = {
          points: [...run.points.slice(-1), point],
          layer: point.layer,
          width: point.width,
        }
        continue
      }
      run.points.push(point)
    }
    if (run) lines.push(...drawRouteRun({ run, net, color }))
  }
  return lines
}
