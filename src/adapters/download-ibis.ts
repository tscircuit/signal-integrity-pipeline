import { MAX_IBIS_BYTES, readLimited } from "./read-limited"
import { requestModel } from "./request-model"

/** Allow short vendor redirect chains within one download deadline. */
const MAX_REDIRECTS = 3
const DOWNLOAD_TIMEOUT_MS = 30_000

/** Check each destination before accepting a bounded IBIS file. */
export async function downloadIbis(source: string): Promise<Buffer> {
  let url = new URL(source)
  if (!url.pathname.toLowerCase().endsWith(".ibs"))
    throw new Error(
      "Expected a direct .ibs URL. Extract archives before simulation.",
    )
  const signal = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await requestModel({ url, signal })
    const { statusCode, headers } = response
    try {
      if (
        headers.location &&
        [301, 302, 303, 307, 308].includes(statusCode ?? 0)
      ) {
        url = new URL(headers.location, url)
        continue
      }
      if (statusCode !== 200)
        throw new Error(`IBIS download failed (HTTP ${statusCode})`)
      if (Number(headers["content-length"]) > MAX_IBIS_BYTES)
        throw new Error("IBIS download exceeds 16 MiB")
      return await readLimited(response)
    } finally {
      response.destroy()
    }
  }
  throw new Error("Too many IBIS redirects")
}
