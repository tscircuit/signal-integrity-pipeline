import {
  parseNativeVectors,
  parseSpiceVectors,
  type SpiceVector,
} from "../../observation"
import { fail } from "../diagnostics"

/** Interpolate only between actual adjacent knots, rejecting incomplete time axes. */
export function sampleJob({
  raw,
  nativeBinaryRaw,
  saves,
  times,
}: {
  raw: string
  nativeBinaryRaw?: true
  saves: string[]
  times: number[]
}): SpiceVector[] {
  let parse = parseSpiceVectors
  if (nativeBinaryRaw) parse = parseNativeVectors
  const vectors = parse(raw)
  const native = vectors.find((v) => v.name === "time")?.values
  if (
    !native ||
    native[0] !== 0 ||
    native.some((t, i) => i > 0 && t <= native[i - 1])
  )
    fail("simulation_start", "Expected strictly increasing samples from zero")
  const end = times.at(-1)!
  // Allow one rounding each for unit scaling and decimal raw-file serialization.
  if (Math.abs(native.at(-1)! - end) > Number.EPSILON * end * 2)
    fail("simulation_duration", "Incomplete independent transient")
  return saves.map((name) => {
    const vector = vectors.find((v) => v.name === name)
    if (!vector || vector.type !== "voltage")
      fail("simulation_probe", `Missing voltage ${name}`)
    const data = vector.values
    let i = 0
    const values = times.map((t) => {
      if (t === end) return data.at(-1)!
      while (i + 1 < native.length - 1 && native[i + 1] <= t) i++
      const fraction = (t - native[i]) / (native[i + 1] - native[i])
      return data[i] + fraction * (data[i + 1] - data[i])
    })
    return { name, type: vector.type, values }
  })
}
