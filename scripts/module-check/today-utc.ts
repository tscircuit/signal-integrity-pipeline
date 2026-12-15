import { ISO_DATE_LENGTH } from "./constants"

/** Today's date as YYYY-MM-DD in UTC, the format exemption expiry dates are compared against. */
export const todayUtc = (): string =>
  new Date().toISOString().slice(0, ISO_DATE_LENGTH)
