import type { Experiment } from "../../model"
import type { FailedPlanAttempt } from "./visual"
import type { PlanAttemptSelection } from "./visual-shared"

/** A failed attempt takes precedence over any previously completed plan. */
export function selectPlanAttempt({
  plan,
  failed,
}: {
  plan?: Experiment
  failed?: FailedPlanAttempt
}): PlanAttemptSelection {
  let simulationPcbTransientChannelSimulationId = plan?.id
  let name = plan?.name
  if (failed) {
    simulationPcbTransientChannelSimulationId =
      failed.channelSimulation?.simulation_pcb_transient_channel_simulation_id
    name = failed.channelSimulation?.name
  }
  let simulationName = name
  if (name === simulationPcbTransientChannelSimulationId)
    simulationName = undefined
  return { simulationPcbTransientChannelSimulationId, simulationName }
}
