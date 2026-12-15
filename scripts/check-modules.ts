/**
 * bun run check:modules [--write]
 * The module list is the filesystem. The type-only model module has no diagnostics or runtime tests.
 *
 * A module is a directory src/<dir>/ containing index.ts.
 * Fails the build (exit 1, one line per violation) unless, for EVERY module:
 *   M1  exactly one `diagnostics('<dir>', [ ...literal strings ])` call. Codes may be shared across
 *       modules (today 10 codes have raisers in >1 file); the generated DiagnosticCode union is the
 *       de-duplicated set and tests/compat/codes.test.ts asserts it EQUALS today's raised-code set
 *   M2  tests/<dir>/ exists with >= 1 test file (every module is tested; no list of modules anywhere)
 *   M3  every code in the module's diagnostics tuple is raised by at least one test in tests/<dir>/
 *       (grep for the literal in an assertion: rejects(..., {code:'x'})) — no declared-but-untested failure
 *   EX  tools/exemptions.json may waive M1-M3 for a module with an ISO expiry date; expired => fail (migration)
 * For src/ as a whole:
 *   S1  no directory under src/ without index.ts (no unowned code); src/*.ts only index.ts + modules.generated.ts
 *   S2  a cross-module import must target the module folder `../<other>` (internals unreachable)
 *   S3  the module import graph is acyclic (derived from imports; there is no declared layer list)
 *   S4  `node:*` and fs/child_process imports appear only in src/adapters/**
 *   S5  src/index.ts imports only `./<module>` and ./modules.generated
 *   S6  src/modules.generated.ts equals the generated DomainName + DiagnosticCode unions (--write regenerates)
 *   S7  the model module may only import its own files and external types
 *
 * Migration (tools/exemptions.json, see ARCHITECTURE.md "Staged migration"):
 *   { "legacy":  { "expires": "YYYY-MM-DD", "paths": ["src/old.ts", "src/legacy/", ...] },
 *     "modules": { "<dir>": { "expires": "YYYY-MM-DD", "waive": ["M2", "M3"] } } }
 *   A legacy path (file, or directory with a trailing '/') is exempt from S1 and S4, may be imported by
 *   src/index.ts (S5), and is never a module. A module waiver suppresses the listed M-rules. Entries are
 *   valid through their expiry day (UTC); after it they fail EX and stop waiving anything.
 */
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { formatViolation } from "./module-check/format-violation"
import { runChecks } from "./module-check/run-checks"

export { activeExemptions } from "./module-check/active-exemptions"
export { checkModule } from "./module-check/check-module"
export { checkSource } from "./module-check/check-source"
export { discoverModules } from "./module-check/discover-modules"
export { findDiagnosticsCalls } from "./module-check/find-diagnostics-calls"
export { formatViolation } from "./module-check/format-violation"
export { parseModulesGenerated } from "./module-check/parse-modules-generated"
export { renderModulesGenerated } from "./module-check/render-modules-generated"
export { runChecks } from "./module-check/run-checks"
export type {
  CheckOptions,
  DiagnosticsCall,
  Exemptions,
  ModuleInfo,
  Rule,
  Violation,
} from "./module-check/types"

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
  const violations = runChecks({
    root,
    write: process.argv.includes("--write"),
  })
  for (const v of violations) console.log(formatViolation(v))
  process.exit(violations.length ? 1 : 0)
}
