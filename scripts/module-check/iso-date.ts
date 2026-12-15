import {
  ISO_DATE_LENGTH,
  ISO_DAY_SEPARATOR,
  ISO_MONTH_SEPARATOR,
} from "./constants"

/** True when the value is a real YYYY-MM-DD date string, so malformed expiry dates are caught. */
export function isoDate(s: unknown): s is string {
  if (typeof s !== "string" || s.length !== ISO_DATE_LENGTH) return false
  if (s[ISO_MONTH_SEPARATOR] !== "-" || s[ISO_DAY_SEPARATOR] !== "-")
    return false
  const year = s.slice(0, ISO_MONTH_SEPARATOR)
  const month = s.slice(ISO_MONTH_SEPARATOR + 1, ISO_DAY_SEPARATOR)
  const day = s.slice(ISO_DAY_SEPARATOR + 1)
  const digits = year + month + day
  for (const digit of digits) if (digit < "0" || digit > "9") return false
  return !Number.isNaN(Date.parse(s))
}
