export interface ModuleInfo {
  dir: string
  root: string
  tests: string
}

export type Rule = `M${1 | 2 | 3}` | "EX" | `S${1 | 2 | 3 | 4 | 5 | 6 | 7}`

export interface Violation {
  rule: Rule
  module?: string
  message: string
}

export interface Exemptions {
  legacy?: {
    expires: string
    paths: string[]
  }
  modules?: Record<
    string,
    {
      expires: string
      waive: string[]
    }
  >
}

export interface CheckOptions {
  /** Today's date as YYYY-MM-DD (UTC). Defaults to the current date. */
  today?: string
  exemptions?: Exemptions
}

/** A string literal or a word from a regular expression in a test assertion. */
export type AssertionLiteral = string

export interface DiagnosticsCall {
  file: string
  domain?: string
  codes?: string[]
  problem?: string
}

/** Parsed exemptions and any reported file error. */
export type LoadedExemptions = {
  value: Exemptions
  problem?: string
}

/** A rule name supplied by a module waiver. */
export type WaiverRuleName = string

/** Paths and module waivers still in force, plus exemption violations. */
export type ActiveExemptions = {
  legacy: string[]
  waivers: Map<ModuleInfo["dir"], Set<WaiverRuleName>>
  violations: Violation[]
}

/** Literals in assertion arguments or in the iterable of a table-driven assertion loop. */
export type AssertionLiterals = Set<AssertionLiteral>

/** What was found and which module rule it violates. */
export interface ModuleViolation {
  rule: "M1" | "M2" | "M3"
  message: string
}

export interface ImportEdge {
  file: string
  specifier: string
  target?: string
}

/** The literals declared in the generated module and diagnostic code unions. */
export type GeneratedModuleLiterals = {
  domains: Set<string>
  codes: Set<string>
}
