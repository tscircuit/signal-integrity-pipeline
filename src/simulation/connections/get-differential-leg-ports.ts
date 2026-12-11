import type { SourcePortId } from "../../board"
import { findReceiverPath } from "./find-receiver-path"
import type { ReceiverGraphs } from "./receiver-graphs"
import type { DifferentialLegSourcePortIds } from "./validate-routed-nodes-shared"

/** Include the physical contacts of each graph path on one differential leg. */
export function getDifferentialLegPorts({
  sourcePortIds,
  graphs,
}: {
  sourcePortIds: SourcePortId[]
  graphs: ReceiverGraphs
}): DifferentialLegSourcePortIds {
  const [fromSourcePortId, ...receiverSourcePortIds] = sourcePortIds
  return [
    ...new Set([
      ...sourcePortIds,
      ...receiverSourcePortIds.flatMap((toSourcePortId) =>
        (
          findReceiverPath({
            graphs,
            fromSourcePortId,
            toSourcePortId,
            allowUnroutedTraces: true,
          }) ?? []
        ).flatMap(({ fromSourcePortId, toSourcePortId }) => [
          fromSourcePortId,
          toSourcePortId,
        ]),
      ),
    ]),
  ]
}
