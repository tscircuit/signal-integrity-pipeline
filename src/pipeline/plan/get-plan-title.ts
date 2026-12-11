/** Describe the plan stage without claiming that binding or simulation has run. */
export function getPlanTitle({
  simulationName,
  hasDiagnostic,
  hasPlan,
  solved,
}: {
  simulationName?: string
  hasDiagnostic: boolean
  hasPlan: boolean
  solved: boolean
}): string {
  if (hasDiagnostic) return `${simulationName || "Plan"}: can't simulate`
  if (hasPlan && simulationName) return `${simulationName}: plan ready`
  if (hasPlan) return "Plan: ready"
  if (solved) return "Plan: no signals to simulate"
  return "Plan: waiting to run"
}
