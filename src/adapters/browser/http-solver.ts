import { Diagnostic } from "../../kernel"
import {
  DEFAULT_MAX_CONCURRENT_RUNS,
  type RunSolver,
  type SolverRequest,
  type SolverResult,
} from "../../solver"
import { fail } from "../diagnostics"

/** Browser transport and cancellation options for a solver run. */
export interface HttpSolverOptions {
  fetch?: (url: string, options: RequestInit) => Promise<Response>
  signal?: AbortSignal
}

/** Run the existing solver protocol against the same-origin, local-only Vite backend. */
export function createHttpSolver({
  fetch = globalThis.fetch,
  signal,
}: HttpSolverOptions = {}): RunSolver {
  /** The request can be cancelled by the transient stage or by the browser caller. */
  const run = async (
    request: SolverRequest,
    requestSignal?: AbortSignal,
  ): Promise<SolverResult> => {
    let fetchSignal = signal ?? requestSignal
    if (signal && requestSignal)
      fetchSignal = AbortSignal.any([signal, requestSignal])
    const response = await fetch("/api/run-solver", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: fetchSignal,
    })
    const result = (await response.json()) as SolverResult & {
      error?: string
      diagnostic?: unknown
    }
    if (!response.ok) {
      const diagnostic = Diagnostic.from(result?.diagnostic)
      if (diagnostic) throw diagnostic
      let message = `Local backend returned HTTP ${response.status}`
      if (typeof result?.error === "string") message = result.error
      fail("native_solver", message, {
        upstream: { source: "http", code: response.status },
      })
    }
    if (
      !result ||
      typeof result.stdout !== "string" ||
      typeof result.stderr !== "string" ||
      !result.files ||
      typeof result.files !== "object" ||
      Array.isArray(result.files) ||
      Object.values(result.files).some((body) => typeof body !== "string")
    )
      fail("native_solver", "Invalid local backend solver result")
    if (result.exitCode !== undefined && result.exitCode !== 0) {
      if (!Number.isInteger(result.exitCode))
        fail("native_solver", "Invalid solver exit code")
      fail("native_solver", `ngspice exited ${result.exitCode}`, {
        upstream: { source: request.solver, code: result.exitCode },
      })
    }
    for (const path of request.outputFiles) {
      if (Object.hasOwn(result.files, path)) continue
      fail("native_solver", `Local backend omitted ${path}`)
    }
    return result
  }
  return Object.assign(run, { maxConcurrentRuns: DEFAULT_MAX_CONCURRENT_RUNS })
}
