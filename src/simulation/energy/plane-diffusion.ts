import type { Copper, Rlgc } from "../../model"

/** Nonmagnetic copper permeability, H/m. */
const PERMEABILITY = 4e-7 * Math.PI
/** Millimetres per metre. */
const MM_PER_METRE = 1000
/** Ignore roundoff from subtracting layer positions. */
const RELATIVE_TOLERANCE = 1e-9

/** The shared multiport needs one diffusion time across its return surfaces. */
export function planeDiffusion({
  geometry,
  extracted,
}: {
  geometry: Copper
  extracted: Rlgc
}): number | undefined {
  const layers = new Set(
    extracted.solvedWireSections.flatMap((section) =>
      section.references.map((reference) => reference.layer),
    ),
  )
  let seconds: number | undefined
  for (const layer of geometry.stackup.copperLayers) {
    if (!layers.has(layer.name)) continue
    const thickness = (layer.zMaxMm - layer.zMinMm) / MM_PER_METRE
    const tau = PERMEABILITY * layer.conductivitySm * thickness ** 2
    if (
      seconds !== undefined &&
      Math.abs(seconds - tau) > seconds * RELATIVE_TOLERANCE
    )
      return undefined
    seconds = tau
  }
  return seconds
}
