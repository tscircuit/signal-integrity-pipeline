import { snapshot } from "../kernel"
import type { Board, Experiment } from "../model"
import type { ValidatedChannelSimulation } from "./plan/input"
import { resolveReceiverTracePaths } from "./resolve-receiver-paths"
import { prepareChannelSimulation } from "./signals"
import { resolutions } from "./transient-channel-simulation-plan-shared"

/** Lower a validated declaration into one routed experiment. */
export function buildExperiment({
  input,
  nearbyGapMm,
  validatedChannelSimulation,
}: {
  input: Board
  nearbyGapMm: number
  validatedChannelSimulation: ValidatedChannelSimulation
}): Experiment {
  const { channelSimulation, simulationPcbTransientChannelSimulationId } =
    validatedChannelSimulation
  const resolution =
    input.accuracy === "checked"
      ? resolutions.refined
      : resolutions[input.accuracy ?? "standard"]
  const prepared = prepareChannelSimulation({
    resolution,
    ibisCorner: input.ibisCorner,
    boardCircuitJson: input.circuitJson,
    sources: input.ibisSources,
    ...validatedChannelSimulation,
    nearbyGapMm,
    captureDrivers: input.captureDrivers,
    disabledAggressorPorts: input.disabledAggressorPorts,
  })
  const artifactPrefix = `channelSimulations/${simulationPcbTransientChannelSimulationId}`
  const circuitJson = snapshot(prepared.circuit)
  const { copperScope, traceContacts, ...modeling } = prepared.settings
  const requiredSourcePortIds = Object.freeze([
    ...new Set(
      traceContacts.flatMap(({ fromSourcePortId, toSourcePortId }) => [
        fromSourcePortId,
        toSourcePortId,
      ]),
    ),
  ])
  const receiverPaths = snapshot(
    resolveReceiverTracePaths({ prepared, traceContacts }),
  )
  return Object.freeze({
    id: simulationPcbTransientChannelSimulationId,
    name: channelSimulation.name ?? simulationPcbTransientChannelSimulationId,
    circuitJson,
    scope: snapshot(copperScope),
    requiredSourcePortIds,
    receiverPaths,
    traceContacts: snapshot(traceContacts),
    modeling: snapshot({
      ...modeling,
      ibisCorner: input.ibisCorner,
      probeAtReceiverDie: channelSimulation.probe_at_receiver_die,
      supplyImpedance: input.supplyImpedance,
    }),
    controls: snapshot(prepared.controls),
    panelsPerEdge: resolution.panels,
    timing: Object.freeze({
      panels: resolution.panels,
      fastestEdgeSeconds: prepared.fastestEdgeSeconds,
      refinement: resolution.refinement,
    }),
    warnings: snapshot(prepared.warnings || []),
    artifactPrefix,
    ibisSwitchingCoefficientTolerance: input.ibisSwitchingCoefficientTolerance,
    ibisSources: input.ibisSources,
    materials: input.materials,
  })
}
