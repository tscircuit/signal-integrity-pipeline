import type { Dielectric, Stackup } from "../model"
import type { LaminateLayer } from "./build-dielectric-layers-shared"

/** Pair loss with permittivity before inserting copper gaps or clipping at planes. */
export function laminateLayers({
  stackup,
  materials,
}: {
  stackup: Pick<Stackup, "dielectrics">
  materials: Dielectric
}): LaminateLayer[] {
  const loss = materials.laminateLossTangent
  return stackup.dielectrics.map((layer, index) => {
    if (typeof loss === "number") return { ...layer, lossTangent: loss }
    return { ...layer, lossTangent: loss[index] }
  })
}
