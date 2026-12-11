import { getWirePoint } from "./copper/get-wire-point"
import type { WireGroup } from "./copper/group-wires-by-gap"
import type { TraceWire } from "./copper-geometry-types"
import { UNION_TOLERANCE_MM } from "./copper-geometry-union-shared"
import { getWireOrientation } from "./get-wire-orientation"

/** Build the occupied rectangle and join the original wires to its centerline. */
export function mergeWires({
  wires,
  longitudinalMinMm,
  longitudinalMaxMm,
}: Pick<TraceWire, "longitudinalMinMm" | "longitudinalMaxMm"> & {
  wires: WireGroup
}): TraceWire {
  const orderedWires = wires.toSorted((a, b) => a.wireIndex - b.wireIndex)
  const [firstWire] = orderedWires
  const minMm = Math.min(
    ...wires.map((wire) => wire.lateralOffsetMm - wire.widthMm / 2),
  )
  const maxMm = Math.max(
    ...wires.map((wire) => wire.lateralOffsetMm + wire.widthMm / 2),
  )
  const mergedWire = {
    ...firstWire,
    longitudinalMinMm,
    longitudinalMaxMm,
    widthMm: maxMm - minMm,
    lateralOffsetMm: (minMm + maxMm) / 2,
  }
  const positionsMm = [longitudinalMinMm, longitudinalMaxMm]
  if (getWireOrientation(firstWire) < 0) positionsMm.reverse()
  const [startPoint, endPoint] = positionsMm.map((positionMm) =>
    getWirePoint({ wire: mergedWire, positionMm }),
  )
  const joins = orderedWires
    .filter(
      (wire) =>
        Math.abs(wire.lateralOffsetMm - mergedWire.lateralOffsetMm) >
        UNION_TOLERANCE_MM,
    )
    .flatMap((wire) =>
      [longitudinalMinMm, longitudinalMaxMm].map((positionMm) => ({
        sourceTraceId: wire.sourceTraceId,
        pcbTraceId: wire.pcbTraceId,
        fromPoint: getWirePoint({ wire, positionMm }),
        toPoint: getWirePoint({ wire: mergedWire, positionMm }),
      })),
    )
  const merged: TraceWire = { ...mergedWire, startPoint, endPoint, joins }
  const contributingPcbTraceIds = [
    ...new Set(orderedWires.map(({ pcbTraceId }) => pcbTraceId)),
  ]
  if (contributingPcbTraceIds.length > 1)
    return { ...merged, contributingPcbTraceIds }
  return merged
}
