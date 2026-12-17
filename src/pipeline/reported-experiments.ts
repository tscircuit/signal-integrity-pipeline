import type { Experiment } from "../model"

/** Keep the first experiment of each channel simulation; resolution trials list the base run before its checks. */
export function reportedExperiments({
  experiments,
}: {
  experiments: readonly Experiment[]
}): Experiment[] {
  const seenIds = new Set<Experiment["id"]>()
  const reported: Experiment[] = []
  for (const experiment of experiments) {
    if (seenIds.has(experiment.id)) continue
    seenIds.add(experiment.id)
    reported.push(experiment)
  }
  return reported
}
