import type { SubcircuitName } from "./branch-saves-shared"
import { collectBranchSaves } from "./collect-branch-saves"
import { spiceSubcircuitName } from "./netlist/spice-subcircuit-name"

const SUBCIRCUIT_END = ".ends"

/** Expand voltage-source branch names through a compiled IBIS library without storing all ladder states. */
export function branchSaves({
  source,
  instance,
  wrapper,
}: {
  source: string
  instance: string
  wrapper: string
}): string[] {
  const definitions = new Map<SubcircuitName, string[]>()
  let current: string[] = []
  for (const line of source.split("\n")) {
    const name = spiceSubcircuitName(line)
    if (name !== undefined) {
      current = []
      definitions.set(name.toLowerCase(), current)
      continue
    }
    if (line.slice(0, SUBCIRCUIT_END.length).toLowerCase() !== SUBCIRCUIT_END)
      current.push(line)
  }
  return [
    ...collectBranchSaves({
      name: wrapper,
      path: instance.toLowerCase(),
      ancestors: new Set(),
      definitions,
    }),
  ]
}
