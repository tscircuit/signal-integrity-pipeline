import { hypotenuse } from "../kernel"
import type { WireRun } from "./copper-geometry-simplify-shared"
import type { TraceWire } from "./copper-geometry-types"
import { countWireEnds } from "./count-wire-ends"
import { simplifyRun } from "./simplify-run"
import { wireEndKey } from "./wire-end-key"

/** Only the run's own two wires meet at a point it passes through; a third end is a junction. */
const THROUGH_WIRE_ENDS = 2

/** Maximum separation between consecutive wires in one run. */
const WIRE_JOIN_TOLERANCE_MM = 1e-7

/** A modeled chord and the original copper it replaces. */
export interface WireChord {
  wire: TraceWire
  physicalWires: TraceWire[]
}

/** Simplified wires and the total route lengths before and after simplification. */
interface SimplifiedWires {
  chords: WireChord[]
  originalLengthMm: number
  simplifiedLengthMm: number
}

/** Bounded Douglas-Peucker chords for densely tessellated curved routes; physical records remain unchanged. */
export function simplifyWires({
  wires,
  toleranceMm,
}: {
  wires: TraceWire[]
  toleranceMm: number
}): SimplifiedWires {
  const chords: WireChord[] = []
  const ends = countWireEnds(wires)
  let index = 0
  while (index < wires.length) {
    const runStart = index
    const firstWire = wires[index++]
    const points = [firstWire.startPoint, firstWire.endPoint]
    while (index < wires.length) {
      const wire = wires[index]
      const previousEndPoint = points[points.length - 1]
      if (
        wire.pcbTraceId !== firstWire.pcbTraceId ||
        wire.layer !== firstWire.layer ||
        wire.widthMm !== firstWire.widthMm ||
        (ends.get(wireEndKey({ layer: wire.layer, point: wire.startPoint })) ??
          0) > THROUGH_WIRE_ENDS
      )
        break
      const gapMm = hypotenuse(
        wire.startPoint[0] - previousEndPoint[0],
        wire.startPoint[1] - previousEndPoint[1],
      )
      if (gapMm > WIRE_JOIN_TOLERANCE_MM) break
      points.push(wire.endPoint)
      index++
    }
    const wireRun: WireRun = {
      points,
      physicalWires: wires.slice(runStart, index),
      toleranceMm,
    }
    for (const chord of simplifyRun({
      start: 0,
      end: points.length - 1,
      run: wireRun,
    }))
      chords.push({
        ...chord,
        wire: { ...chord.wire, wireIndex: chords.length },
      })
  }
  return {
    chords,
    originalLengthMm: wires.reduce(
      (sum, wire) => sum + wire.longitudinalMaxMm - wire.longitudinalMinMm,
      0,
    ),
    simplifiedLengthMm: chords.reduce(
      (sum, { wire }) => sum + wire.longitudinalMaxMm - wire.longitudinalMinMm,
      0,
    ),
  }
}
