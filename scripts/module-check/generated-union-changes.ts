/** Lists the added and removed names in a generated union. */
export function generatedUnionChanges({
  before,
  after,
}: {
  before: ReadonlySet<string>
  after: ReadonlySet<string>
}): string[] {
  const added = [...after]
    .filter((value) => !before.has(value))
    .map((value) => `+${value}`)
  return added.concat(
    [...before]
      .filter((value) => !after.has(value))
      .map((value) => `-${value}`),
  )
}
