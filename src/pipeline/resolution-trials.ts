import type { Experiment } from "../model"

/** Next spatial grid after the 18-panel refined solve. */
const CHECK_PANELS = 24
const FACTOR = 2

/** Hold the geometry, drive, loss basis and tolerances fixed while varying one discretization at a time. */
export function resolutionTrials(base: Experiment): Experiment[] {
  const time: Experiment = {
    ...base,
    artifactPrefix: `${base.artifactPrefix}/time`,
    circuitJson: base.circuitJson.map((record) =>
      record.type === "simulation_experiment"
        ? { ...record, time_per_step: record.time_per_step! / FACTOR }
        : record,
    ),
  }
  const space: Experiment = {
    ...base,
    artifactPrefix: `${base.artifactPrefix}/space`,
    panelsPerEdge: CHECK_PANELS,
    timing: {
      ...base.timing,
      panels: CHECK_PANELS,
      refinement: base.timing.refinement * FACTOR,
    },
  }
  return [base, time, space]
}
