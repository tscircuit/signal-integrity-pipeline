import { isoDate } from "./iso-date"
import type { Violation } from "./types"

/** Report an invalid or expired exemption. */
export function exemptionViolation({
  expires,
  module,
  what,
  today,
}: {
  expires: unknown
  module: string
  what: string
  today: string
}): Violation | undefined {
  if (!isoDate(expires))
    return {
      rule: "EX",
      module,
      message: `${what}: "expires" must be an ISO date (YYYY-MM-DD), got ${JSON.stringify(expires)}`,
    }
  if (today > expires)
    return {
      rule: "EX",
      module,
      message: `${what} expired on ${expires}; finish the move and delete the entry from tools/exemptions.json`,
    }
}
