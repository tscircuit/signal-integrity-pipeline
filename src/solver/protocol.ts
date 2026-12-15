export type Solver = "ngspice"

export interface SolverRequest {
  solver: Solver
  /** Paths relative to the solver's isolated working directory. */
  files: Record<string, string>
  args: string[]
  outputFiles: string[]
  /** Local real binary raw data carried as base64 in the text protocol. */
  nativeBinaryRaw?: true
}

export interface SolverResult {
  stdout: string
  stderr: string
  files: Record<string, string>
  exitCode?: number
}

/** Reject on failure or return a nonzero exitCode. Logs are evidence only. */
export interface RunSolver {
  (request: SolverRequest, signal?: AbortSignal): Promise<SolverResult>
  /** This runner can return binary raw data in the caller's byte order. */
  readonly nativeBinaryRaw?: true
  /** Preferred concurrent submissions for this runner. Defaults to one. */
  readonly maxConcurrentRuns?: number
}

/** What a solver-spending operation is handed. Only post-validation pipeline stages can build one. */
export interface SolverContext {
  readonly runSolver: RunSolver
  readonly progress: (message: string) => void
  /** Maximum concurrent transients submitted by one routed pipeline. */
  readonly maxConcurrentRuns?: number
}
