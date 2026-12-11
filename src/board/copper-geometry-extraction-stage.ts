import type { GraphicsObject } from "graphics-debug"
import { cloneCircuitJson } from "./clone-circuit-json"
import { CopperGeometryExtractionSolver as BoardCopperGeometryExtractionSolver } from "./copper-geometry-extraction"
import type { TraceWire } from "./copper-geometry-types"
import { getDrawingGeometry } from "./get-drawing-geometry"
import {
  type RouteNet,
  routeCanvas,
  routeFailure,
  routeStroke,
  routeTones,
  routeView,
} from "./route-visual"
import { routeLengths } from "./route-visual/route-lengths"
import { routeNets } from "./route-visual/route-nets"
import type { RouteStripRow } from "./route-visual/route-strip-row"
import { routeUnrolled } from "./route-visual/route-unrolled"
import { routeVia } from "./route-visual/route-via"
import { withRouteDrawing } from "./route-visual/with-route-drawing"
import { routeStrip } from "./route-visual-strip"
import { sectionColor } from "./section-color"

type PcbTraceId = TraceWire["pcbTraceId"]

type RouteNetLabel = RouteNet["label"]

/** Draw route sections in the composed pipeline's shared board and length panes. */
export const CopperGeometryExtractionStage: typeof BoardCopperGeometryExtractionSolver = class CopperGeometryExtractionSolver extends BoardCopperGeometryExtractionSolver {
  /**
   * Sections alternate two tones of their net's hue, the wire processed this step wears a white casing, and unprocessed copper stays neutral grey.
   */
  override visualize(): GraphicsObject {
    const [input] = this.getConstructorParams()
    const circuit = cloneCircuitJson(input.circuitJson)
    const view = routeView({ circuit, scope: input.scope })
    const geometry = getDrawingGeometry({ solver: this, input, circuit })
    let drawing = routeCanvas(view)
    const wires = geometry.wires.filter((wire) =>
      view.traces.has(wire.pcbTraceId),
    )
    const done = new Set(wires.map((wire) => wire.pcbTraceId))
    drawing.lines!.push(
      ...routeNets({
        circuit,
        view,
        traceIds: new Set([...view.traces].filter((id) => !done.has(id))),
        color: () => routeTones.copper,
      }),
    )
    let active: PcbTraceId | undefined
    if (!this.solved) active = wires.at(-1)?.pcbTraceId
    const tone = new Map<PcbTraceId | RouteNetLabel, number>()
    for (const wire of wires) {
      const net = view.sources.get(wire.sourceTraceId)
      const index = (tone.get(wire.pcbTraceId) ?? -1) + 1
      tone.set(wire.pcbTraceId, index)
      const points = [wire.startPoint, wire.endPoint].map(([x, y]) => ({
        x,
        y,
      }))
      if (wire.pcbTraceId === active)
        drawing.lines!.push({
          points,
          strokeColor: routeTones.via,
          strokeWidth: wire.widthMm * 2.2,
        })
      drawing.lines!.push(
        ...routeStroke({
          points,
          color: sectionColor({ net, index }),
          width: wire.widthMm,
          layer: wire.layer,
          label: net?.label,
        }),
      )
    }
    // The pane unrolls each net: its sections in the same two tones and leaves unprocessed copper grey.
    const unrolled = routeUnrolled({ view, wires })
    const rows = new Map<RouteNetLabel, RouteStripRow>(
      routeLengths({ circuit, view }).map((row) => [
        row.net.label,
        {
          ...row,
          parts: [],
        },
      ]),
    )
    tone.clear()
    for (const wire of wires) {
      const at = unrolled.along({
        id: wire.wireIndex,
        position: wire.longitudinalMinMm,
      })
      if (!at) continue
      const row = rows.get(at.net.label)
      if (!row) continue
      const index = (tone.get(at.net.label) ?? -1) + 1
      tone.set(at.net.label, index)
      row.parts!.push({
        from: at.distance,
        to: at.distance + wire.longitudinalMaxMm - wire.longitudinalMinMm,
        color: sectionColor({ net: at.net, index }),
        casing: wire.pcbTraceId === active,
      })
    }
    for (const row of rows.values()) {
      const cut = row.parts!.at(-1)?.to ?? 0
      row.length = Math.max(row.length, cut)
      if (cut < row.length)
        row.parts!.push({ from: cut, to: row.length, color: routeTones.copper })
    }
    drawing = withRouteDrawing({
      drawing: drawing,
      overlay: routeStrip({ pane: view.pane, rows: [...rows.values()] }),
    })
    let width = view.unit
    if (wires.length)
      width = wires.reduce((sum, wire) => sum + wire.widthMm, 0) / wires.length
    for (const contact of geometry.vias)
      if (
        contact.pcbTraceId !== undefined &&
        view.traces.has(contact.pcbTraceId)
      )
        drawing.polygons!.push(
          ...routeVia({
            center: { x: contact.point[0], y: contact.point[1] },
            radius: width * 1.4,
          }),
        )
    if (this.failed)
      drawing.texts!.push(
        ...routeFailure({
          box: view.pane,
          message: this.error ?? "Rejected endpoint",
        }),
      )
    return drawing
  }
}
