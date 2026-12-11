import type { GraphicsObject } from "graphics-debug"
import {
  type CircuitJson,
  getPointBounds,
  getWirePoint,
  type RouteView,
  routeCanvas,
  routeFailure,
  routeFrame,
  routePane,
  routeStroke,
  routeTones,
  routeView,
  type WireSection,
  withRouteDrawing,
} from "../board"
import type { Copper, CrossSection, Dielectric, Scope } from "../model"
import { calculateImpedanceOhms } from "./calculate-impedance-ohms"
import type { RlgcMatrices } from "./cross-section"
import { drawCopper } from "./draw-copper"
import { drawSlice } from "./draw-slice"
import { drawingPoint } from "./drawing-point"
import { impedanceBar } from "./impedance-bar"
import { impedanceColor } from "./impedance-color"
import type { SolvedWireSection } from "./transmission-line-rlgc-types"

export interface TransmissionLineRlgcDrawing {
  geometry: Copper
  circuitJson?: CircuitJson
  scope?: Scope
  materials: Dielectric
  solved: SolvedWireSection[]
  /** The slice on screen and its cross-section; when solving has finished, the most informative selected slice. */
  slice?: WireSection
  section?: CrossSection
  line?: RlgcMatrices
  error?: string
}

/**
 * The selected copper coloured by solved Z0, an amber cut at the slice on screen, and its to-scale stack in
 * the pane.
 */
export function drawTransmissionLineRlgc(
  state: TransmissionLineRlgcDrawing,
): GraphicsObject {
  const { geometry, circuitJson, scope } = state
  let view: RouteView | undefined
  if (circuitJson && scope) view = routeView({ circuit: circuitJson, scope })
  const frame =
    view ??
    routeFrame(
      getPointBounds(
        geometry.wires.flatMap((wire) =>
          [wire.startPoint, wire.endPoint].map(drawingPoint),
        ),
      ) ?? {
        minX: 0,
        maxX: 1,
        minY: 0,
        maxY: 1,
      },
    )
  let drawing = routeCanvas(frame)
  drawing.lines!.push(
    ...drawCopper({
      geometry,
      circuitJson,
      view,
    }),
  )
  const impedances = state.solved.flatMap((slice) =>
    slice.wires.flatMap((wire, i) => {
      if (view && !view.traces.has(wire.pcbTraceId)) return []
      return [calculateImpedanceOhms({ line: slice.rlgcMatrices, i })]
    }),
  )
  // Never stretch a few ohms across the whole scale: it always spans at least ±10 % of the median.
  const median =
    [...impedances].sort((a, b) => a - b)[Math.floor(impedances.length / 2)] ??
    50
  const low = Math.min(...impedances, median * 0.9)
  const high = Math.max(...impedances, median * 1.1)
  for (const slice of state.solved)
    for (const [i, wire] of slice.wires.entries()) {
      if (view && !view.traces.has(wire.pcbTraceId)) continue
      const z0 = calculateImpedanceOhms({ line: slice.rlgcMatrices, i })
      const points = [slice.startMm, slice.endMm].map((position) =>
        drawingPoint(getWirePoint({ wire, positionMm: position })),
      )
      drawing.lines!.push(
        ...routeStroke({
          points,
          color: impedanceColor({ impedance: z0, low, high }),
          width: wire.widthMm,
          layer: wire.layer,
          label: `${z0.toFixed(0)} Ω`,
        }),
      )
    }
  let edge: string | undefined
  if (state.error) edge = routeTones.failure
  drawing = withRouteDrawing({
    drawing: drawing,
    overlay: routePane({ box: frame.pane, edge }),
  })
  drawing = withRouteDrawing({
    drawing: drawing,
    overlay: drawSlice({
      state,
      frame,
      view,
      low,
      high,
    }),
  })
  if (impedances.length)
    drawing = withRouteDrawing({
      drawing: drawing,
      overlay: impedanceBar({
        pane: frame.pane,
        low,
        high,
      }),
    })
  if (state.error)
    drawing.texts!.push(
      ...routeFailure({ box: frame.pane, message: state.error }),
    )
  return drawing
}
