/** Conductances of radial and vertical field edges, with free nodes marked by -1. */
export interface FieldGrid {
  width: number
  right: Float64Array
  up: Float64Array
  potential: Int8Array
}

/** Eliminate free potentials from the banded energy matrix. The remaining 1 V terminal coefficient is capacitance. */
export function fieldEnergy({
  width,
  right,
  up,
  potential,
}: FieldGrid): number {
  const count = potential.length
  const stride = width + 1
  const band = new Float64Array(count * stride)
  const source = new Float64Array(count)
  let energy = 0
  for (let i = 0; i < count; i++) {
    for (const offset of [1, width]) {
      let g = right[i]
      if (offset === width) g = up[i]
      if (!g) continue
      const j = i + offset
      const a = potential[i]
      const b = potential[j]
      if (a < 0) band[i * stride] += g
      if (b < 0) band[j * stride] += g
      if (a < 0 && b < 0) band[i * stride + offset] -= g
      else if (a !== b && (a === 1 || b === 1)) {
        energy += g
        if (a < 0) source[i] += g
        if (b < 0) source[j] += g
      }
    }
  }
  for (let i = 0; i < count; i++) {
    if (potential[i] >= 0) continue
    const row = i * stride
    const pivot = band[row]
    if (!(pivot > 0)) throw new Error("Singular via field matrix")
    energy -= source[i] ** 2 / pivot
    const end = Math.min(width, count - i - 1)
    for (let j = 1; j <= end; j++) {
      const factor = band[row + j] / pivot
      if (!factor) continue
      source[i + j] -= factor * source[i]
      const target = (i + j) * stride - j
      for (let k = j; k <= end; k++) band[target + k] -= factor * band[row + k]
    }
  }
  if (!(energy > 0 && Number.isFinite(energy)))
    throw new Error("Invalid via field energy")
  return energy
}
