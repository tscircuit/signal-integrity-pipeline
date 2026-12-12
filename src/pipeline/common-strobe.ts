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
      trial.minimumAfterSeconds === undefined
    )
      return undefined
    margin = Math.min(margin, trial.minimumDataMarginV)
    before = Math.min(before, trial.minimumBeforeSeconds)
    after = Math.min(after, trial.minimumAfterSeconds)
  }
  return {
    ...first,
    minimumDataMarginV: margin,
    minimumBeforeSeconds: before,
    minimumAfterSeconds: after,
  }
}
