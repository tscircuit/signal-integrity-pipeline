import type { SubcircuitName } from "./branch-saves-shared"
import { spiceWords } from "./netlist/spice-words"

/** ngspice prefixes subcircuit voltage devices with v.<instance path>.<device name>. */
export function* collectBranchSaves({
  name,
  path,
  ancestors,
  definitions,
}: {
  name: SubcircuitName
  path: string
  ancestors: ReadonlySet<SubcircuitName>
  definitions: ReadonlyMap<SubcircuitName, string[]>
}): Generator<string> {
  const key = name.toLowerCase()
  if (ancestors.has(key)) throw new Error(`Recursive SPICE subcircuit: ${name}`)
  const lines = definitions.get(key)
  if (lines === undefined) return
  const nextAncestors = new Set([...ancestors, key])
  for (const line of lines) {
    const tokens = spiceWords(line)
    const device = tokens[0].toLowerCase()
    if (device.startsWith("v")) yield `i(v.${path}.${device})`
    if (!device.startsWith("x")) continue
    yield* collectBranchSaves({
      name: tokens.at(-1)!,
      path: `${path}.${device}`,
      ancestors: nextAncestors,
      definitions,
    })
  }
}
