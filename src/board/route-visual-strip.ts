import type { Viewbox } from "graphics-debug"
import type { RouteDrawing } from "./route-primitives/route-drawing"
import { routeText } from "./route-primitives/route-text"
import { routeStripX } from "./route-strip-x"
import { routeTones } from "./route-visual"
import { type RouteBuffer, routeBuffers } from "./route-visual/route-buffers"
import { routePane } from "./route-visual/route-pane"
import type { RouteStripRow } from "./route-visual/route-strip-row"
import { withRouteDrawing } from "./route-visual/with-route-drawing"
import { routeCanvas } from "./route-visual-primitives"

/**
 * Every net unrolled into a to-scale bar in the pane, with a quiet name and the longest length; buffer glyphs
 * at the ends when `buffers` is set.
 */
export function routeStrip({
  pane,
  rows,
  buffers,
}: {
  pane: Viewbox
  rows: readonly RouteStripRow[]
  buffers?: {
    driver: boolean
    receiver: boolean
  }
}): RouteDrawing {
  let drawing = routeCanvas()
  drawing = withRouteDrawing({
    drawing: drawing,
    overlay: routePane({ box: pane }),
  })
  if (!rows.length) return drawing
  const unit = Math.max(pane.maxX - pane.minX, pane.maxY - pane.minY) / 100
  const left = pane.minX + (pane.maxX - pane.minX) * 0.2
  const right = pane.maxX - unit * 4
  const pitch = Math.min(
    (pane.maxY - pane.minY - unit * 10) / rows.length,
    unit * 6,
  )
  const longest = Math.max(...rows.map((row) => row.length), 1e-9)
  const bar = Math.min(pitch * 0.4, unit * 1.6)
  const scale = { left, right, longest }
  const glyphs: RouteBuffer[] = []
  for (const [i, row] of rows.entries()) {
    const y = (pane.minY + pane.maxY) / 2 + pitch * (rows.length / 2 - i - 0.5)
    for (const band of row.bands ?? [])
      drawing.lines!.push({
        points: [
          {
            x: routeStripX({
              position: band.from,
              scale,
            }),
            y: y - bar,
          },
          {
            x: routeStripX({
              position: band.to,
              scale,
            }),
            y: y - bar,
          },
        ],
        strokeColor: routeTones.coupling,
        strokeWidth: Math.min(
          pitch * 0.45,
          bar * 4 * Math.min(1, band.k / 0.25),
        ),
        zIndex: -0.5,
        label: `k ${band.k.toFixed(2)}`,
      })
    for (const part of row.parts ?? [
      { from: 0, to: row.length, color: row.net.color },
    ]) {
      const points = [
        { x: routeStripX({ position: part.from, scale }), y },
        { x: routeStripX({ position: part.to, scale }), y },
      ]
      if (part.casing) {
        drawing.lines!.push({
          points,
          strokeColor: routeTones.via,
          strokeWidth: bar * 1.8,
        })
      }
      drawing.lines!.push({
        points: [{ ...points[0] }, { ...points[1] }],
        strokeColor: part.color,
        strokeWidth: bar,
        label: row.net.label,
      })
    }
    for (const tick of row.ticks ?? [])
      drawing.lines!.push({
        points: [
          { x: routeStripX({ position: tick, scale }), y: y - bar },
          { x: routeStripX({ position: tick, scale }), y: y + bar },
        ],
        strokeColor: routeTones.cell,
        strokeWidth: unit * 0.15,
      })
    if (rows.length <= 32)
      drawing.texts!.push(
        routeText({
          x: left - unit * 2,
          y,
          text: row.net.label,
          color: routeTones.quiet,
          size: Math.min(unit * 2.6, pitch * 0.8),
          anchor: "center_right",
        }),
      )
    if (buffers)
      glyphs.push(
        {
          point: { x: routeStripX({ position: 0, scale }) - unit, y },
          direction: { x: 1, y: 0 },
          color: row.net.color,
          driver: true,
          label: row.net.label,
        },
        {
          point: {
            x: routeStripX({ position: row.length, scale }) + unit * 0.5,
            y,
          },
          direction: { x: -1, y: 0 },
          color: row.net.color,
          driver: false,
          label: row.net.label,
        },
      )
  }
  if (glyphs.length)
    drawing.polygons!.push(...routeBuffers({ buffers: glyphs, unit }))
  let decimals = 1
  if (longest < 10) decimals = 2
  drawing.texts!.push(
    routeText({
      x: right,
      y: (pane.minY + pane.maxY) / 2 + pitch * (rows.length / 2) + unit * 2,
      text: `${longest.toFixed(decimals)} mm`,
      color: routeTones.quiet,
      size: unit * 2.6,
      anchor: "center_right",
    }),
  )
  return drawing
}
