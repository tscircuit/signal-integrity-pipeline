import type { SourcePortId } from "../board"
import { type InspectedPin, referenceVoltages } from "../buffers"
import { fail } from "./diagnostics"

/** Largest pulldown reference voltage still read as the die ground. */
const DIE_GROUND_TOLERANCE_V = 1e-8

/**
 * A receiver measured at its die reads against its pulldown die node, which
 * is the ideal die ground only when the IBIS pulldown reference is 0 V.
 */
export function checkDieGroundReferences({
  pins,
  receiverPorts,
}: {
  pins: ReadonlyMap<SourcePortId, InspectedPin>
  receiverPorts: readonly SourcePortId[]
}): void {
  for (const port of receiverPorts) {
    const pin = pins.get(port)
    if (!pin)
      fail("simulation_reference", `${port}: receiver has no IBIS model`, {
        subjects: [{ kind: "record", id: port }],
      })
    const { pulldown } = referenceVoltages(pin)
    if (Math.abs(pulldown) > DIE_GROUND_TOLERANCE_V)
      fail(
        "simulation_reference",
        `${port}: probeAtReceiverDie measures against the die ground, but this receiver's IBIS pulldown reference is ${pulldown} V.`,
        { subjects: [{ kind: "record", id: port }] },
      )
  }
}
