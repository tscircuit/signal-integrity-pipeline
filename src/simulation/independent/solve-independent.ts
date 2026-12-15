import { rootScope } from "../../kernel"
import { formatSpiceVectors, type SpiceVector } from "../../observation"
import { invoke, type RunSolver, validateMaxConcurrentRuns } from "../../solver"
import { fail } from "../diagnostics"
import { routedRequest } from "../routed-request"
import { independentJobs } from "./independent-jobs"
import { linearDeck } from "./linear-deck"
import { sampleJob } from "./sample-job"

/** Sample spacing controls output only. The input deck retains its transient settings. */
export interface IndependentInput {
  deck: string
  /** Set true to relax slope-triggered breakpoints on lossless lines only. */
  relaxLineBreakpoints?: boolean
  sampleStepSeconds: number
  runSolver: RunSolver
  signal?: AbortSignal
}
/** One common grid with named voltage vectors and per-process provenance. */
export interface IndependentResult {
  relaxLineBreakpoints: boolean
  vectors: SpiceVector[]
  jobs: { devices: string[]; saves: string[]; stdout: string; stderr: string }[]
  toRaw: () => string
}

/** Run disjoint linear networks in a bounded pool and publish only complete results. */
export async function solveIndependent({
  deck,
  relaxLineBreakpoints = false,
  sampleStepSeconds,
  runSolver,
  signal,
}: IndependentInput): Promise<IndependentResult> {
  signal?.throwIfAborted()
  if (typeof relaxLineBreakpoints !== "boolean")
    fail("simulation_capability", "Expected a boolean for relaxLineBreakpoints")
  const input = linearDeck(deck)
  const jobs = independentJobs({ ...input, relaxLineBreakpoints })
  const duration = input.durationSeconds
  const intervals = Math.round(duration / sampleStepSeconds)
  if (
    !Number.isSafeInteger(intervals) ||
    intervals < 1 ||
    Math.abs(intervals * sampleStepSeconds - duration) >
      Number.EPSILON * duration * 2
  )
    fail("simulation_timing", "Output step must divide the transient duration")
  const times = Array.from(
    { length: intervals + 1 },
    (_, i) => i * sampleStepSeconds,
  )
  times[intervals] = duration
  const limit = validateMaxConcurrentRuns(runSolver.maxConcurrentRuns ?? 1)
  const controller = new AbortController()
  let cancellation = controller.signal
  if (signal) cancellation = AbortSignal.any([signal, cancellation])
  const results: IndependentResult["jobs"] = []
  const sampled = new Map<string, SpiceVector>()
  let next = 0
  const workers = Array.from(
    { length: Math.min(limit, jobs.length) },
    async () => {
      while (next < jobs.length) {
        cancellation.throwIfAborted()
        const index = next++
        const job = jobs[index]
        const request = routedRequest(job)
        if (runSolver.nativeBinaryRaw) request.nativeBinaryRaw = true
        const { value } = await invoke({
          context: { runSolver, progress: () => {} },
          scope: rootScope("solver").child("independent", String(index)),
          request,
          signal: cancellation,
        })
        for (const v of sampleJob({
          raw: value.outputs["waveform.raw"],
          nativeBinaryRaw: request.nativeBinaryRaw,
          saves: job.saves,
          times,
        }))
          sampled.set(v.name, v)
        results[index] = {
          devices: job.devices,
          saves: job.saves,
          stdout: value.stdout,
          stderr: value.stderr,
        }
      }
    },
  )
  try {
    await Promise.all(workers)
  } catch (error) {
    controller.abort(error)
    await Promise.allSettled(workers)
    throw error
  }
  signal?.throwIfAborted()
  const vectors = [
    { name: "time", type: "time", values: times },
    ...input.saves.map((name) => sampled.get(name)!),
  ]
  for (const { name, positive, negative } of input.differences) {
    const a = sampled.get(positive)!.values
    const b = sampled.get(negative)!.values
    vectors.push({ name, type: "notype", values: a.map((x, i) => x - b[i]) })
  }
  return {
    relaxLineBreakpoints,
    vectors,
    jobs: results,
    toRaw: () => formatSpiceVectors(vectors),
  }
}
