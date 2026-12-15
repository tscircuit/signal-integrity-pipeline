import type { ModuleInfo } from "./types"

/** Look up a module already registered in the import graph or DFS traversal. */
export function moduleEntry<T>({
  map,
  name,
}: {
  map: ReadonlyMap<ModuleInfo["dir"], T>
  name: ModuleInfo["dir"]
}): T {
  const entry = map.get(name)
  if (entry === undefined) throw new Error(`Missing graph entry for ${name}`)
  return entry
}
