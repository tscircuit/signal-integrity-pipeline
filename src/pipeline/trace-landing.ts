import type { SourcePortId, SourceTraceId } from "../board"

/** What the net end of a routed port-to-net trace touches: a pad or another routed trace. */
export type TraceLanding =
  | { kind: "port"; sourcePortId: SourcePortId }
  | { kind: "trace"; sourceTraceId: SourceTraceId }
