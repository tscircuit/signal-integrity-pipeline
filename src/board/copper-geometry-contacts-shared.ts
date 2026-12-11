import type { Polygon } from "@flatten-js/core"
import type { PcbPort } from "circuit-json"
import type { SourceConnectionGroup } from "./connectivity/source-connection-group"
import type { CopperVia } from "./copper-geometry-types"
import type { LayerRef } from "./schema"

/** A pad outline in contact with zero or more planar conductors. */
interface PadOutline {
  pcbPort: PcbPort
  layer: LayerRef
  outline: Polygon
}

/** A via with its declared electrical associations resolved through the source circuit. */
interface AssociatedVia {
  via: CopperVia
  members: SourceConnectionGroup
}

export type { PadOutline, AssociatedVia }
