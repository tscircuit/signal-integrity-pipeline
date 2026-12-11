import type { ServerResponse } from "node:http"
import { writeJsonResponse } from "./write-json-response"

/** Return a readable JSON error to the browser adapter. */
export function writeErrorResponse({
  response,
  status,
  message,
}: {
  response: ServerResponse
  status: number
  message: string
}): void {
  writeJsonResponse({ response, status, body: { error: message } })
}
