import type { CopperGraph, CopperPointKey } from "./topology-copper"

/** Whether the connected junctions hold a cycle: a tree has one edge fewer than junctions. */
export function formsLoop({
  graph,
  junctions,
}: {
  graph: CopperGraph
  junctions: ReadonlySet<CopperPointKey>
}): boolean {
  let endpoints = 0
  for (const key of junctions) endpoints += graph[key].size
  return endpoints / 2 > junctions.size - 1
}
