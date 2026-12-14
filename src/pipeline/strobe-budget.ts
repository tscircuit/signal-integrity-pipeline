import { commonStrobe } from "./common-strobe"
import { fail } from "./diagnostics"
import type { RoutedChannelSimulationView } from "./routed-pipeline"

/** Signed slack at the received phase and the interval of clock shifts preserving both requirements. */
export type StrobeBudget =
  | {
      status: "unavailable"
      reason: "rail-range" | "resolution" | "coverage" | "strobe"
    }
  | {
      status: "evaluated"
      resolution: "unchecked" | "stable"
      setupSlackSeconds: number
      holdSlackSeconds: number
      shiftSeconds?: { earliest: number; latest: number }
    }

/** Deduct caller-supplied requirements and bounded relative edge uncertainty from all observed intervals. */
export function strobeBudget({
  channels,
  probe,
  setupSeconds,
  holdSeconds,
  uncertaintySeconds,
}: {
  channels: readonly RoutedChannelSimulationView[]
  probe: string | readonly string[]
  setupSeconds: number
  holdSeconds: number
  uncertaintySeconds: number
}): StrobeBudget {
  const first = channels[0]
  if (!first) return { status: "unavailable", reason: "coverage" }
  for (const [id, value] of Object.entries({
    setupSeconds,
    holdSeconds,
    uncertaintySeconds,
  })) {
    if (!Number.isFinite(value) || value < 0)
      fail("simulation_timing", `${id} must be finite and nonnegative`, {
        subjects: [{ kind: "option", id }],
      })
  }
  const trials = []
  let names: readonly string[]
  if (typeof probe === "string") names = [probe]
  else names = probe
  if (!names.length || new Set(names).size !== names.length)
    return { status: "unavailable", reason: "coverage" }
  for (const channel of channels) {
    const check = channel.resolutionCheck
    if (
      check?.outsideRailRange ||
      channel.measurements.some((m) => m.railRange?.outside)
    )
      return { status: "unavailable", reason: "rail-range" }
    if (check && check.status !== "stable")
      return { status: "unavailable", reason: "resolution" }
    if (
      channel.id !== first.id ||
      !channel.timingInputsSha256 ||
      channel.timingInputsSha256 !== first.timingInputsSha256 ||
      check?.thresholdV !== first.resolutionCheck?.thresholdV ||
      channel.compiled.durationSeconds !== first.compiled.durationSeconds ||
      check?.status !== first.resolutionCheck?.status
    )
      return { status: "unavailable", reason: "coverage" }
    for (const name of names) {
      const index = channel.capture.probes.findIndex((p) => p.name === name)
      const port = first.capture.probes.find(
        (p) => p.name === name,
      )?.sourcePortId
      if (
        index < 0 ||
        channel.measurements[index]?.name !== name ||
        (check && check.probes[index]?.name !== name) ||
        channel.capture.probes[index].sourcePortId !== port
      )
        return { status: "unavailable", reason: "coverage" }
      if (check) trials.push(check.probes[index]?.commonStrobe)
      else trials.push(channel.measurements[index]?.strobe)
    }
  }
  const shared = commonStrobe(trials)
  if (
    !shared ||
    shared.minimumBeforeSeconds === undefined ||
    shared.minimumAfterSeconds === undefined
  )
    return { status: "unavailable", reason: "strobe" }
  const setupSlackSeconds =
    shared.minimumBeforeSeconds - setupSeconds - uncertaintySeconds
  const holdSlackSeconds =
    shared.minimumAfterSeconds - holdSeconds - uncertaintySeconds
  const result: StrobeBudget = {
    status: "evaluated",
    resolution: "unchecked",
    setupSlackSeconds,
    holdSlackSeconds,
  }
  if (first.resolutionCheck) result.resolution = "stable"
  // A later sampling instant adds setup time and consumes equal hold time.
  if (-setupSlackSeconds <= holdSlackSeconds)
    result.shiftSeconds = {
      earliest: -setupSlackSeconds,
      latest: holdSlackSeconds,
    }
  return result
}
