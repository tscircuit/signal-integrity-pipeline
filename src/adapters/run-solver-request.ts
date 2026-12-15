import type { IncomingMessage, ServerResponse } from "node:http"
import { readRequestBody } from "./read-request-body"
import type {
  HttpError,
  SolverMiddlewareContext,
} from "./solver-middleware-shared"
import { solverRequest } from "./solver-request"
import { writeErrorResponse } from "./write-error-response"
import { writeJsonResponse } from "./write-json-response"

/** Read and validate the deck before reserving a solver slot. */
export async function runSolverRequest({
  request,
  response,
  context: { runSolver },
}: {
  request: IncomingMessage
  response: ServerResponse
  context: SolverMiddlewareContext
}): Promise<void> {
  if (request.headers["content-type"]?.split(";")[0] !== "application/json")
    return writeErrorResponse({
      response,
      status: 415,
      message: "Expected application/json",
    })
  const input = solverRequest(await readRequestBody(request))
  if (response.destroyed) return
  const controller = new AbortController()
  const disconnect = controller.abort.bind(controller)
  response.once("close", disconnect)
  try {
    const result = await runSolver(input, controller.signal)
    writeJsonResponse({ response, status: 200, body: result })
  } catch (error) {
    const failure = error as HttpError
    writeErrorResponse({
      response,
      status: failure?.status ?? 502,
      message: failure?.message ?? "Solver failed",
      cause: error,
    })
  } finally {
    response.off("close", disconnect)
  }
}
