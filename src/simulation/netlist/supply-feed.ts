import type { Modeling } from "../../model"

/** Insert one identical two-terminal feed per retained source, with bypass at its board end. */
export function supplyFeed({
  tag,
  pos,
  neg,
  expression,
  feed,
}: {
  tag: string
  pos: string
  neg: string
  expression: string
  feed: Modeling["supplyImpedance"]
}): string[] {
  if (feed === undefined) return [`V${tag} ${pos} ${neg} ${expression}`]
  const { resistanceOhms: r, inductanceH: l, capacitanceF: c = 0 } = feed
  if (
    ![r, l, c].every((x) => Number.isFinite(x) && x >= 0) ||
    (r === 0 && l === 0 && c > 0)
  )
    throw new Error(
      "supplyImpedance requires finite nonnegative R, L, C and a nonzero series impedance for a shunt capacitor",
    )
  const lines: string[] = []
  let node = pos
  if (l) {
    lines.push(`LFEED${tag} ${tag}l ${node} ${l}`)
    node = `${tag}l`
  }
  if (r) {
    lines.push(`RFEED${tag} ${tag}r ${node} ${r}`)
    node = `${tag}r`
  }
  if (c) lines.push(`CFEED${tag} ${pos} ${neg} ${c}`)
  return [`V${tag} ${node} ${neg} ${expression}`, ...lines]
}
