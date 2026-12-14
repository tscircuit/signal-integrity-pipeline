import type { LossPole } from "./loss-pole"

// Regenerate both tables with tools/reference/loss.py. See docs/loss-fit.md.
/** Skin weight / sqrt(rate) and dielectric weight per pole, a nonnegative least-squares fit of Zs = (1 + j) sqrt(f)
 * and of a constant loss tangent (G = w, dC/d ln w = -(2/pi) G/w) over 10 MHz–5 GHz. The interior weights stay near the
 * log-uniform Stieltjes quadrature (0.2197, 0.7788); the end poles absorb the truncated tails.
 * Worst error in band: 0.8% skin magnitude and phase, 0.2% dielectric G, 1.0% Kramers–Kronig slope.
 */
const skinWeights = [
  0.617084, 0.126051, 0.234089, 0.215091, 0.222717, 0.215633, 0.232706,
  0.127446, 0.617523,
]

/** Dielectric weights from the same fit, in pole order. */
const dielectricWeights = [
  1.22314, 0.743928, 0.775148, 0.781415, 0.776727, 0.781436, 0.774987, 0.743842,
  1.22581,
]

/** Log10 of the first pole's frequency in Hz. */
const FIRST_POLE_LOG_FREQUENCY = 6.25

/** Log10 span of the full pole range in Hz. */
const POLE_LOG_FREQUENCY_RANGE = 4.25

/** Frequency intervals verified against the loss equations in tools/reference/loss.py. */
const EDGE_BAND = { lowHz: 20e6, highHz: 2.5e9 } as const
const WIDE_BAND = { lowHz: 10e6, highHz: 5e9 } as const

/** Cover twice the estimated edge bandwidth (0.35 / rise time). */
const MINIMUM_EDGE_RISE_SECONDS = (2 * 0.35) / EDGE_BAND.highHz

/** Frequency in Hz, skin weight divided by sqrt(rate), and dielectric weight.
 * Positive-weight fit for shared surfaces and dielectric over 20 MHz–2.5 GHz.
 * The smooth strip is interpolated independently on this band (docs/loss-fit.md).
 */
const edgeLossCoefficients = [
  [3754580, 0.634792, 1.76784],
  [31847400, 0.279612, 1.05953],
  [167400000, 0.323161, 1.04119],
  [867421000, 0.220928, 1.08517],
  [5857270000, 0.671743, 1.73671],
] as const

/** Use five poles only for stimuli inside the reduced band. */
export function causalLossPoles(band?: {
  riseSeconds: number
  lowestStimulusFrequencyHz: number
  permittivityFrequencyHz?: number
}): LossPole[] {
  if (
    band &&
    (band.permittivityFrequencyHz === undefined ||
      (band.permittivityFrequencyHz >= EDGE_BAND.lowHz &&
        band.permittivityFrequencyHz <= EDGE_BAND.highHz)) &&
    band.riseSeconds >= MINIMUM_EDGE_RISE_SECONDS &&
    band.lowestStimulusFrequencyHz >= EDGE_BAND.lowHz
  ) {
    return edgeLossCoefficients.map(([frequency, skin, dielectric]) => {
      const rate = 2 * Math.PI * frequency
      return { band: EDGE_BAND, rate, skin: skin * Math.sqrt(rate), dielectric }
    })
  }
  return skinWeights.map((skin, i) => {
    const logFrequency =
      FIRST_POLE_LOG_FREQUENCY +
      (POLE_LOG_FREQUENCY_RANGE * i) / (skinWeights.length - 1)
    const rate = 2 * Math.PI * 10 ** logFrequency
    return {
      band: WIDE_BAND,
      rate,
      skin: skin * Math.sqrt(rate),
      dielectric: dielectricWeights[i],
    }
  })
}
