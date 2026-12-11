import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import { getPinName, type PlanVisualScene } from "../../board"
import { describeExtraTraces } from "./describe-extra-traces"
import { describeSeriesPart } from "./describe-series-part"
import { findPinPart } from "./find-pin-part"
import { formatCount } from "./format-count"
import { formatMillimeters } from "./format-millimeters"
import { getSegmentKey } from "./get-segment-key"
import { joinParts } from "./join-parts"
import type { PlanTopology } from "./visual-topology"

/** Summarize the signal routes and provide scope wording for a cropped copper area. */
export function summarizePlan({
  topology,
  db,
  nearbyGapMm,
}: {
  topology: PlanTopology
  db: CircuitJsonUtilObjects
  nearbyGapMm?: number
}): PlanVisualScene["summary"] {
  const signals = [
    ...new Set(topology.paths.map(({ channelName }) => channelName)),
  ]
  if (!signals.length) return
  const receivers = [
    ...new Set(
      topology.paths.map(
        ({ toSourcePortId }) =>
          findPinPart({ sourcePortId: toSourcePortId, db })?.name ||
          getPinName({ sourcePortId: toSourcePortId, db }),
      ),
    ),
  ]
  const pathSegments = [
    ...new Map(
      topology.paths.flatMap(({ pathSegments }) =>
        pathSegments.map((segment) => [getSegmentKey(segment), segment]),
      ),
    ).values(),
  ]
  const traceCount = pathSegments.filter(({ kind }) => kind === "trace").length
  const series = pathSegments.filter(({ kind }) => kind === "series")
  const idealConnectionCount = pathSegments.filter(
    ({ kind }) => kind === "ideal",
  ).length
  const phrases: string[] = []
  if (traceCount)
    phrases.push(formatCount({ count: traceCount, noun: "trace" }))
  if (series.length === 1)
    phrases.push(
      `series ${describeSeriesPart({ fromSourcePortId: series[0].fromSourcePortId, db })}`,
    )
  else if (series.length)
    phrases.push(formatCount({ count: series.length, noun: "series part" }))
  if (idealConnectionCount)
    phrases.push(
      formatCount({ count: idealConnectionCount, noun: "ideal connection" }),
    )

  let headline = `${signals.length} signals reach ${formatCount({ count: receivers.length, noun: "receiver" })}`
  let route = ` across ${formatCount({ count: traceCount, noun: "trace" })}`
  if (series.length || idealConnectionCount)
    route = ` through ${joinParts(phrases)}`
  if (signals.length === 1) {
    let targets = formatCount({ count: receivers.length, noun: "receiver" })
    if (receivers.length <= 2) targets = joinParts(receivers)
    headline = `${signals[0]} reaches ${targets}`
    route = ""
    if (phrases.length) route = ` through ${joinParts(phrases)}`
  }
  const extras = describeExtraTraces({ topology, db })
  if (signals.length === 1) headline += route
  const summary = { text: `${headline}.` }
  if (extras) summary.text = headline + extras
  else if (signals.length > 1) summary.text = `${headline}${route}.`
  if (nearbyGapMm === undefined) return summary
  return {
    ...summary,
    scopedText: `${summary.text} Copper search gap: ${formatMillimeters(nearbyGapMm)}.`,
  }
}
