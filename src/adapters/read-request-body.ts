import type { IncomingMessage } from "node:http"

/** Parse a complete JSON request body. An interrupted transfer rejects before deck admission. */
export async function readRequestBody(
  request: IncomingMessage,
): Promise<unknown> {
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(chunk)
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"))
  } catch {
    throw new Error("Expected JSON request")
  }
}
