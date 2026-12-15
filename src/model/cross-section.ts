/** Quasi-TEM geometry in millimetres, with reference planes separating field regions. */
export interface CrossSection {
  /** Rectangular conductors with x at their centre and z at their lower face. */
  conductors: {
    conductorId: string
    xMm: number
    zMm: number
    widthMm: number
    thicknessMm: number
    conductivitySm: number
  }[]
  planes: {
    zMm: number
    conductivitySm: number
  }[]
  dielectricLayers: {
    zMm: number
    thicknessMm: number
    relativePermittivity: number
    lossTangent: number
  }[]
}
