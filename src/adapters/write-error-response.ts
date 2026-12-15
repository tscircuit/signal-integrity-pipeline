import type { ServerResponse } from "node:http"
import { Diagnostic } from "../kernel"
import { writeJsonResponse } from "./write-json-response"

/** Return a readable JSON error to the browser adapter. */
export function writeErrorResponse({
  response,
  status,
  message,
  cause,
}: {
  response: ServerResponse
  status: number
  message: string
  cause?: unknown
}): void {
  writeJsonResponse({
    response,
    status,
    body: { error: message, diagnostic: Diagnostic.from(cause) },
  })
}
