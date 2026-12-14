import type { LossPole } from "./loss-pole"
import { skinInterpolation } from "./skin-interpolation"

/** Interpolate the smooth strip directly, keeping the independent wall texture stages. */
export function crossoverPoles({
  poles,
  shift,
}: {
  poles: LossPole[]
  shift: number
}): LossPole[] {
  if (!Number.isFinite(shift) || shift < 0)
    throw new RangeError("Conductor crossover must be finite and nonnegative")
  const smooth = skinInterpolation({
    band: poles[0].band,
    count: poles.length,
    shift,
  })
  // The extra wall loss already vanishes at DC. Shifting it again suppresses the fitted correction.
  for (const pole of poles)
    if (pole.roughness)
      smooth.push({
        band: pole.band,
        rate: pole.rate,
        skin: pole.roughness,
        dielectric: 0,
      })
  return smooth
}
