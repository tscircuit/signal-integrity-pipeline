import { existsSync, readdirSync } from "node:fs"
import { dirname, join } from "node:path"
import type { ModuleInfo } from "./types"

/** Single source: every src/<dir>/index.ts. Tests live in the sibling tests/<dir>/. */
export function discoverModules(
  src: string,
  tests: string = join(dirname(src), "tests"),
): ModuleInfo[] {
  return readdirSync(src, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(src, d.name, "index.ts")))
    .map((d) => ({
      dir: d.name,
      root: join(src, d.name),
      tests: join(tests, d.name),
    }))
    .sort((a, b) => a.dir.localeCompare(b.dir))
}
