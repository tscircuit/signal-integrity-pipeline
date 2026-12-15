import { snapshot } from "../kernel"
import type { Experiment } from "../model"
import { isDeeplyFrozen } from "./is-deeply-frozen"

/** Read mutable caller inputs once without duplicating already frozen planning values. */
export function captureInput(input: Experiment): Experiment {
  const captured = {
    ...input,
    materials: snapshot(input.materials),
    requiredSourcePortIds: snapshot(input.requiredSourcePortIds),
  }
  if (!isDeeplyFrozen(input.circuitJson))
    captured.circuitJson = snapshot(input.circuitJson)
  if (!isDeeplyFrozen(input.scope)) captured.scope = snapshot(input.scope)
  return Object.freeze(captured)
}
