import type { GraphicsObject, Viewbox } from "graphics-debug"
import {
  cloneCircuitJson,
  routeFailure,
  routeFrame,
  routeHue,
  routeMarks,
  routePane,
  routePortPoint,
  routeText,
  routeTones,
  routeView,
  type SourcePortId,
  withRouteDrawing,
} from "../board"
import type { Capture, Experiment } from "../model"
import { drawEnvelope } from "./draw-envelope"
import { drawTimeAxis } from "./draw-time-axis"
import { extent } from "./extent"
import { greatestExcursion } from "./greatest-excursion"
import { plotY } from "./plot-y"
import type { ReceiverThreshold } from "./waveform/receiver-threshold"
import { roundTicks } from "./waveform/round-ticks"
import { waveformCanvas } from "./waveform-canvas"
import { waveformCurve } from "./waveform-curve"
import { EYE_INTERVALS } from "./waveform-visual-shared"

/** A board port and its transient waveform label. */
export interface WaveformProbe {
  name: string
  sourcePortId: SourcePortId
  /** The probe sits at the driver: a dot on the board and a thinner dashed curve drawn underneath. */
  near: boolean
}

/** Inputs for drawing a pending, completed or failed transient. */
export interface WaveformState {
  board?: Pick<Experiment, "circuitJson" | "scope">
  probes: readonly WaveformProbe[]
  capture?: Capture
  durationSeconds: number
  threshold?: ReceiverThreshold
  running: boolean
  error?: string
}

/** Eye folding starts once a capture has enough bit periods to show repeated transitions. */
const MINIMUM_EYE_INTERVALS = 8

/** Show an envelope above this number of far-end traces. */
const MAX_INDIVIDUAL_PROBES = 6

/** Trim quiet time until a probe moves by 5% of the full swing, retaining some lead-in. */
const ACTIVE_SWING_FRACTION = 0.05

const TRANSIENT_LEAD_IN_FRACTION = 0.08

/**
 * Probe marks on the board and a waveform pane beside it.
 * Long captures fold into a two-unit-interval eye. Short captures start just before the first activity.
 * Above six far-end probes, draw their envelope and the largest excursion. A band shows IBIS input thresholds.
 * Amber hatching means ngspice is running.
 */
export function routeWaveformDrawing(state: WaveformState): GraphicsObject {
  const { board, probes, capture, durationSeconds } = state
  const circuit = board && cloneCircuitJson(board.circuitJson)
  const view = board && circuit && routeView({ circuit, scope: board.scope })
  const frame =
    view ??
    routeFrame({
      minX: 0,
      maxX: 100,
      minY: 0,
      maxY: 40,
    })
  let drawing = waveformCanvas({ frame, board, circuit })
  const styles = probes.map((probe, i) => {
    const net = view?.ports.get(probe.sourcePortId)
    return {
      color: net?.color ?? routeHue({ hue: 195 + (i * 360) / probes.length }),
      label: net?.label ?? probe.name,
      unitIntervalSeconds: net?.unitIntervalSeconds,
      differential: Boolean(net?.differential),
    }
  })
  // Single-ended input thresholds mean nothing for a differential receiver.
  let threshold: ReceiverThreshold | undefined
  if (probes.some((probe, i) => !probe.near && !styles[i].differential))
    threshold = state.threshold
  if (board && circuit) {
    const marks = probes.flatMap((probe, i) => {
      const point = routePortPoint({
        circuit,
        sourcePortId: probe.sourcePortId,
      })
      if (!point) return []
      return [
        {
          point,
          color: styles[i].color,
          driver: probe.near,
          label: styles[i].label,
        },
      ]
    })
    drawing.polygons!.push(...routeMarks({ marks, unit: frame.unit }))
  }
  const pane = frame.pane
  let paneColor: string | undefined
  let topPadding = 4
  if (state.error) {
    paneColor = routeTones.failure
    topPadding = 14
  }
  drawing = withRouteDrawing({
    drawing: drawing,
    overlay: routePane({ box: pane, edge: paneColor }),
  })
  if (state.error)
    drawing.texts!.push(...routeFailure({ box: pane, message: state.error }))
  const unit = Math.max(pane.maxX - pane.minX, pane.maxY - pane.minY) / 100
  const plot: Viewbox = {
    minX: pane.minX + unit * 10,
    maxX: pane.maxX - unit * 3,
    minY: pane.minY + unit * 8,
    maxY: pane.maxY - unit * topPadding,
  }
  const size = unit * 2.6
  const times = capture?.timestampsSeconds ?? []
  const series =
    capture?.probes.map((entry) => ({
      entry,
      index: probes.findIndex((probe) => probe.name === entry.name),
    })) ?? []
  const far = series.filter(({ index }) => !probes[index]?.near)
  const unitIntervalSeconds = Math.min(
    ...styles.map((style) => style.unitIntervalSeconds || Infinity),
  )
  const eye =
    Boolean(capture) &&
    Number.isFinite(unitIntervalSeconds) &&
    durationSeconds / unitIntervalSeconds >= MINIMUM_EYE_INTERVALS
  const [least, most] = extent(
    series.flatMap(({ entry }) => entry.voltageLevels),
  )
  const swing = most - least
  const activeSwing = swing * ACTIVE_SWING_FRACTION
  const active = times.findIndex((_, j) =>
    series.some(({ entry }) => {
      const delta = entry.voltageLevels[j] - entry.voltageLevels[0]
      return Math.abs(delta) > activeSwing
    }),
  )
  let start = 0
  if (!eye && active >= 0) {
    const activeTime = times[active]
    const leadIn = (durationSeconds - activeTime) * TRANSIENT_LEAD_IN_FRACTION
    start = Math.max(0, activeTime - leadIn)
  }
  const from = Math.max(
    0,
    times.findIndex((time) => time >= start),
  )
  const shown = series.flatMap(({ entry }) => entry.voltageLevels.slice(from))
  // Before samples exist, the axes span ground to well above any threshold so the band reads as a band.
  const bounds = [...shown]
  if (threshold) bounds.push(threshold.low, threshold.high)
  if (!shown.length) bounds.push(0, Math.max(1, (threshold?.high ?? 0) * 1.8))
  const [lowest, highest] = extent(bounds)
  const levels = roundTicks({ low: lowest, high: highest, count: 5 })
  const bottom = Math.min(levels[0].value, lowest)
  const top = Math.max(levels.at(-1)!.value, highest, bottom + 1e-9)
  const coordinates = {
    plot,
    bottom,
    top,
    origin: start,
    timeSpan: Math.max(durationSeconds - start, 1e-30),
  }
  if (eye) {
    coordinates.origin = 0
    coordinates.timeSpan = EYE_INTERVALS
  }
  for (const level of levels) {
    let color: string = routeTones.paneEdge
    if (level.value === 0) color = routeTones.quiet
    const y = plotY({ coordinates, voltage: level.value })
    drawing.lines!.push({
      points: [
        { x: plot.minX, y },
        { x: plot.maxX, y },
      ],
      strokeColor: color,
      strokeWidth: unit * 0.15,
    })
    drawing.texts!.push(
      routeText({
        x: plot.minX - unit * 1.2,
        y,
        text: `${level.text} V`,
        color: routeTones.quiet,
        size,
        anchor: "center_right",
      }),
    )
  }
  drawing = withRouteDrawing({
    drawing: drawing,
    overlay: drawTimeAxis({
      coordinates,
      eye,
      start,
      durationSeconds,
      unit,
      size,
    }),
  })
  if (threshold) {
    const low = plotY({ coordinates, voltage: threshold.low })
    const high = plotY({ coordinates, voltage: threshold.high })
    drawing.lines!.push({
      points: [
        { x: plot.minX, y: (low + high) / 2 },
        { x: plot.maxX, y: (low + high) / 2 },
      ],
      strokeColor: routeTones.threshold,
      strokeWidth: high - low,
      zIndex: -0.5,
      label: "receiver threshold",
    })
  }
  if (state.running && !capture)
    for (let i = 1; i < 16; i++) {
      const offset = ((plot.maxX - plot.minX) * i) / 16
      drawing.lines!.push({
        points: [
          {
            x: plot.minX + offset,
            y: plot.minY,
          },
          {
            x: Math.min(
              plot.maxX,
              plot.minX + offset + (plot.maxY - plot.minY) * 0.5,
            ),
            y: plot.maxY,
          },
        ],
        strokeColor: "rgba(251, 191, 36, 0.3)",
        strokeWidth: unit * 0.5,
      })
    }
  if (!capture) return drawing
  const curveContext = {
    coordinates,
    times,
    from,
    eye,
  }
  if (far.length > MAX_INDIVIDUAL_PROBES && !eye) {
    drawing.lines!.push(
      ...drawEnvelope({
        input: { series: far, curveContext, unit, start, durationSeconds },
      }),
    )
    const worst = greatestExcursion({ series: far, from })
    const style = styles[worst.index] ?? styles[0]
    const runs = waveformCurve({
      curveLevels: worst.entry.voltageLevels,
      periodSeconds: unitIntervalSeconds,
      context: curveContext,
    })
    for (const points of runs) {
      drawing.lines!.push({
        points,
        strokeColor: style.color,
        strokeWidth: unit * 0.35,
        label: style.label,
        layer: "waveform",
      })
    }
    return drawing
  }
  const nearFirst = [...series].sort(
    (a, b) => Number(!probes[a.index]?.near) - Number(!probes[b.index]?.near),
  )
  for (const { entry, index } of nearFirst) {
    const style = styles[index] ?? {
      color: routeHue({ hue: 0 }),
      label: entry.name,
      unitIntervalSeconds: undefined,
      differential: false,
    }
    let width = 0.3
    let strokeDash: string | undefined
    if (probes[index]?.near) {
      width = 0.18
      strokeDash = "6 4"
    }
    const periodSeconds = style.unitIntervalSeconds ?? unitIntervalSeconds
    const runs = waveformCurve({
      curveLevels: entry.voltageLevels,
      periodSeconds,
      context: curveContext,
    })
    for (const points of runs) {
      drawing.lines!.push({
        points,
        strokeColor: style.color,
        strokeWidth: unit * width,
        strokeDash,
        label: style.label,
        layer: "waveform",
      })
    }
  }
  return drawing
}
