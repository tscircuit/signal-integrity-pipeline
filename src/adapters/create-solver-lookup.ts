import type { LocalSolvers } from "./local-solvers"

/** Cache a successful version probe and allow retry after a rejected probe. */
export function createSolverLookup(
  detectSolvers: () => Promise<LocalSolvers>,
): () => Promise<LocalSolvers> {
  let solvers: Promise<LocalSolvers> | undefined
  return () => {
    solvers ??= detectSolvers().catch((error) => {
      solvers = undefined
      throw error
    })
    return solvers
  }
}
