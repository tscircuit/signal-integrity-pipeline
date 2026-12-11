import type { SolverQueue } from "./solver-queue-shared"

/** Start waiting work in submission order as each process releases its slot. */
export function createSolverQueue(limit: number): SolverQueue {
  let active = 0
  const waiting: (() => void)[] = []
  return async (run, signal) => {
    signal?.throwIfAborted()
    if (active < limit) active++
    else
      await new Promise<void>((resolve, reject) => {
        /** Transfer an active slot and stop listening for queued cancellation. */
        const start = (): void => {
          signal?.removeEventListener("abort", cancel)
          resolve()
        }
        /** Withdraw the request while its slot is still waiting in the queue. */
        const cancel = (): void => {
          waiting.splice(waiting.indexOf(start), 1)
          reject(signal?.reason)
        }
        waiting.push(start)
        signal?.addEventListener("abort", cancel, { once: true })
      })
    try {
      signal?.throwIfAborted()
      return await run()
    } finally {
      const next = waiting.shift()
      if (next) next()
      else active--
    }
  }
}
