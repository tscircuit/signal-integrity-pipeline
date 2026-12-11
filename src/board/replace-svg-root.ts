/** Replace the generated SVG root's opening tag. */
export function replaceSvgRoot({
  svg,
  tag,
}: {
  svg: string
  tag: string
}): string {
  const end = svg.indexOf(">")
  if (!svg.startsWith("<svg") || end < 0) return svg
  return `${tag}${svg.slice(end + 1)}`
}
