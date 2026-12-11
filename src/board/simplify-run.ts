import { hypotenuse } from "../kernel"
import { measureChordDistanceMm } from "./copper/measure-chord-distance-mm"
import type { WireChord } from "./copper-geometry-simplify"
import {
  MIN_CHORD_LENGTH_MM,
  type WireRun,
} from "./copper-geometry-simplify-shared"
import { projectWire } from "./copper-geometry-wire"

/** Recursive chord acceptance bounds every original vertex, preserving width/layer/via boundaries. */
export function* simplifyRun({
  start,
  end,
  run,
}: {
  start: number
  end: number
  run: WireRun
}): Generator<WireChord> {
  const { points, physicalWires, toleranceMm } = run
  const startPoint = points[start]
  const endPoint = points[end]
  let farthest = -1
  let maxDistanceMm = toleranceMm
  if (startPoint[0] === endPoint[0] && startPoint[1] === endPoint[1])
    maxDistanceMm = MIN_CHORD_LENGTH_MM
  for (let i = start + 1; i < end; i++) {
    const candidate = measureChordDistanceMm({
      point: points[i],
      startPoint,
      endPoint,
    })
    if (!(candidate > maxDistanceMm)) continue
    maxDistanceMm = candidate
    farthest = i
  }
  if (farthest >= 0) {
    yield* simplifyRun({ start, end: farthest, run })
    yield* simplifyRun({ start: farthest, end, run })
    return
  }
  const lengthMm = hypotenuse(
    endPoint[0] - startPoint[0],
    endPoint[1] - startPoint[1],
  )
  if (lengthMm < MIN_CHORD_LENGTH_MM) return
  yield {
    wire: {
      ...physicalWires[start],
      startPoint,
      endPoint,
      ...projectWire({ startPoint, endPoint, lengthMm }),
    },
    physicalWires: physicalWires.slice(start, end),
  }
}
