import type { GraphicsObject, Viewbox } from "graphics-debug"
import { routeCanvas, routeDisplayItems, routeText, routeTones } from "../board"
import type { CrossSection, Dielectric } from "../model"
import { bandArc } from "./band-arc"
import type { RlgcMatrices } from "./cross-section"
import { paneCoordinate } from "./pane-coordinate"

/**
 * The cross-section at one uniform mm scale: laminate tan, mask green, planes copper, conductors coloured,
 * coupling bands over the top.
 */
export function stackPane({
  pane,
  section,
  conductorDisplay,
  line,
  materials,
}: {
  pane: Viewbox
  section: CrossSection
  conductorDisplay: {
    color: string
    label?: string
  }[]
  line?: RlgcMatrices
  materials: Dielectric
}): GraphicsObject {
  const drawing = routeCanvas()
  const unit = Math.max(pane.maxX - pane.minX, pane.maxY - pane.minY) / 100
  const inner = {
    minX: pane.minX + unit * 5,
    maxX: pane.maxX - unit * 5,
    minY: pane.minY + unit * 13,
    maxY: pane.maxY - unit * 11,
  }
  const zLow = Math.min(
    ...section.dielectricLayers.map((d) => d.zMm),
    ...section.planes.map((p) => p.zMm),
  )
  const zHigh = Math.max(
    ...section.dielectricLayers.map((d) => d.zMm + d.thicknessMm),
    ...section.conductors.map((c) => c.zMm + c.thicknessMm),
    ...section.planes.map((p) => p.zMm),
  )
  const low = Math.min(...section.conductors.map((c) => c.xMm - c.widthMm / 2))
  const high = Math.max(...section.conductors.map((c) => c.xMm + c.widthMm / 2))
  const margin = Math.max(zHigh - zLow, (high - low) * 0.3)
  const scale = Math.min(
    (inner.maxX - inner.minX) / (high - low + 2 * margin),
    (inner.maxY - inner.minY) / Math.max(zHigh - zLow, 1e-3),
  )
  const center = {
    x: (inner.minX + inner.maxX) / 2,
    y: (inner.minY + inner.maxY) / 2,
  }
  const transverseToPane = { center: center.x, origin: (low + high) / 2, scale }
  const heightToPane = { center: center.y, origin: (zLow + zHigh) / 2, scale }
  // Reference planes are infinite: the slabs run the full pane width.
  const width = inner.maxX - inner.minX
  for (const [i, slab] of [...section.dielectricLayers]
    .sort((a, b) => a.zMm - b.zMm)
    .entries()) {
    const mask =
      slab.relativePermittivity === materials.maskRelativePermittivity &&
      slab.lossTangent === materials.maskLossTangent
    let color = ["#53442f", "#5e4d36"][i % 2]
    if (mask) color = "#24573f"
    drawing.rects!.push({
      center: {
        x: center.x,
        y: paneCoordinate({
          mm: slab.zMm + slab.thicknessMm / 2,
          axis: heightToPane,
        }),
      },
      width,
      height: slab.thicknessMm * scale,
      fill: color,
    })
  }
  const copper =
    Math.max(section.conductors[0]?.thicknessMm ?? 0.035, 1e-3) * scale
  for (const plane of section.planes)
    drawing.rects!.push({
      center: {
        x: center.x,
        y: paneCoordinate({ mm: plane.zMm, axis: heightToPane }),
      },
      width,
      height: Math.max(copper, unit * 0.3),
      fill: "#b08d57",
    })
  for (const [i, c] of section.conductors.entries()) {
    const color = conductorDisplay[i]?.color
    drawing.rects!.push({
      center: {
        x: paneCoordinate({ mm: c.xMm, axis: transverseToPane }),
        y: paneCoordinate({
          mm: c.zMm + c.thicknessMm / 2,
          axis: heightToPane,
        }),
      },
      width: Math.max(c.widthMm * scale, unit * 0.3),
      height: Math.max(c.thicknessMm * scale, unit * 0.3),
      fill: color,
      stroke: color,
    })
  }
  if (!line) return drawing
  const top = paneCoordinate({ mm: zHigh, axis: heightToPane }) + unit
  const pairs = section.conductors
    .flatMap((a, i) =>
      section.conductors.slice(i + 1).map((b, offset) => {
        const j = i + offset + 1
        return {
          a,
          b,
          k: Math.max(
            Math.abs(line.capacitanceFaradsPerMeter[i][j]) /
              Math.sqrt(
                line.capacitanceFaradsPerMeter[i][i] *
                  line.capacitanceFaradsPerMeter[j][j],
              ),
            Math.abs(line.externalInductanceHenriesPerMeter[i][j]) /
              Math.sqrt(
                line.externalInductanceHenriesPerMeter[i][i] *
                  line.externalInductanceHenriesPerMeter[j][j],
              ),
          ),
        }
      }),
    )
    .filter((pair) => pair.k >= 0.005)
    .sort((p, q) => q.k - p.k)
  for (const pair of routeDisplayItems({ items: pairs, limit: 60 })) {
    const [from, to] = [pair.a.xMm, pair.b.xMm]
      .map((mm) =>
        paneCoordinate({
          mm,
          axis: transverseToPane,
        }),
      )
      .sort((p, q) => p - q)
    const rise = Math.min(unit * 8, (to - from) * 0.4) + unit
    const thickness = unit * (0.3 + 3 * Math.sqrt(Math.min(pair.k, 1)))
    const upper = bandArc({
      from,
      to,
      top,
      rise,
      offset: thickness / 2,
    })
    const lower = bandArc({
      from,
      to,
      top,
      rise,
      offset: -thickness / 2,
    })
    drawing.polygons!.push({
      points: [...upper, ...lower.reverse()],
      fill: routeTones.coupling,
      stroke: "none",
      label: `k ${pair.k.toFixed(3)}`,
    })
  }
  const labelled = section.conductors.flatMap((c, i) => {
    const display = conductorDisplay[i]
    if (!display?.label) return []
    return [
      {
        x: paneCoordinate({ mm: c.xMm, axis: transverseToPane }),
        text: display.label,
        color: display.color,
      },
    ]
  })
  if (labelled.length > 8) return drawing
  // Neighbouring labels closer than a label's width alternate between two rows.
  const crowded = labelled.some(
    (entry, i) =>
      i > 0 &&
      Math.abs(entry.x - labelled[i - 1].x) <
        unit * 2.8 * 0.6 * entry.text.length,
  )
  for (const [i, entry] of labelled.entries()) {
    let row = 3.5
    if (crowded && i % 2) row = 7
    drawing.texts!.push(
      routeText({
        x: entry.x,
        y: paneCoordinate({ mm: zLow, axis: heightToPane }) - unit * row,
        text: entry.text,
        color: entry.color,
        size: unit * 2.8,
      }),
    )
  }
  return drawing
}
