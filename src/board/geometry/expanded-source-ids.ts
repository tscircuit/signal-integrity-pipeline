import type { ConnectivityMap } from "../connectivity"
import type { PassiveBridge } from "../connectivity/passive-bridges"
import type { SourceConnectionGroup } from "../connectivity/source-connection-group"
import { sourceNetMembers } from "../connectivity/source-net-members"
import type { SourceNetId, SourcePortId } from "../ids"

/** Expand nearby nets in discovery order and include nets reached through passive bridges. */
export function expandedSourceIds({
  nearbySourceIds,
  channelSourceIds,
  connectivity,
  bridges,
}: {
  nearbySourceIds: SourceConnectionGroup
  channelSourceIds: ReadonlySet<SourcePortId | SourceNetId>
  connectivity: ConnectivityMap
  bridges: PassiveBridge[]
}): SourceConnectionGroup {
  const extractedSourceIds = new Set(channelSourceIds)
  for (const id of nearbySourceIds) {
    if (extractedSourceIds.has(id)) continue
    for (const connected of sourceNetMembers({ connectivity, memberId: id }))
      extractedSourceIds.add(connected)
  }
  let changed = true
  while (changed) {
    changed = false
    for (const pins of bridges) {
      if (!pins.some((pin) => extractedSourceIds.has(pin))) continue
      for (const pin of pins) {
        if (extractedSourceIds.has(pin)) continue
        for (const connected of sourceNetMembers({
          connectivity,
          memberId: pin,
        }))
          extractedSourceIds.add(connected)
        changed = true
      }
    }
  }
  return [...extractedSourceIds]
}
