import { PANEL_GRADING_POWER } from "./build-edge-panels-shared"

/** Quartic grading resolves the integrable corner charge singularity. */
export function calculatePanelFraction({
  i,
  steps,
}: {
  i: number
  steps: number
}): number {
  const start = i ** PANEL_GRADING_POWER
  const end = (steps - i) ** PANEL_GRADING_POWER
  return start / (start + end)
}
