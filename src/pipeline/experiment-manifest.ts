import { hashIbisSource } from "../buffers"
import { type Artifact, rootScope } from "../kernel"
import type { Board, Experiment } from "../model"
import { compareNames } from "./signal-names"

/** Record the planned simulations and their exact IBIS source hashes. */
export function experimentManifest({
  experiments,
  input,
}: {
  experiments: readonly Experiment[]
  input: Board
}): Artifact {
  const {
    ibisSources,
    accuracy = "standard",
    ibisCorner,
    supplyImpedance,
  } = input
  const channelSimulations = experiments.map(
    ({ id, name, warnings, modeling }) => ({
      simulationPcbTransientChannelSimulationId: id,
      name,
      probeAtReceiverDie: modeling.probeAtReceiverDie === true,
      warnings,
    }),
  )
  const assetPaths = Object.keys(ibisSources).sort((a, b) =>
    compareNames({ a, b }),
  )
  const models = Object.fromEntries(
    assetPaths.map((assetPath) => [
      assetPath,
      hashIbisSource({ sources: ibisSources, path: assetPath }),
    ]),
  )
  return Object.freeze(
    rootScope("pipeline").json("transient-channel-simulation-plan.json", {
      channelSimulations,
      models,
      accuracy,
      ibisCorner,
      ibisSwitchingCoefficientTolerance:
        input.ibisSwitchingCoefficientTolerance ?? 0,
      referenceEdgeLimitMm: input.referenceEdgeLimitMm,
      viaCoaxDiameterMm: input.viaCoaxDiameterMm,
      materials: experiments[0]?.materials,
      supplyImpedance,
    }),
  )
}
