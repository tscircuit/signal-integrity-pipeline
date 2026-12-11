/** Sample just inside each material relative to the smallest feature in the cross-section. */
const MATERIAL_PROBE_FRACTION = 1e-7

/** Merge mesh coordinates at a tighter tolerance than the material probe offset. */
const COORDINATE_TOLERANCE_DIVISOR = 100

/** Mesh a short vertical face at roughly one third of the horizontal panel count. */
const VERTICAL_PANEL_DIVISOR = 3

/** Keep at least four panels on a vertical edge to resolve its corners. */
const MIN_VERTICAL_PANELS = 4

/** A negative conductor index marks a dielectric interface row instead of a conductor excitation. */
const DIELECTRIC_INTERFACE = -1

export {
  MATERIAL_PROBE_FRACTION,
  COORDINATE_TOLERANCE_DIVISOR,
  MIN_VERTICAL_PANELS,
  VERTICAL_PANEL_DIVISOR,
  DIELECTRIC_INTERFACE,
}
