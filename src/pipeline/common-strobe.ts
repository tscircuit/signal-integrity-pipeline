import type { StrobeTiming } from "./strobe-timing"

/** Lower bounds on available time across equally covered, unambiguous clock captures. */
export function commonStrobe(
  trials: readonly (StrobeTiming | undefined)[],
): StrobeTiming | undefined {
  const first = trials[0]
  if (!first) return undefined
  let before = Infinity
  let after = Infinity
  let margin = Infinity
  for (const trial of trials) {
    if (
      !trial ||
      trial.clockProbe !== first.clockProbe ||
      trial.clockCheck !== first.clockCheck ||
      trial.differentialThresholdV !== first.differentialThresholdV ||
      trial.periodSeconds !== first.periodSeconds ||
      trial.completeEdges !== first.completeEdges ||
      trial.ambiguousEdges ||
      trial.missedEdges ||
      trial.minimumDataMarginV === undefined ||
      trial.minimumBeforeSeconds === undefined ||
      trial.minimumAfterSeconds === undefined ||
      !Number.isFinite(trial.minimumDataMarginV) ||
      !Number.isFinite(trial.minimumBeforeSeconds) ||
      !Number.isFinite(trial.minimumAfterSeconds)
    )
      return undefined
    margin = Math.min(margin, trial.minimumDataMarginV)
    before = Math.min(before, trial.minimumBeforeSeconds)
    after = Math.min(after, trial.minimumAfterSeconds)
  }
  const result = {
    ...first,
    minimumDataMarginV: margin,
    minimumBeforeSeconds: before,
    minimumAfterSeconds: after,
  }
  for (const key of [
    "minimumClockDelaySeconds",
    "maximumClockDelaySeconds",
    "peakToPeakClockDelaySeconds",
  ] as const) {
    const values = trials.flatMap((trial) => trial?.[key] ?? [])
    if (values.length !== trials.length) delete result[key]
    else if (key === "minimumClockDelaySeconds")
      result[key] = Math.min(...values)
    else result[key] = Math.max(...values)
  }
  return result
}
