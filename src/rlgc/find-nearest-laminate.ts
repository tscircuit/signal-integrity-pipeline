import type { LaminateLayer } from "./build-dielectric-layers-shared"

/** Use the adjacent laminate whose center is closer to the interior copper slot. */
export function findNearestLaminate({
  lowerLaminate,
  upperLaminate,
  centerMm,
}: {
  lowerLaminate: LaminateLayer
  upperLaminate: LaminateLayer
  centerMm: number
}): LaminateLayer {
  const lowerCenterMm = (lowerLaminate.zMinMm + lowerLaminate.zMaxMm) / 2
  const upperCenterMm = (upperLaminate.zMinMm + upperLaminate.zMaxMm) / 2
  if (centerMm - lowerCenterMm <= upperCenterMm - centerMm) return lowerLaminate
  return upperLaminate
}
