import type { LossPole } from "../../extraction"
import { spiceCoefficient } from "./spice-coefficient"

/** Upper frequency of the wide skin loss fit. */
const BAND_HZ = 5e9
/** Cauer depth grows with the square root of the number of skin depths. */
const DEPTH_FACTOR = 2

/** Finite sheet impedance x coth(x), x² = s tau. Odd continued-fraction coefficients give positive series R and shunt L. */
export function planeLoss({
  tag,
  start,
  end,
  scale,
  tau,
  poles,
}: {
  tag: string
  start: string
  end: string
  scale: number
  tau: number
  poles: LossPole[]
}): string[] {
  const dc = scale / Math.sqrt(Math.PI * tau)
  const cells = Math.ceil(DEPTH_FACTOR * (2 * Math.PI * BAND_HZ * tau) ** 0.25)
  const lines: string[] = []
  let node = start
  for (const [i, pole] of poles.entries()) {
    if (!pole.roughness) continue
    const next = `${tag}rough${i}`
    const r = scale * pole.roughness
    lines.push(
      `R${next} ${node} ${next} ${spiceCoefficient(r)}`,
      `L${next} ${node} ${next} ${spiceCoefficient(r / pole.rate)}`,
    )
    node = next
  }
  for (let i = 0; i < cells; i++) {
    const next = `${tag}sheet${i}`
    lines.push(
      `R${next} ${node} ${next} ${spiceCoefficient(dc * (4 * i + 1))}`,
      `L${next} ${next} ${end} ${spiceCoefficient((dc * tau) / (4 * i + 3))}`,
    )
    node = next
  }
  return lines
}
