import type { ServerResponse } from "node:http"

/** Keep local responses out of browser caches. */
export function writeJsonResponse({
  response,
  status,
  body,
}: {
  response: ServerResponse
  status: number
  body: unknown
}): void {
  if (response.destroyed) return
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  })
  response.end(JSON.stringify(body))
}
