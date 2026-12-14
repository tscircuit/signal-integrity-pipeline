import { existsSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

/** Lists every file under a directory whose name passes the predicate, sorted; a missing directory yields none. */
export function walk({
  dir,
  keep,
}: {
  dir: string
  keep: (name: string) => boolean
}): string[] {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return []
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((d) => {
      const path = join(dir, d.name)
      if (d.isDirectory()) return walk({ dir: path, keep })
      if (!keep(d.name)) return []
      return [path]
    })
    .sort()
}
