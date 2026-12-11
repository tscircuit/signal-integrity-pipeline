import { fail } from "./diagnostics"
import { GROUND_NODE } from "./spice-probe-rows-shared"
import type { SpiceVector } from "./spice-vector"

/** Ground is implicit; every other requested node must be present. */
export function nodeVoltage({
  name,
  sample,
  vectors,
}: {
  name: string
  sample: number
  vectors: ReadonlyMap<SpiceVector["name"], number[]>
}): number {
  if (name === GROUND_NODE) return 0
  const voltage = vectors.get(`v(${name.toLowerCase()})`)
  if (!voltage) return fail("waveform", `Missing ngspice vector v(${name})`)
  return voltage[sample]
}
