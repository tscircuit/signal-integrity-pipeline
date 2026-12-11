import { fail } from "./diagnostics"
import { spiceFieldReader } from "./spice-field-reader"
import type { SpiceVector } from "./spice-vector"

/** Read one ordered variable declaration before its samples are available. */
export function spiceVariable({
  line,
  position,
}: {
  line: string
  position: number
}): SpiceVector {
  const nextField = spiceFieldReader(line)
  const index = nextField()
  const name = nextField()
  const type = nextField()
  if (
    Number(index) !== position ||
    !name ||
    !type ||
    nextField() !== undefined
  ) {
    return fail("waveform", "Invalid ngspice variable declaration")
  }
  return { name: name.toLowerCase(), type, values: [] }
}
