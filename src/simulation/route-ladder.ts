import type { RouteLadderInput } from "./route-ladder-input"
import { routeLadderSteps } from "./route-ladder-steps"

/** A stamped node and its longitudinal position in millimetres. */
interface RouteLadderNode {
  position: number
  node: string
}

/** The stamped lines, per-wire nodes and cell statistics of a route ladder. */
export interface RouteLadder {
  /** Local sheet diffusion time by cell for mixed stacks. Null marks a half-space. */
  cellPlaneTimes?: (number | null)[]
  lines: string[]
  cells: number
  maximumDelaySeconds: number
  /** Cells whose own conductor skin share was reduced to keep the shared remainder passive. */
  cappedSkinCells: number
  /** Number of causal loss poles stamped in the finished ladder. */
  lossPoleCount: number
  wireNodes: Map<number, RouteLadderNode[]>
}

/** Drain the canonical ladder assembly when interactive stepping is unnecessary. */
export function routeLadder(input: RouteLadderInput): RouteLadder {
  const steps = routeLadderSteps(input)
  let result = steps.next()
  while (!result.done) result = steps.next()
  return result.value
}
