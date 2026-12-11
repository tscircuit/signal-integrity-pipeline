import { getIdealGroupId } from "./connections/get-ideal-group-id"
import type { IdealGroups } from "./connections/ideal-groups"
import type { ReceiverConnection } from "./connections/receiver-connection"
import type { ChannelSegment } from "./connections/validate-channel-bridge"

/** Retain the physical contacts when projecting an edge onto ideal groups. */
export function projectReceiverConnection({
  evidence,
  groups,
}: {
  evidence: ChannelSegment
  groups: IdealGroups
}): ReceiverConnection {
  const { fromSourcePortId, toSourcePortId } = evidence
  return {
    fromVertexId: getIdealGroupId({ groups, sourcePortId: fromSourcePortId }),
    toVertexId: getIdealGroupId({ groups, sourcePortId: toSourcePortId }),
    evidence,
  }
}
