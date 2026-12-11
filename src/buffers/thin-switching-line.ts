import { retainSwitchingPoints } from "./retain-switching-points"
import type { SwitchingPoint } from "./switching-breakpoints-shared"

/** Rewrite only the pinned converter's single-line switching-coefficient sources. */
export function thinSwitchingLine({
  line,
  tolerance,
}: {
  line: string
  tolerance: number
}): string {
  if (!line.startsWith("VKU") && !line.startsWith("VKD")) return line
  const marker = " PWL("
  const opening = line.indexOf(marker)
  if (opening === -1 || !line.endsWith(")")) return line
  const start = opening + marker.length
  const tokens = line.slice(start, -1).split(" ")
  const points: SwitchingPoint[] = []
  for (let index = 0; index < tokens.length; index += 2) {
    points.push({
      timeSeconds: Number(tokens[index]),
      coefficient: Number(tokens[index + 1]),
    })
  }
  if (points.length <= 2) return line
  const retained = retainSwitchingPoints({ points, tolerance })
  if (retained.size === points.length) return line
  const body = tokens.filter((_, index) => retained.has(Math.floor(index / 2)))
  return `${line.slice(0, start)}${body.join(" ")})`
}
