import {
  endpointPorts,
  type SimulationPcbDriverReceiverChannel,
} from "../../board"
import { fail } from "../diagnostics"
import type { CircuitNodes } from "../types"
import { getRecordSubjects } from "./get-record-subjects"

/** Check declared signal contacts even when a channel has no routed traces. */
export function validateSingleEndedGround({
  channels,
  node,
}: {
  channels: readonly SimulationPcbDriverReceiverChannel[]
  node: CircuitNodes["node"]
}): void {
  for (const { name, driver, receivers } of channels) {
    if (!("source_port_id" in driver)) continue
    const groundedSourcePortId = [
      driver.source_port_id,
      ...receivers.flatMap(endpointPorts),
    ].find((sourcePortId) => node(sourcePortId) === "0")
    if (groundedSourcePortId !== undefined)
      fail(
        "channel_short",
        `${name}: contact ${groundedSourcePortId} is shorted to ground`,
        { subjects: getRecordSubjects([groundedSourcePortId]) },
      )
  }
}
