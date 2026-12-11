import { getPourPolygon } from "@tscircuit/circuit-json-util"
import type { PcbCopperPour } from "circuit-json"
import type { ReferencePour } from "../copper-geometry-types"
import { flattenShallowArcs } from "./flatten-shallow-arcs"
import { samplePourEdge } from "./sample-pour-edge"

/** Normalize all Circuit JSON pour encodings using the same geometry as copper scope. */
export function normalizeReferencePour(pour: PcbCopperPour): ReferencePour[] {
  if (pour.source_net_id === undefined) return []
  let referencePour = pour
  if (pour.shape === "brep") {
    const { outer_ring, inner_rings } = pour.brep_shape
    if (outer_ring.vertices.length < 2) return []
    referencePour = {
      ...pour,
      brep_shape: {
        outer_ring: flattenShallowArcs(outer_ring),
        inner_rings: inner_rings?.map(flattenShallowArcs),
      },
    }
  }
  const outline = getPourPolygon(referencePour)
  const polygon = [...outline.faces].map((face) =>
    face.edges.flatMap(samplePourEdge),
  )
  if (!polygon[0]?.length) return []
  return [
    {
      pcbCopperPourId: pour.pcb_copper_pour_id,
      sourceNetId: pour.source_net_id,
      layer: pour.layer,
      polygon,
    },
  ]
}
