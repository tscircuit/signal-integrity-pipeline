import type { Copper } from "../../model"

/** Radial coaxial fields see dielectric slices in parallel along this barrel span. */
export function spanPermittivity({
  stackup,
  lowMm,
  highMm,
}: {
  stackup: Copper["stackup"]
  lowMm: number
  highMm: number
}): number {
  let length = 0
  let weighted = 0
  for (const layer of stackup.dielectrics) {
    const overlap =
      Math.min(layer.zMaxMm, highMm) - Math.max(layer.zMinMm, lowMm)
    if (overlap <= 0) continue
    length += overlap
    weighted += overlap * layer.relativePermittivity!
  }
  if (!length) return stackup.relativePermittivity!
  return weighted / length
}
