/** Minimum meaningful shunt capacitance. */
const MIN_SHUNT_CAPACITANCE = 1e-23

/** Numerical tolerance for energy pivots and diagonal dominance. */
const NEGATIVE_ENERGY_TOLERANCE = 1e-20

/** Tiny modal pivots carry negligible energy and are omitted. */
const MIN_MODAL_CAPACITANCE = 1e-24

/** Ignore modal voltage and current weights below this magnitude. */
const MIN_MODAL_WEIGHT = 1e-12

export {
  MIN_SHUNT_CAPACITANCE,
  NEGATIVE_ENERGY_TOLERANCE,
  MIN_MODAL_CAPACITANCE,
  MIN_MODAL_WEIGHT,
}
