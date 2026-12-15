import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { activeExemptions } from "./active-exemptions"
import { checkModule } from "./check-module"
import { checkSource } from "./check-source"
import { discoverModules } from "./discover-modules"
import { findDiagnosticsCalls } from "./find-diagnostics-calls"
import { formatViolation } from "./format-violation"
import { loadExemptions } from "./load-exemptions"
import { renderModulesGenerated } from "./render-modules-generated"
import { toPosix } from "./to-posix"
import { todayUtc } from "./today-utc"
import type { CheckOptions, Violation } from "./types"

/** Runs every rule against a repo root (containing src/, tests/, tools/exemptions.json). */
export function runChecks({
  root,
  write = false,
  today = todayUtc(),
}: {
  root: string
  write?: boolean
  today?: string
}): Violation[] {
  root = resolve(root)
  const src = join(root, "src")
  const loaded = loadExemptions(join(root, "tools", "exemptions.json"))
  const options: CheckOptions = { today, exemptions: loaded.value }
  const modules = discoverModules(src, join(root, "tests"))
  if (write) {
    const generated = join(src, "modules.generated.ts")
    const current = existsSync(generated) ? readFileSync(generated, "utf8") : ""
    const codes = new Map(
      modules.map((m) => [
        m.dir,
        findDiagnosticsCalls(m.root).flatMap((c) => c.codes ?? []),
      ]),
    )
    const next = renderModulesGenerated({ modules, codes, existing: current })
    if (next !== current) writeFileSync(generated, next)
  }
  const violations: Violation[] = []
  if (loaded.problem)
    violations.push({ rule: "EX", module: "src", message: loaded.problem })
  violations.push(
    ...activeExemptions({ ex: loaded.value, today }).violations,
    ...modules.flatMap((m) => checkModule({ m, options })),
    ...checkSource({ src, modules, options }),
  )
  // Report paths relative to the root so output is stable wherever the script runs from.
  const prefix = toPosix(resolve(root)) + "/"
  const seen = new Set<string>()
  return violations
    .map((v) => ({ ...v, message: v.message.split(prefix).join("") }))
    .filter((v) => {
      const key = formatViolation(v)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}
