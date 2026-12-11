import { hashIbisSource } from "../buffers"
import { type Artifact, rootScope } from "../kernel"
import type { Board, Experiment } from "../model"
import { compareNames } from "./signal-names"

/** Record the planned simulations and their exact IBIS source hashes. */
export function experimentManifest({
  experiments,
  ibisSources,
}: {
  experiments: readonly Experiment[]
  ibisSources: Board["ibisSources"]
}): Artifact {
  const channelSimulations = experiments.map(({ id, name, warnings }) => ({
    simulationPcbTransientChannelSimulationId: id,
    name,
    warnings,
  }))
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
    }),
  )
}
