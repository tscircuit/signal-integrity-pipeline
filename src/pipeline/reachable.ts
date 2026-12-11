import type { CopperPointKey } from "./topology-copper"
import type {
  CopperNets,
  ReachableCopper,
} from "./validate-signal-graph-shared"

/** Read every junction on the nets of the given terminals. */
export function reachable({
  starts,
  nets,
}: {
  starts: CopperPointKey[]
  nets: CopperNets
}): ReachableCopper {
  return new Set(starts.flatMap((key) => nets[key]))
}
