import type { Polygon } from "@flatten-js/core"
import type { SourceConnectionGroup } from "./connectivity/source-connection-group"
import type { WireOutline } from "./copper-geometry-contact-outlines"
import type {
  AssociatedVia,
  PadOutline,
} from "./copper-geometry-contacts-shared"
import type { CopperVia, TraceWire } from "./copper-geometry-types"
import { getViaOutline } from "./get-via-outline"
import { outlinesTouch } from "./outlines-touch"

/** Look for a physical pad or via connection to a compatible planar conductor. */
export function findPadWire({
  pad,
  wireOutlines,
  vias,
  viaOutlines,
  netMembers,
}: {
  pad: PadOutline
  wireOutlines: WireOutline[]
  vias: AssociatedVia[]
  viaOutlines: Map<CopperVia, Polygon | null>
  netMembers: ReadonlySet<SourceConnectionGroup[number]>
}): TraceWire | undefined {
  if (!wireOutlines.length) return undefined
  const direct = wireOutlines.find(
    ({ modeledWire, outline }) =>
      modeledWire.layer === pad.layer &&
      outlinesTouch({ first: pad.outline, second: outline }),
  )
  if (direct) return direct.modeledWire
  for (const { via, members } of vias) {
    if (
      !members.every((memberId) => netMembers.has(memberId)) ||
      !via.layers.includes(pad.layer)
    )
      continue
    let outline = viaOutlines.get(via)
    if (outline === undefined) {
      outline = getViaOutline(via) ?? null
      viaOutlines.set(via, outline)
    }
    if (!outline || !outlinesTouch({ first: pad.outline, second: outline }))
      continue
    const connected = wireOutlines.find(
      ({ modeledWire, outline: wireOutline }) =>
        via.layers.includes(modeledWire.layer) &&
        outlinesTouch({ first: wireOutline, second: outline }),
    )
    if (connected) return connected.modeledWire
  }
  return undefined
}
