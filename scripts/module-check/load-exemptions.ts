import { existsSync, readFileSync } from "node:fs"
import { toPosix } from "./to-posix"
import type { LoadedExemptions } from "./types"

/** Reads tools/exemptions.json, treating a missing file as no exemptions and reporting unparsable JSON as a problem. */
export function loadExemptions(path: string): LoadedExemptions {
  if (!existsSync(path)) return { value: {} }
  try {
    return { value: JSON.parse(readFileSync(path, "utf8")) }
  } catch (e) {
    if (!(e instanceof Error)) throw e
    return { value: {}, problem: `${toPosix(path)}: ${e.message}` }
  }
}
