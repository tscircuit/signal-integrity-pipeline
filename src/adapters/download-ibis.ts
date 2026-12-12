import { fail } from "./diagnostics"
import { MAX_IBIS_BYTES, readLimited } from "./read-limited"
import { requestModel } from "./request-model"

/** Allow short vendor redirect chains within one download deadline. */
const MAX_REDIRECTS = 3
const DOWNLOAD_TIMEOUT_MS = 30_000

/** HTTP responses that direct the download to the Location header. */
const REDIRECT_STATUS_CODES = new Set([
  301, // Moved Permanently
  302, // Found
  303, // See Other
  307, // Temporary Redirect
  308, // Permanent Redirect
])

/** Check each destination before accepting a bounded IBIS file. */
export async function downloadIbis(source: string): Promise<Buffer> {
  let url = new URL(source)
  if (!url.pathname.toLowerCase().endsWith(".ibs"))
    throw new Error(
      "Expected a direct .ibs URL. Extract archives before simulation.",
    )
  const signal = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS)
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await requestModel({ url, signal })
      const { statusCode, headers } = response
      try {
        if (statusCode === undefined)
          throw new Error("IBIS download failed (missing HTTP status code)")
        if (headers.location && REDIRECT_STATUS_CODES.has(statusCode)) {
          const next = URL.parse(headers.location, url)
          if (!next) throw new Error("Invalid IBIS redirect URL")
          url = next
          continue
        }
        if (statusCode !== 200)
          throw new Error(`IBIS download failed (HTTP ${statusCode})`)
        const encoding = headers["content-encoding"]
        if (encoding && encoding.toLowerCase() !== "identity")
          throw new Error("Expected an uncompressed IBIS response")
        if (Number(headers["content-length"]) > MAX_IBIS_BYTES)
          throw new Error("IBIS model exceeds 16 MiB")
        return await readLimited(response)
      } finally {
        response.destroy()
      }
    }
    throw new Error("Too many IBIS redirects")
  } catch (error) {
    // Report only the original public model, never a signed redirect location.
    const model = new URL(source)
    const label = model.origin + model.pathname
    if (signal.aborted)
      fail("ibis_asset", `${label}: IBIS download timed out after 30 seconds`)
    if (error instanceof Error) fail("ibis_asset", `${label}: ${error.message}`)
    fail("ibis_asset", `${label}: IBIS download failed`)
  }
}
