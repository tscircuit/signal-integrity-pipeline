import { crossesDifferentialLegs, type PassiveBridge } from "../board"
import type { CopperGraph, CopperTerminals } from "./topology-copper"
import type { DifferentialCopper } from "./validate-signal-graph-shared"

/** Add series connections through passives, leaving cross-leg loads outside the routed path. */
export function withPassiveBridges({
  bridges,
  differential,
  graph,
  terminals,
}: {
  bridges: PassiveBridge[]
  differential: DifferentialCopper[]
  graph: CopperGraph
  terminals: CopperTerminals
}): CopperGraph {
  const connected = Object.fromEntries(
    Object.entries(graph).map(([key, neighbors]) => [key, new Set(neighbors)]),
  )
  for (const [pinA, pinB] of bridges) {
    const first = terminals.get(pinA)
    const second = terminals.get(pinB)
    if (!first || !second) continue
    for (const a of first) {
      for (const b of second) {
        if (crossesDifferentialLegs({ from: a, to: b, differential })) continue
        if (a === b) continue
        connected[a].add(b)
        connected[b].add(a)
      }
    }
  }
  return connected
}
