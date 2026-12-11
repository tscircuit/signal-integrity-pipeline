import type { DiagnosticSubject } from "../../kernel"
import type { ChannelSegment } from "./validate-channel-bridge"

/** Attach the path’s trace and port IDs to its diagnostic. */
export function getSegmentSubjects(
  segments: readonly ChannelSegment[],
): DiagnosticSubject[] {
  const recordIds = new Set(
    segments.flatMap(({ fromSourcePortId, toSourcePortId, sourceTraceId }) =>
      [fromSourcePortId, toSourcePortId, sourceTraceId].filter(
        (id) => id !== undefined,
      ),
    ),
  )
  return [...recordIds].map((id) => ({ kind: "record", id }))
}
