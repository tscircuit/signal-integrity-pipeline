import { exemptionViolation } from "./exemption-violation"
import { toPosix } from "./to-posix"
import { todayUtc } from "./today-utc"
import type {
  ActiveExemptions,
  Exemptions,
  ModuleInfo,
  Violation,
  WaiverRuleName,
} from "./types"

/** Validates expiry; returns the waivers that are still in force plus EX violations. */
export function activeExemptions({
  ex,
  today = todayUtc(),
}: {
  ex: Exemptions
  today?: string
}): ActiveExemptions {
  const violations: Violation[] = []
  const waivers = new Map<ModuleInfo["dir"], Set<WaiverRuleName>>()
  let legacy: string[] = []
  if (ex.legacy) {
    const violation = exemptionViolation({
      expires: ex.legacy.expires,
      module: "src",
      what: "legacy exemption",
      today,
    })
    if (violation) violations.push(violation)
    else legacy = (ex.legacy.paths ?? []).map(toPosix)
  }
  for (const [dir, w] of Object.entries(ex.modules ?? {})) {
    const what = `waiver of ${(w?.waive ?? []).join("/") || "nothing"}`
    const violation = exemptionViolation({
      expires: w?.expires,
      module: dir,
      what,
      today,
    })
    if (violation) {
      violations.push(violation)
      continue
    }
    const bad = (w.waive ?? []).filter((r) => !["M1", "M2", "M3"].includes(r))
    if (bad.length)
      violations.push({
        rule: "EX",
        module: dir,
        message: `only M1-M3 can be waived, not ${bad.join(", ")}`,
      })
    waivers.set(dir, new Set(w.waive ?? []))
  }
  return { legacy, waivers, violations }
}
