import type { ChannelSegment } from "./validate-channel-bridge"

/** List the physical contacts that identify a closed path. */
export function describeSegmentPath(
  segments: readonly ChannelSegment[],
): string {
  return segments
    .map(
      ({ sourceTraceId, fromSourcePortId, toSourcePortId }) =>
        `${sourceTraceId ?? "series passive"} (${fromSourcePortId} to ${toSourcePortId})`,
    )
    .join(", ")
}
