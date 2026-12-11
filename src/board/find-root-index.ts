/** Find the common root index without modifying the caller's array. */
export function findRootIndex({
  index,
  parents,
}: {
  index: number
  parents: readonly number[]
}): number {
  while (parents[index] !== index) index = parents[index]
  return index
}
