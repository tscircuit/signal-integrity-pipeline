import { getWirePoint, routeTones, type WireSection } from "../board"
import { drawingPoint } from "./drawing-point"
import type { SliceMarker } from "./transmission-line-rlgc-visual-shared"

/**
 * An amber band across the slice's conductors at its midpoint, at least a few camera units long so it reads at
 * any zoom.
 */
export function sliceCut({
  slice,
  unit,
}: {
  slice: WireSection
  unit: number
}): SliceMarker {
  const middle = (slice.startMm + slice.endMm) / 2
  const reach = Math.max(...slice.wires.map((wire) => wire.widthMm), unit * 1.2)
  const half = unit * 0.35
  const low =
    Math.min(...slice.wires.map((wire) => wire.lateralOffsetMm)) - reach
  const high =
    Math.max(...slice.wires.map((wire) => wire.lateralOffsetMm)) + reach
  const points = [
    [-half, low],
    [half, low],
    [half, high],
    [-half, high],
  ].map(([offset, transverse]) =>
    drawingPoint(
      getWirePoint({
        wire: {
          ...slice.wires[0],
          lateralOffsetMm: transverse,
        },
        positionMm: middle + offset,
      }),
    ),
  )
  return {
    points,
    fill: routeTones.slice,
    stroke: routeTones.halo,
    strokeWidth: unit * 0.08,
  }
}
