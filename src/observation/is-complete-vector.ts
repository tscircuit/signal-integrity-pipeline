import { isSpiceWord } from "./is-spice-word"
import type { SpiceVector } from "./spice-vector"

/** Check that a fixture vector has a usable declaration and a finite value at each sample. */
export function isCompleteVector({
  vector,
  points,
}: {
  vector: SpiceVector
  points: number
}): boolean {
  if (vector.values.length !== points) return false
  if (vector.values.some((sample) => !Number.isFinite(sample))) return false
  return isSpiceWord(vector.name) && isSpiceWord(vector.type)
}
