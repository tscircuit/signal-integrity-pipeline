import { cju } from "@tscircuit/circuit-json-util"
import {
  type CircuitJson,
  indexPlanPorts,
  type PlanVisualScene,
  type SimulationPcbDriverReceiverChannel,
  type SimulationPcbTransientChannelSimulation,
  type SourcePortId,
} from "../../board"
import { Diagnostic } from "../../kernel"
import type { Experiment } from "../../model"
import { buildSceneDiagnostic } from "./build-scene-diagnostic"
import { buildEndpoints } from "./endpoints"
import { resolvePlanFault } from "./fault"
import { getPlanTitle } from "./get-plan-title"
import { indexRoutedEvidence } from "./index-routed-evidence"
import { listDeclaredPaths } from "./list-declared-paths"
import { buildPathRows } from "./rows"
import { selectPlanAttempt } from "./select-plan-attempt"
import { summarizePlan } from "./summary"
import { type PlanTopology, resolvePlanTopology } from "./visual-topology"

/** The declaration and original diagnostic captured before the solver reports a failure. */
export interface FailedPlanAttempt {
  channelSimulation?: SimulationPcbTransientChannelSimulation
  error: unknown
}

/** A declared driver/receiver pair, keeping differential polarity. */
export interface PlanPath {
  channelName: string
  simulationPcbDriverReceiverChannelId: SimulationPcbDriverReceiverChannel["simulation_pcb_driver_receiver_channel_id"]
  legLabel: string
  fromSourcePortId: SourcePortId
  toSourcePortId: SourcePortId
}

/** Build the drawing data for the latest planning attempt. */
export function buildPlanVisualScene({
  circuitJson,
  plan,
  failed,
  error,
  solved,
}: {
  circuitJson: CircuitJson
  plan?: Experiment
  failed?: FailedPlanAttempt
  error: string | null
  solved: boolean
}): PlanVisualScene {
  const db = cju([...circuitJson])
  const { simulationPcbTransientChannelSimulationId, simulationName } =
    selectPlanAttempt({ plan, failed })
  const channels = db.simulation_pcb_driver_receiver_channel
    .list()
    .filter(
      (channel) =>
        channel.simulation_pcb_transient_channel_simulation_id ===
        simulationPcbTransientChannelSimulationId,
    )
  const paths = listDeclaredPaths(channels)
  const ports = indexPlanPorts(db)
  const labels = new Map(
    [...ports].map(([sourcePortId, port]) => [sourcePortId, port.label]),
  )
  let topology: PlanTopology | undefined
  if (plan && !failed)
    topology = resolvePlanTopology({
      plan,
      paths,
      placedSourcePortIds: new Set(ports.keys()),
    })
  let issue = topology?.issue
  if (failed?.error instanceof Diagnostic) issue = failed.error
  const { partiallyRoutedSourcePortIds, existingSourceTraceIds } =
    indexRoutedEvidence({ db, paths })
  const fault = resolvePlanFault({
    db,
    issue,
    paths,
    topology,
    partiallyRoutedSourcePortIds,
  })
  const diagnostic = buildSceneDiagnostic({
    error,
    failed,
    issue,
    paths,
    topology,
    fault,
    db,
  })
  const endpoints = buildEndpoints({ paths, topology, labels })
  const copperScope = topology && plan?.scope
  let summary: PlanVisualScene["summary"]
  if (!diagnostic && topology)
    summary = summarizePlan({
      topology,
      db,
      nearbyGapMm: copperScope?.nearbyGapMm,
    })
  let traceFaultKind: PlanVisualScene["traceFaultKind"]
  if (issue?.code === "channel_fanout") {
    traceFaultKind = "loop"
    if ("rejections" in issue) traceFaultKind = "branch"
  }
  return {
    db,
    ports,
    title: getPlanTitle({
      simulationName,
      hasDiagnostic: diagnostic !== undefined,
      hasPlan: plan !== undefined,
      solved,
    }),
    diagnostic,
    copperScope,
    summary,
    traces: topology?.traces || [],
    endpoints,
    overlays: [...(topology?.overlays || []), ...fault.overlays],
    rows: buildPathRows({ topology, paths, fault, db }),
    traceFaultKind,
    faultSourcePortIds: fault.sourcePortIds,
    faultSourceTraceIds: fault.sourceTraceIds,
    existingSourceTraceIds,
  }
}
