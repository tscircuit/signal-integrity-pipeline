import type { IncomingMessage, ServerResponse } from "node:http"
import { join } from "node:path"
import type { RunSolver } from "../solver"
import { createSolverLookup } from "./create-solver-lookup"
import { detectLocalSolvers } from "./detect-local-solvers"
import { routeHttpRequest } from "./route-http-request"
import { runNativeRequest } from "./run-native-request"
import {
  boardAsset,
  type HttpError,
  type SolverMiddlewareContext,
  type SolverMiddlewareOptions,
} from "./solver-middleware-shared"
import { solverQueue } from "./solver-queue"
import { writeErrorResponse } from "./write-error-response"

/** The middleware signature required by the Vite request chain. */
type Middleware = (
  request: IncomingMessage,
  response: ServerResponse,
  next: () => void,
) => void

/** Same-origin local API with a shared limit for native runs and version probes. */
export function createSolverMiddleware({
  runSolver,
  maxConcurrentRuns,
  detectSolvers = detectLocalSolvers,
  modelDirectory = process.env.IBIS_MODEL_DIR ?? "models",
  boardFile = process.env.SI_DDR3_BOARD ?? join(modelDirectory, boardAsset),
  localBoardFile,
}: SolverMiddlewareOptions = {}): Middleware {
  const queue = solverQueue({
    maxConcurrentRuns,
    shared: runSolver === undefined,
  })
  const run: RunSolver =
    runSolver ?? ((request, signal) => runNativeRequest({ request, signal }))
  const context: SolverMiddlewareContext = {
    runSolver: (request, signal) => queue(() => run(request, signal), signal),
    modelDirectory,
    boardFile,
    localBoardFile,
    solvers: createSolverLookup(() => queue(detectSolvers)),
  }
  return (request, response, next) => {
    const path = request.url?.split("?")[0] ?? ""
    if (!path.startsWith("/api/")) return next()
    void routeHttpRequest({ request, response, path, context }).catch(
      (error: HttpError) =>
        writeErrorResponse({
          response,
          status: error?.status ?? 400,
          message: error?.message ?? "Request failed",
          cause: error,
        }),
    )
  }
}

export type { SolverMiddlewareOptions } from "./solver-middleware-shared"
