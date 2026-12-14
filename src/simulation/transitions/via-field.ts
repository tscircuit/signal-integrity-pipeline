import type { Copper } from "../../model"
import { MM_PER_METRE, VACUUM_PERMITTIVITY } from "./barrel-constants"
import { fieldEnergy } from "./field-energy"
import type { PlaneAntipad } from "./plane-antipad"
import { viaGrid } from "./via-grid"

/** Truncate the air and laminate several substrate thicknesses from the barrel. */
const EXTENT_RATIO = 4
/** Merge chordal roundoff in nominally identical apertures, in millimetres. */
const GRID_SCALE = 1e6

/** Serialized plane openings, barrel diameter, pad diameter and permittivity. */
export type ViaFieldKey = string

/** Axisymmetric electrostatic energy of a through barrel with annular plane openings. */
export function viaField({
  stackup,
  planes,
  diameter,
  pad,
  er,
  count,
}: {
  stackup: Copper["stackup"]
  planes: readonly PlaneAntipad[]
  diameter: number
  pad: number
  er: number
  count: number
}): number {
  const { copperLayers: layers, dielectrics } = stackup
  const bottom = layers[0]
  const top = layers[layers.length - 1]
  const openings = planes.map((plane) => ({
    ...layers.find((layer) => layer.name === plane.layer)!,
    radius: Math.round((plane.antipadMm * GRID_SCALE) / 2) / GRID_SCALE,
  }))
  const height = top.zMinMm - bottom.zMaxMm
  const extent =
    EXTENT_RATIO * Math.max(height, ...openings.map((o) => o.radius))
  const r = viaGrid({
    edges: [0, diameter / 2, pad / 2, ...openings.map((o) => o.radius), extent],
    guides: [height / 2, height],
    count,
  })
  const z = viaGrid({
    edges: [
      bottom.zMinMm - extent,
      bottom.zMinMm - height / 2,
      bottom.zMinMm,
      bottom.zMaxMm,
      ...openings.flatMap((o) => [o.zMinMm, o.zMaxMm]),
      ...dielectrics
        .flatMap((layer) => [layer.zMinMm, layer.zMaxMm])
        .filter((z) => z > bottom.zMaxMm && z < top.zMinMm),
      top.zMinMm,
      top.zMaxMm,
      top.zMaxMm + height / 2,
      top.zMaxMm + extent,
    ],
    guides: [bottom.zMaxMm + height / 2],
    count,
  })
  const width = r.length
  const size = width * z.length
  const potential = new Int8Array(size).fill(-1)
  const right = new Float64Array(size)
  const up = new Float64Array(size)
  for (const [j, y] of z.entries()) {
    let epsilon = 1
    if (y >= bottom.zMaxMm && y < top.zMinMm) {
      // Resin in etched foil openings is unspecified. Use the span average there.
      const layer = dielectrics.find((d) => y >= d.zMinMm && y < d.zMaxMm)
      epsilon = layer?.relativePermittivity ?? er
    }
    for (const [i, x] of r.entries()) {
      const k = j * width + i
      const end = y <= bottom.zMaxMm || y >= top.zMinMm
      if (
        y >= bottom.zMinMm &&
        y <= top.zMaxMm &&
        (x <= diameter / 2 || (end && x <= pad / 2))
      )
        potential[k] = 1
      if (openings.some((o) => x >= o.radius && y >= o.zMinMm && y <= o.zMaxMm))
        potential[k] = 0
      if (i + 1 === width || j + 1 === z.length) continue
      const dr = r[i + 1] - x
      const dz = z[j + 1] - y
      // Each cell contributes two half-height radial faces and two annular axial faces.
      const middle = x + dr / 2
      const radial = (epsilon * Math.PI * middle * dz) / dr
      right[k] += radial
      right[k + width] += radial
      up[k] += (epsilon * Math.PI * (middle ** 2 - x ** 2)) / dz
      up[k + 1] += (epsilon * Math.PI * (r[i + 1] ** 2 - middle ** 2)) / dz
    }
  }
  return (
    (fieldEnergy({ width, right, up, potential }) * VACUUM_PERMITTIVITY) /
    MM_PER_METRE
  )
}
