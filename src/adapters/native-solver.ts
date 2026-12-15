import {
  DEFAULT_MAX_CONCURRENT_RUNS,
  type RunSolver,
  type SolverRequest,
} from "../solver"
import type { NativeSolverOptions } from "./native-solver-options"
import { runNativeRequest } from "./run-native-request"
import { solverQueue } from "./solver-queue"

/**
 * Executes only requests passed by the caller; never installs or downloads tools.
 * Lifecycle: validate -> mkdtemp -> write -> spawn -> collect, with rm in `finally`.
 * Cleanup runs on every path (finally). Collects only requested outputFiles, each contained in the workdir.
 */
export function createNativeSolver({
  tools,
  maxConcurrentRuns,
}: NativeSolverOptions = {}): RunSolver {
  const queue = solverQueue({ maxConcurrentRuns })
  return Object.assign(
    (request: SolverRequest, signal?: AbortSignal) =>
      queue(() => runNativeRequest({ request, tools, signal }), signal),
    {
      nativeBinaryRaw: true as const,
      maxConcurrentRuns: maxConcurrentRuns ?? DEFAULT_MAX_CONCURRENT_RUNS,
    },
  )
}
