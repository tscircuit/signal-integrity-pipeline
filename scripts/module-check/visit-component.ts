import { moduleEntry } from "./module-entry"
import type { ModuleInfo, Violation } from "./types"

/** Tarjan's strongly-connected-components step from one module; reports each cycle it closes. */
export function visitComponent({
  v,
  state,
}: {
  v: string
  state: {
    graph: Map<ModuleInfo["dir"], Set<string>>
    idx: Map<ModuleInfo["dir"], number>
    low: Map<ModuleInfo["dir"], number>
    stack: string[]
    on: Set<string>
    out: Violation[]
  }
}): void {
  const { graph, idx, low, stack, on, out } = state
  const index = idx.size
  idx.set(v, index)
  low.set(v, index)
  stack.push(v)
  on.add(v)
  for (const w of [...moduleEntry({ map: graph, name: v })].sort()) {
    if (!idx.has(w)) {
      visitComponent({ v: w, state })
      low.set(
        v,
        Math.min(
          moduleEntry({ map: low, name: v }),
          moduleEntry({ map: low, name: w }),
        ),
      )
    } else if (on.has(w))
      low.set(
        v,
        Math.min(
          moduleEntry({ map: low, name: v }),
          moduleEntry({ map: idx, name: w }),
        ),
      )
  }
  if (low.get(v) === idx.get(v)) {
    const scc: string[] = []
    let w: string
    do {
      const member = stack.pop()
      if (member === undefined) throw new Error("Empty component stack")
      w = member
      on.delete(w)
      scc.push(w)
    } while (w !== v)
    if (scc.length > 1) {
      scc.sort()
      const edges = scc.flatMap((a) =>
        [...moduleEntry({ map: graph, name: a })]
          .filter((b) => scc.includes(b))
          .sort()
          .map((b) => `${a} -> ${b}`),
      )
      out.push({
        rule: "S3",
        module: scc[0],
        message: `import cycle among {${scc.join(", ")}}: ${edges.join(", ")}`,
      })
    }
  }
}
