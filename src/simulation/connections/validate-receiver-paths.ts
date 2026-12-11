import type { Channel } from "../../model"
import { fail } from "../diagnostics"
import type { CircuitNodes } from "../types"
import { getRecordSubjects } from "./get-record-subjects"

/** Validate receiver paths separately from their constituent physical traces. */
export function validateReceiverPaths({
  receiverPaths,
  node,
}: {
  receiverPaths: readonly Channel[]
  node: CircuitNodes["node"]
}): void {
  for (const {
    channelName,
    fromSourcePortId,
    toSourcePortId,
    sourceTraceId,
    sourceTraceIds,
  } of receiverPaths) {
    const fromSpiceNode = node(fromSourcePortId)
    const toSpiceNode = node(toSourcePortId)
    const traces = sourceTraceIds ?? [sourceTraceId]
    const path = traces.join(", ")
    if (fromSpiceNode === "0" || toSpiceNode === "0")
      fail(
        "channel_short",
        `${channelName}: endpoints ${fromSourcePortId} and ${toSourcePortId} include a ground contact on routed path ${path}`,
        {
          subjects: getRecordSubjects([
            fromSourcePortId,
            toSourcePortId,
            ...traces,
          ]),
        },
      )
    if (fromSpiceNode === toSpiceNode)
      fail(
        "channel_short",
        `${channelName}: endpoints ${fromSourcePortId} and ${toSourcePortId} share an ideal group across routed path ${path}`,
        {
          subjects: getRecordSubjects([
            fromSourcePortId,
            toSourcePortId,
            ...traces,
          ]),
        },
      )
  }
}
