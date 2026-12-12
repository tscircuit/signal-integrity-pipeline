import { Resolver } from "node:dns/promises"
import type { IncomingMessage } from "node:http"
import { get } from "node:https"
import { isIP } from "node:net"
import ipaddr from "ipaddr.js"

/** Bound DNS retries independently of the request timeout. */
const DNS_OPTIONS = { timeout: 3000, tries: 2 }

/** Connect to a checked public address while verifying TLS against the vendor hostname. */
export async function requestModel({
  url,
  signal,
}: {
  url: URL
  signal: AbortSignal
}): Promise<IncomingMessage> {
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    isIP(url.hostname) ||
    url.hostname.startsWith("[")
  ) {
    throw new Error("Expected a public HTTPS hostname for the IBIS model")
  }
  // Pin the checked address for this connection, including after every redirect.
  signal.throwIfAborted()
  const resolver = new Resolver(DNS_OPTIONS)
  const cancel = resolver.cancel.bind(resolver)
  signal.addEventListener("abort", cancel, { once: true })
  let addresses: string[]
  try {
    addresses = await resolver.resolve4(url.hostname)
  } finally {
    signal.removeEventListener("abort", cancel)
  }
  const [address] = addresses
  if (!address || ipaddr.parse(address).range() !== "unicast") {
    throw new Error("Expected a public IBIS model address")
  }
  signal.throwIfAborted()
  return new Promise<IncomingMessage>((resolve, reject) => {
    get(
      {
        hostname: address,
        servername: url.hostname,
        headers: { Host: url.hostname },
        path: url.pathname + url.search,
        agent: false,
        signal,
      },
      resolve,
    ).on("error", reject)
  })
}
