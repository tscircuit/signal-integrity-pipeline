/** Limit memory per hosted model, including responses without Content-Length. */
export const MAX_IBIS_BYTES = 16 * 1024 * 1024

/** Stop consuming a response as soon as it crosses the limit. */
export async function readLimited(
  stream: AsyncIterable<Buffer>,
): Promise<Buffer> {
  // Keep memory bounded even when the server sends many tiny chunks.
  const bytes = Buffer.allocUnsafe(MAX_IBIS_BYTES)
  let size = 0
  for await (const chunk of stream) {
    if (size + chunk.length > MAX_IBIS_BYTES)
      throw new Error("IBIS model exceeds 16 MiB")
    bytes.set(chunk, size)
    size += chunk.length
  }
  return Buffer.from(bytes.subarray(0, size))
}
