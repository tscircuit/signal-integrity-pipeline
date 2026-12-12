/** Limit memory per hosted model, including responses without Content-Length. */
export const MAX_IBIS_BYTES = 16 * 1024 * 1024

/** Stop consuming a response as soon as it crosses the limit. */
export async function readLimited(
  stream: AsyncIterable<Buffer>,
): Promise<Buffer> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of stream) {
    size += chunk.length
    if (size > MAX_IBIS_BYTES) throw new Error("IBIS model exceeds 16 MiB")
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
