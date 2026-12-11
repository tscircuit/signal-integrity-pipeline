import { isDigit } from "./is-digit"
import { MISSING_HOST } from "./solver-middleware-shared"

/** Require the IPv4 loopback literal followed by a nonempty decimal port. */
export function isLoopbackHost(host: string = MISSING_HOST): boolean {
  const prefix = "127.0.0.1:"
  if (!host.startsWith(prefix) || host.length === prefix.length) return false
  for (let index = prefix.length; index < host.length; index++) {
    if (!isDigit(host[index])) return false
  }
  return true
}
