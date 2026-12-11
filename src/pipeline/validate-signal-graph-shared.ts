import type { PcbPort, PcbTrace, SourceTrace } from "circuit-json"
import type { SourceNetId, SourcePortId } from "../board"
import type { CopperPointKey } from "./topology-copper"

/** Copper reachable from the declared endpoints on each side of a differential pair. */
interface DifferentialCopper {
  positive: ReadonlySet<CopperPointKey>
  negative: ReadonlySet<CopperPointKey>
}

/** Junctions physically reachable from a channel endpoint. */
type ReachableCopper = Set<CopperPointKey>

/** Look up the complete connected copper net for each junction. */
type CopperNets = Record<CopperPointKey, CopperPointKey[]>

/** Readable names for the ports of validated channel endpoints. */
type PortNames = Record<SourcePortId, string>

/** Source records in the routed copper graph. */
interface SelectedCopper {
  selected: ReadonlySet<SourcePortId | SourceNetId>
  traceIds: ReadonlySet<SourceTrace["source_trace_id"]>
  traces: readonly PcbTrace[]
  ports: readonly PcbPort[]
}

/** A driver starts a routed path with at most one physical edge. */
const MAX_DRIVER_NEIGHBORS = 1

/** A linear junction can have one incoming and one outgoing connection. */
const MAX_PATH_NEIGHBORS = 2

export {
  type SelectedCopper,
  type CopperNets,
  type ReachableCopper,
  type DifferentialCopper,
  type PortNames,
  MAX_DRIVER_NEIGHBORS,
  MAX_PATH_NEIGHBORS,
}
