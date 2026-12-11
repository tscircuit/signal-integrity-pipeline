import type { ConnectivityMap } from "circuit-json-to-connectivity-map"
import type { SourceNetId, SourcePortId } from "../board"

/** Canonical connectivity-map net, or the original port/net for an isolated endpoint. */
export function netKey({
  connectivity,
  id,
}: {
  connectivity: ConnectivityMap
  id: SourcePortId | SourceNetId
}): string {
  return connectivity.getNetConnectedToId(id) ?? id
}
