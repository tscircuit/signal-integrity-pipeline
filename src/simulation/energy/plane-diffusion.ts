import { roundLayerPosition } from "../../board"
import type { Copper, Rlgc } from "../../model"

/** Nonmagnetic copper permeability, H/m. */
const PERMEABILITY = 4e-7 * Math.PI
/** Millimetres per metre. */
const MM_PER_METRE = 1000
/** The shared multiport needs one diffusion time across its return surfaces. */
export function planeDiffusion({
  geometry,
  sections,
}: {
  geometry: Copper
  sections: Rlgc["solvedWireSections"]
}): number | undefined {
  const layers = new Set(
    sections.flatMap((section) =>
      section.references.map((reference) => reference.layer),
    ),
  )
  let seconds: number | undefined
  for (const layer of geometry.stackup.copperLayers) {
    if (!layers.has(layer.name)) continue
    const thickness =
      roundLayerPosition(layer.zMaxMm - layer.zMinMm) / MM_PER_METRE
    const tau = PERMEABILITY * layer.conductivitySm * thickness ** 2
    if (!Number.isFinite(tau) || tau <= 0) return undefined
    if (seconds !== undefined && seconds !== tau) return undefined
    layers.delete(layer.name)
    seconds = tau
  }
  if (layers.size) return undefined
  return seconds
}
