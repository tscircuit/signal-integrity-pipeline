import { sha256 } from "../kernel"
import type { Board, Control, Experiment } from "../model"

/** One probe's identity and thresholds as they enter strobe timing. */
type Observation = readonly unknown[]

/**
 * Hash everything that makes two runs' strobe timing comparable: accuracy,
 * the channel's controls, whether receivers were recorded at their dies, and
 * each probe's identity and thresholds.
 */
export function timingInputsSha256({
  accuracy,
  control,
  modeling,
  observations,
}: {
  accuracy: Board["accuracy"]
  control: Control | undefined
  modeling: Experiment["modeling"]
  observations: readonly Observation[]
}): string {
  return sha256(
    JSON.stringify([
      accuracy ?? "standard",
      control,
      modeling.probeAtReceiverDie === true,
      observations,
    ]),
  )
}
