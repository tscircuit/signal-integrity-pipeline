import type { IbisCorner } from "@tscircuit/ibis-to-spice"
import {
  type CircuitJson,
  channelCopperScope,
  sourceNetMembers,
} from "../board"
import { type IbisSources, inspectPins } from "../buffers"
import type { ScopedSignalPins } from "./scoped-signal-pins"
import type { SignalPins } from "./signal-pins"

/** Scope the copper and inspect retained pins in addition to the declared endpoints. */
export function scopeSignalPins({
  circuit,
  sources,
  corner,
  nearbyGapMm,
  signalPins,
}: {
  circuit: CircuitJson
  corner?: IbisCorner
  sources: IbisSources
  nearbyGapMm?: number
  signalPins: SignalPins
}): ScopedSignalPins {
  const { connectivity, topology, reference, rails, endpointIds } = signalPins
  const copperScope = channelCopperScope({
    circuit,
    connectivity,
    channelSourceIds: new Set(topology.keys()),
    referenceSourceIds: sourceNetMembers({ connectivity, memberId: reference }),
    railSourceIds: rails,
    distanceMm: nearbyGapMm,
  })
  const retained = new Set(copperScope.extractedSourceIds)
  const ports = new Set([...retained].filter((port) => !rails.has(port)))
  for (const port of endpointIds) ports.add(port)
  const pins = inspectPins({ circuit, sources, corner, ports })
  return { copperScope, retained, pins }
}
