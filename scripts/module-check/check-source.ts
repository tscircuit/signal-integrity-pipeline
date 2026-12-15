import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { activeExemptions } from "./active-exemptions"
import { findDiagnosticsCalls } from "./find-diagnostics-calls"
import { generatedUnionChanges } from "./generated-union-changes"
import { importsOf } from "./imports-of"
import { isLegacy } from "./is-legacy"
import { isNodeBuiltin } from "./is-node-builtin"
import { isSourceFile } from "./is-source-file"
import { jsToTs } from "./js-to-ts"
import { moduleEntry } from "./module-entry"
import { parseModulesGenerated } from "./parse-modules-generated"
import { renderModulesGenerated } from "./render-modules-generated"
import { repoPath } from "./repo-path"
import { sourceModule } from "./source-module"
import { stem } from "./stem"
import { toPosix } from "./to-posix"
import type { CheckOptions, ModuleInfo, Violation } from "./types"
import { visitComponent } from "./visit-component"
import { walk } from "./walk"

/**
 * Checks src/ as a whole against S1-S7: ownership, import boundaries, cycles, Node built-ins, entry imports
 * and generated unions.
 */
export function checkSource({
  src,
  modules,
  options = {},
}: {
  src: string
  modules: ModuleInfo[]
  options?: CheckOptions
}): Violation[] {
  const out: Violation[] = []
  const repo = dirname(resolve(src))
  const { legacy } = activeExemptions({
    ex: options.exemptions ?? {},
    today: options.today,
  })
  const names = new Set(modules.map((m) => m.dir))

  // S1: every directory is a module; flat files are index.ts + modules.generated.ts only.
  for (const d of readdirSync(src, { withFileTypes: true })) {
    const path = repoPath({ repo, file: join(src, d.name) })
    if (d.isDirectory()) {
      if (!names.has(d.name) && !isLegacy(path + "/", legacy))
        out.push({
          rule: "S1",
          module: "src",
          message: `${path}/ has no index.ts (unowned code)`,
        })
      continue
    }
    if (
      !["index.ts", "modules.generated.ts"].includes(d.name) &&
      !isLegacy(path, legacy)
    )
      out.push({
        rule: "S1",
        module: "src",
        message: `${path}: only src/index.ts and src/modules.generated.ts may live directly in src/`,
      })
  }

  // S2 + S4 + graph for S3
  const graph = new Map<ModuleInfo["dir"], Set<string>>(
    [...names].map((n) => [n, new Set<string>()]),
  )
  for (const file of walk({ dir: src, keep: isSourceFile })) {
    const owner = sourceModule({ src, absolute: resolve(file), names })
    const path = repoPath({ repo, file })
    const legacyFile = !owner && isLegacy(path, legacy)
    for (const edge of importsOf(file)) {
      if (isNodeBuiltin(edge.specifier) && owner !== "adapters" && !legacyFile)
        out.push({
          rule: "S4",
          module: owner ?? "src",
          message: `${path} imports '${edge.specifier}'; Node built-ins belong in src/adapters/`,
        })
      if (!owner || !edge.target) continue
      const targetModule = sourceModule({ src, absolute: edge.target, names })
      if (targetModule === owner) continue
      if (owner === "model") {
        out.push({
          rule: "S7",
          module: owner,
          message: `${path} imports '${edge.specifier}'; model must be a leaf module`,
        })
        continue
      }
      if (stem(edge.target) === stem(resolve(src, "modules.generated.ts")))
        continue
      if (!targetModule) {
        // Imports outside src/ (such as generated client assets) do not cross a module boundary.
        if (toPosix(relative(resolve(src), edge.target)).startsWith(".."))
          continue
        out.push({
          rule: "S2",
          module: owner,
          message: `${path} imports '${edge.specifier}', which is not owned by any module`,
        })
        continue
      }
      moduleEntry({ map: graph, name: owner }).add(targetModule)
      if (stem(edge.target) !== stem(resolve(src, targetModule, "index.ts")))
        out.push({
          rule: "S2",
          module: owner,
          message: `${path} imports '${edge.specifier}'; cross-module imports must target ../${targetModule}`,
        })
    }
  }

  // S3: strongly connected components of size > 1 are cycles (Tarjan).
  const idx = new Map<ModuleInfo["dir"], number>()
  const low = new Map<ModuleInfo["dir"], number>()
  const stack: string[] = []
  const on = new Set<string>()
  const state = { graph, idx, low, stack, on, out }
  for (const v of [...graph.keys()].sort())
    if (!idx.has(v)) visitComponent({ v, state })

  // S5: the root entry only re-exports module surfaces.
  const entry = join(src, "index.ts")
  if (existsSync(entry))
    for (const edge of importsOf(entry)) {
      const { target } = edge
      const ok =
        target !== undefined &&
        ([...names].some(
          (n) => stem(target) === stem(resolve(src, n, "index.ts")),
        ) ||
          stem(target) === stem(resolve(src, "modules.generated.ts")) ||
          isLegacy(jsToTs(toPosix(relative(repo, target))), legacy) ||
          isLegacy(toPosix(relative(repo, target)) + ".ts", legacy) ||
          isLegacy(toPosix(relative(repo, target)), legacy))
      if (ok) continue
      const allowed = "only ./<module> and ./modules.generated are allowed"
      out.push({
        rule: "S5",
        module: "src",
        message: `${repoPath({ repo, file: entry })} imports '${edge.specifier}'; ${allowed}`,
      })
    }

  // S6: generated unions are current.
  const generated = join(src, "modules.generated.ts")
  const current = existsSync(generated) ? readFileSync(generated, "utf8") : ""
  const codes = new Map(
    modules.map((m) => [
      m.dir,
      findDiagnosticsCalls(m.root).flatMap((c) => c.codes ?? []),
    ]),
  )
  const expected = renderModulesGenerated({ modules, codes, existing: current })
  if (current !== expected) {
    const before = parseModulesGenerated(current)
    const after = parseModulesGenerated(expected)
    const unions: [string, string[]][] = [
      [
        "DomainName",
        generatedUnionChanges({ before: before.domains, after: after.domains }),
      ],
      [
        "DiagnosticCode",
        generatedUnionChanges({ before: before.codes, after: after.codes }),
      ],
    ]
    const parts = unions
      .filter(([, d]) => d.length)
      .map(([n, d]) => `${n} ${d.join(" ")}`)
    const changes = parts.join("; ") || "formatting only"
    out.push({
      rule: "S6",
      module: "src",
      message: `${repoPath({ repo, file: generated })} is stale (${changes}); run check:modules --write`,
    })
  }
  return out
}
