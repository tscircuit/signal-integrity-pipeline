/** A single physical input cannot represent different or absent layer values. */
export function uniformValue(
  values: (number | undefined)[],
): number | undefined {
  if (values.every((value) => value === values[0])) return values[0]
  return undefined
}
