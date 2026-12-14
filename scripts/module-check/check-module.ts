import { activeExemptions } from "./active-exemptions"
import { assertedLiterals } from "./asserted-literals"
import { findDiagnosticsCalls } from "./find-diagnostics-calls"
import { isTestFile } from "./is-test-file"
import { toPosix } from "./to-posix"
import type {
  AssertionLiteral,
  CheckOptions,
  ModuleInfo,
  ModuleViolation,
  Violation,
  WaiverRuleName,
} from "./types"
import { walk } from "./walk"

/** Checks one runtime module against M1-M3, skipping rules its exemption waives. */
export function checkModule({
  m,
  options = {},
}: {
  m: ModuleInfo
  options?: CheckOptions
}): Violation[] {
  if (m.dir === "model") return []
  const { waivers } = activeExemptions({
    ex: options.exemptions ?? {},
    today: options.today,
  })
  const waived = waivers.get(m.dir) ?? new Set<WaiverRuleName>()
  const out: ModuleViolation[] = []

  const calls = findDiagnosticsCalls(m.root)
  if (calls.length !== 1) {
    const files = calls.map((call) => toPosix(call.file))
    let locations = ""
    if (files.length) locations = ` (${files.join(", ")})`
    const expected = `expected exactly one diagnostics('${m.dir}', [...] as const) call`
    out.push({
      rule: "M1",
      message: `${expected}, found ${calls.length}${locations}`,
    })
  }
  for (const c of calls) {
    if (c.problem) {
      out.push({ rule: "M1", message: `${toPosix(c.file)}: ${c.problem}` })
      continue
    }
    if (c.domain !== m.dir)
      out.push({
        rule: "M1",
        message: `${toPosix(c.file)}: diagnostics domain '${c.domain}' must be the directory name '${m.dir}'`,
      })
  }

  const tests = walk({ dir: m.tests, keep: isTestFile })
  if (!tests.length) {
    out.push({
      rule: "M2",
      message: `${toPosix(m.tests)}/ has no *.test.* file`,
    })
  }

  const codes = [...new Set(calls.flatMap((c) => c.codes ?? []))]
  if (codes.length && tests.length) {
    const asserted = new Set<AssertionLiteral>()
    for (const t of tests) for (const s of assertedLiterals(t)) asserted.add(s)
    for (const code of codes)
      if (!asserted.has(code))
        out.push({
          rule: "M3",
          message: `declared code '${code}' is not asserted by any test in ${toPosix(m.tests)}/`,
        })
  }
  return out
    .filter(({ rule }) => !waived.has(rule))
    .map(({ rule, message }) => ({ rule, module: m.dir, message }))
}
