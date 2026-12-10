import { spiceSubcircuitName } from "./netlist/spice-subcircuit-name"
import { spiceWords } from "./netlist/spice-words"

/** A name used to resolve a SPICE subcircuit definition. */
type SubcircuitName = string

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
  let current: string[] | undefined
  for (const rawLine of source.split(/\r?\n/)) {
    const commentIndex = rawLine.indexOf(";")
    const cleanLine =
      commentIndex === -1 ? rawLine : rawLine.slice(0, commentIndex)
    const trimmedLine = cleanLine.trimStart()
    if (!trimmedLine || trimmedLine.startsWith("*")) continue
    if (trimmedLine.startsWith("+")) {
      if (current?.length) {
        current[current.length - 1] =
          `${current[current.length - 1]} ${trimmedLine.slice(1).trimStart()}`
      }
      continue
    }
    const name = spiceSubcircuitName(cleanLine)
    if (name !== undefined) {
      current = []
      definitions.set(name.toLowerCase(), current)
      continue
    }
    const firstToken = spiceWords(trimmedLine)[0].toLowerCase()
    if (firstToken === SUBCIRCUIT_END) {
      current = undefined
      continue
    }
    current?.push(trimmedLine)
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

/** ngspice prefixes subcircuit voltage devices with v.<instance path>.<device name>. */
function* collectBranchSaves({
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
    let endIndex = tokens.length
    for (let index = 1; index < tokens.length; index++) {
      const token = tokens[index]
      if (
        token.toLowerCase() === "params:" ||
        token.includes("=") ||
        tokens[index + 1] === "="
      ) {
        endIndex = index
        break
      }
    }
    const targetName = endIndex >= 2 ? tokens[endIndex - 1] : undefined
    if (!targetName) continue
    yield* collectBranchSaves({
      name: targetName,
      path: `${path}.${device}`,
      ancestors: nextAncestors,
      definitions,
    })
  }
}
