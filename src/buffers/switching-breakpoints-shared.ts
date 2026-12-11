/** A time and dimensionless coefficient from one SPICE PWL knot. */
type SwitchingPoint = { timeSeconds: number; coefficient: number }

/** The two retained indices of a candidate interpolation segment. */
type PointRange = [first: number, last: number]

export type { SwitchingPoint, PointRange }
