import type { DieRail, Probe } from "../../model"

/** Probe each die supply between its pullup and pulldown rails. */
export function dieRailProbes({
  rails,
  offset,
}: {
  rails: readonly DieRail[]
  offset: number
}): Probe[] {
  return rails.map((rail, i) => ({
    name: rail.name,
    simulationVoltageProbeId: rail.simulationVoltageProbeId,
    column: offset + i + 1,
    signalNode: rail.pullupNode,
    referenceNode: rail.pulldownNode,
    signalSourceId: rail.pullupSourceId,
    referenceSourceId: rail.pulldownSourceId,
    dieRailPort: rail.port,
  }))
}
