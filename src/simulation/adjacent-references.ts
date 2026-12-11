import type { LayerRef, Point } from "circuit-json"
import {
  findWireReferences,
  type ReferenceSurface,
  type TraceWire,
} from "../board"
import { hypotenuse } from "../kernel"
import type { Copper } from "../model"

/** Reference immediately adjacent to this via, rather than the first section on its layer. */
export function adjacentReferences({
  wire,
  layer,
  via,
  geometry,
}: {
  wire: TraceWire
  layer: LayerRef
  via: Point
  geometry: Copper
}): readonly ReferenceSurface[] {
  const slices = geometry.sections.filter((slice) => {
    return slice.wires.some(
      (candidate) =>
        candidate.pcbTraceId === wire.pcbTraceId && candidate.layer === layer,
    )
  })
  const candidates = slices.map((slice) => {
    const local = slice.wires.find(
      (candidate) =>
        candidate.pcbTraceId === wire.pcbTraceId && candidate.layer === layer,
    )!
    const position = via.x * local.direction[0] + via.y * local.direction[1]
    const lateral =
      -via.x * local.direction[1] +
      via.y * local.direction[0] -
      local.lateralOffsetMm
    const longitudinal = Math.max(
      slice.startMm - position,
      position - slice.endMm,
      0,
    )
    return { slice, distance: hypotenuse(lateral, longitudinal) }
  })
  const closest = candidates.sort((a, b) => a.distance - b.distance)[0]
  if (closest?.slice.references != null) return closest.slice.references
  const transverse = -via.x * wire.direction[1] + via.y * wire.direction[0]
  const position = via.x * wire.direction[0] + via.y * wire.direction[1]
  return findWireReferences({
    geometry,
    wire: { ...wire, layer, lateralOffsetMm: transverse },
    positionMm: position,
  })
}
