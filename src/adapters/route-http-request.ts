import type { IncomingMessage, ServerResponse } from "node:http"
import { isLoopbackHost } from "./is-loopback-host"
import { streamLocalBoard } from "./local-board"
import { runSolverRequest } from "./run-solver-request"
import {
  DDR3_BOARD_ROUTE,
  type SolverMiddlewareContext,
} from "./solver-middleware-shared"
import { writeErrorResponse } from "./write-error-response"
import { writeJsonResponse } from "./write-json-response"
import { writeLocalAssetResponse } from "./write-local-asset-response"

/** Dispatch local API requests after the same-origin check. */
export async function routeHttpRequest({
  request,
  response,
  path,
  context,
}: {
  request: IncomingMessage
  response: ServerResponse
  path: string
  context: SolverMiddlewareContext
}): Promise<void> {
  if (
    !isLoopbackHost(request.headers.host) ||
    (path === DDR3_BOARD_ROUTE &&
      request.socket.remoteAddress !== "127.0.0.1") ||
    (request.headers.origin &&
      request.headers.origin !== `http://${request.headers.host}`)
  )
    return writeErrorResponse({
      response,
      status: 403,
      message: "Expected same-origin 127.0.0.1 request",
    })
  if (path === "/api/solvers" && request.method === "GET") {
    return writeJsonResponse({
      response,
      status: 200,
      body: await context.solvers(),
    })
  }
  if (path === DDR3_BOARD_ROUTE && request.method === "GET") {
    if (await streamLocalBoard({ response, path: context.localBoardFile }))
      return
    return writeErrorResponse({
      response,
      status: 404,
      message:
        "The DDR3 sample Circuit JSON is unavailable. Check SI_DDR3_BOARD if set.",
    })
  }
  if (path.startsWith("/api/local-assets/") && request.method === "GET")
    return writeLocalAssetResponse({
      response,
      name: path.slice("/api/local-assets/".length),
      context,
    })
  if (path === "/api/run-solver" && request.method === "POST")
    return runSolverRequest({ request, response, context })
  let status = 404
  if (
    path === "/api/solvers" ||
    path === "/api/run-solver" ||
    path === DDR3_BOARD_ROUTE
  )
    status = 405
  writeErrorResponse({
    response,
    status,
    message: "Unknown API route or method",
  })
}
