import { z } from "zod"
import type { RunSolver } from "../solver"
import type { LocalSolvers } from "./local-solvers"

const requestSchema = z
  .object({
    solver: z.literal("ngspice"),
    files: z.record(z.string()),
    args: z.array(z.string()),
    outputFiles: z.array(z.string()),
  })
  .strict()

/** Configuration for the local solver routes and their injectable adapters. */
export interface SolverMiddlewareOptions {
  runSolver?: RunSolver
  /** Give this middleware a separate queue for simulations and version probes. */
  maxConcurrentRuns?: number
  detectSolvers?: () => Promise<LocalSolvers>
  modelDirectory?: string
  boardFile?: string
  localBoardFile?: string
}

type SolverMiddlewareContext = Omit<
  Required<SolverMiddlewareOptions>,
  "detectSolvers" | "localBoardFile" | "maxConcurrentRuns"
> & {
  localBoardFile?: string
  solvers: () => Promise<LocalSolvers>
}

type HttpError = Error & {
  status?: number
}

const END_OF_DIRECTIVE = ""

const boardAsset = "ddr3-board.json"

const modelAssets = [
  "sn74lvc1g04.ibs",
  "sn65hvd72.ibs",
  "sprm552c.ibs",
  "W631GG6MB-12.ibs",
]

const MISSING_HOST = ""

const DDR3_BOARD_ROUTE = "/api/local-boards/ddr3"

export {
  END_OF_DIRECTIVE,
  requestSchema,
  type SolverMiddlewareContext,
  boardAsset,
  modelAssets,
  type HttpError,
  MISSING_HOST,
  DDR3_BOARD_ROUTE,
}
