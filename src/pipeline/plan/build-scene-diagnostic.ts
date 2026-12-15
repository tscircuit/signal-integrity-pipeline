import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { PlanVisualScene } from "../../board"
import type { Diagnostic } from "../../kernel"
import { describePlanFailure } from "./describe-plan-failure"
import type { PlanFault } from "./fault"
import type { FailedPlanAttempt, PlanPath } from "./visual"
import type { PlanTopology } from "./visual-topology"

/** Build visible failure text and keep the original diagnostic for hover. */
export function buildSceneDiagnostic({
  error,
  failed,
  issue,
  paths,
  topology,
  fault,
  db,
}: {
  error: string | null
  failed?: FailedPlanAttempt
  issue?: Diagnostic
  paths: readonly PlanPath[]
  topology?: PlanTopology
  fault: PlanFault
  db: CircuitJsonUtilObjects
}): PlanVisualScene["diagnostic"] {
  let message = issue?.message || error
  if (failed?.error instanceof Error) message = failed.error.message
  if (issue?.subjects.some((subject) => subject.kind === "option"))
    message = issue.text
  if (message)
    return {
      text: describePlanFailure({
        issue,
        paths,
        topology,
        fault,
        db,
      }),
      label: message,
    }
}
