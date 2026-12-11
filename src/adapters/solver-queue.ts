import { availableParallelism } from "node:os"
import {
  DEFAULT_MAX_CONCURRENT_RUNS,
  validateMaxConcurrentRuns,
} from "../solver"
import { createSolverQueue } from "./create-solver-queue"
import type { SolverQueue } from "./solver-queue-shared"

const defaultLimit = Math.max(
  1,
  Math.min(DEFAULT_MAX_CONCURRENT_RUNS, availableParallelism() - 1),
)

const sharedQueue = createSolverQueue(defaultLimit)

/** Built-in execution shares the default budget. Injected runners can have their own admission. */
export function solverQueue({
  maxConcurrentRuns,
  shared = true,
}: {
  maxConcurrentRuns?: number
  shared?: boolean
}): SolverQueue {
  if (shared && maxConcurrentRuns === undefined) return sharedQueue
  return createSolverQueue(
    validateMaxConcurrentRuns(maxConcurrentRuns ?? defaultLimit),
  )
}
