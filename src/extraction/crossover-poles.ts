import type { LossPole } from "./loss-pole"

/** Foster stages of z(s + shift) - z(shift): every R || L stage keeps positive elements, so it stays passive. */
export function crossoverPoles({
  poles,
  shift,
}: {
  poles: LossPole[]
  shift: number
}): LossPole[] {
  const smooth = poles.map((pole) => ({
    rate: pole.rate + shift,
    skin:
      ((pole.skin - (pole.roughness ?? 0)) * pole.rate) / (pole.rate + shift),
    dielectric: pole.dielectric,
  }))
  // The extra wall loss already vanishes at DC. Shifting it again suppresses the fitted correction.
  for (const pole of poles)
    if (pole.roughness)
      smooth.push({ rate: pole.rate, skin: pole.roughness, dielectric: 0 })
  return smooth
}
