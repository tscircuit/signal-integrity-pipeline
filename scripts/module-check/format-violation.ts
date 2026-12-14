import type { Violation } from "./types"

/** One report line for a violation: rule, module, message. */
export const formatViolation = (v: Violation): string =>
  `${v.rule} ${v.module ?? "src"}: ${v.message}`
