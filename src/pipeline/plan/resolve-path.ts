import {
  type CircuitNodes,
  findReceiverPath,
  type ReceiverGraphs,
} from "../../simulation"
import type { PlanPath } from "./visual"
import type { PlanPathSegment, ResolvedPlanPath } from "./visual-topology"

/** Orient each connection and join adjacent contacts in the same ideal group. */
export function resolvePath({
  path,
  graphs,
  spiceNodeNamesBySourceContactId,
}: {
  path: PlanPath
  graphs: ReceiverGraphs
  spiceNodeNamesBySourceContactId: CircuitNodes["mapping"]
}): ResolvedPlanPath {
  const edges = findReceiverPath({
    graphs,
    fromSourcePortId: path.fromSourcePortId,
    toSourcePortId: path.toSourcePortId,
    allowUnroutedTraces: true,
  })
  const pathSegments: PlanPathSegment[] = []
  let current = path.fromSourcePortId
  for (const {
    fromSourcePortId: firstSourcePortId,
    toSourcePortId: secondSourcePortId,
    sourceTraceId,
  } of edges || []) {
    let fromSourcePortId = firstSourcePortId
    let toSourcePortId = secondSourcePortId
    if (
      current === toSourcePortId ||
      (current !== fromSourcePortId &&
        spiceNodeNamesBySourceContactId[current] !==
          spiceNodeNamesBySourceContactId[fromSourcePortId] &&
        spiceNodeNamesBySourceContactId[current] ===
          spiceNodeNamesBySourceContactId[toSourcePortId])
    ) {
      fromSourcePortId = secondSourcePortId
      toSourcePortId = firstSourcePortId
    }
    if (current !== fromSourcePortId)
      pathSegments.push({
        kind: "ideal",
        fromSourcePortId: current,
        toSourcePortId: fromSourcePortId,
      })
    if (sourceTraceId === undefined)
      pathSegments.push({ kind: "series", fromSourcePortId, toSourcePortId })
    else
      pathSegments.push({
        kind: "trace",
        sourceTraceId,
        fromSourcePortId,
        toSourcePortId,
      })
    current = toSourcePortId
  }
  if (edges && current !== path.toSourcePortId)
    pathSegments.push({
      kind: "ideal",
      fromSourcePortId: current,
      toSourcePortId: path.toSourcePortId,
    })
  return { ...path, pathSegments }
}
