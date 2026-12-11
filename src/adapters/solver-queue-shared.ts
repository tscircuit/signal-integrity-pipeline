/** Submit a process or version probe to a bounded queue. */
type SolverQueue = <T>(
  run: () => Promise<T>,
  signal?: AbortSignal,
) => Promise<T>

export type { SolverQueue }
