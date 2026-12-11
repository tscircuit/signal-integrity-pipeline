/** Read a nonempty numeric attribute from a generated SVG tag. */
export function svgNumber({
  tag,
  name,
}: {
  tag: string
  name: string
}): number {
  const prefix = ` ${name}="`
  let index = tag.indexOf(prefix)
  while (index >= 0) {
    const start = index + prefix.length
    const end = tag.indexOf('"', start)
    if (end < 0) break
    if (end > start) return Number(tag.slice(start, end))
    index = tag.indexOf(prefix, end + 1)
  }
  throw new TypeError(`Missing SVG attribute ${name}`)
}
