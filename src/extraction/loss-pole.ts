/** Positive-real Foster quadrature: sqrt(s), and a finite-band constant-loss-tangent dielectric. */
export interface LossPole {
  rate: number
  skin: number
  /** Wall texture increment already included in skin, excluded from the smooth DC shift. */
  roughness?: number
  dielectric: number
}
