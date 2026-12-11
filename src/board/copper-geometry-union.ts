import type { cju } from "@tscircuit/circuit-json-util"
import type { ConnectivityMap } from "./connectivity"
import { getDirectionKey } from "./copper/get-direction-key"
import type { WireGroup } from "./copper/group-wires-by-gap"
import type { WireChord } from "./copper-geometry-simplify"
import type { TraceWire } from "./copper-geometry-types"
import { getTraceNetKey } from "./get-trace-net-key"
import { getWireOrientation } from "./get-wire-orientation"
import { groupConnectedWires } from "./group-connected-wires"
import type { SourceTraceId } from "./ids"
import { unionWireGroup } from "./union-wire-group"

type CopperGroupKey = string

/** A union interval and the chords that contribute copper to it. */
export interface UnionedWire {
  wire: TraceWire
  contributingWires: WireGroup
}

/** Union touching, parallel same-net conductors and keep their lateral joins. */
export function unionWires({
  chords,
  db,
  connectivity,
}: {
  chords: WireChord[]
  db: ReturnType<typeof cju>
  connectivity: ConnectivityMap
}): UnionedWire[] {
  const netKeys = new Map<SourceTraceId, string>()
  const groups = new Map<CopperGroupKey, TraceWire[]>()
  for (const { wire } of chords) {
    let netKey = netKeys.get(wire.sourceTraceId)
    if (netKey === undefined) {
      const sourceTrace = db.source_trace.get(wire.sourceTraceId)
      if (!sourceTrace)
        throw new Error(
          `${wire.pcbTraceId}: missing source trace ${wire.sourceTraceId}`,
        )
      netKey = getTraceNetKey({ sourceTrace, connectivity })
      netKeys.set(wire.sourceTraceId, netKey)
    }
    const key = JSON.stringify([
      netKey,
      wire.layer,
      getDirectionKey(wire.direction),
    ])
    const group = groups.get(key)
    if (group) group.push(wire)
    else groups.set(key, [wire])
  }
  const mergedWires = [...groups.values()].flatMap((group) =>
    [...groupConnectedWires(group)].flatMap(unionWireGroup),
  )
  mergedWires.sort(({ wire: first }, { wire: second }) => {
    if (first.wireIndex !== second.wireIndex)
      return first.wireIndex - second.wireIndex
    return (
      getWireOrientation(chords[first.wireIndex].wire) *
      (first.longitudinalMinMm - second.longitudinalMinMm)
    )
  })
  return mergedWires.map((merged, wireIndex) => ({
    ...merged,
    wire: { ...merged.wire, wireIndex },
  }))
}
