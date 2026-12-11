import type { cju } from "@tscircuit/circuit-json-util"
import type { Copper, Experiment } from "../model"
import { findPadContactWire } from "./copper-geometry-pad-contact"

/** Require every input endpoint to contact modeled copper. */
export function validateRequiredPorts({
  db,
  input,
  geometry,
}: {
  db: ReturnType<typeof cju>
  input: Experiment
  geometry: Copper
}): void {
  for (const sourcePortId of input.requiredSourcePortIds) {
    const pcbPort = db.pcb_port.getWhere({ source_port_id: sourcePortId })
    if (
      pcbPort?.layers.some((layer) =>
        findPadContactWire({
          geometry,
          layer,
          point: [pcbPort.x, pcbPort.y],
          pcbPortId: pcbPort.pcb_port_id,
        }),
      )
    )
      continue
    throw new Error(
      `required endpoint ${sourcePortId} has no physical wire or via contact`,
    )
  }
}
