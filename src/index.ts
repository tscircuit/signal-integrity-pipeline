// Root entry: pure (no node:*). Re-exports module surfaces only (check-modules S5).

export type { CircuitJson } from "./board"
export { pcbSimulationInput, stackupFromCircuitJson } from "./board"
export type { IbisSources } from "./buffers"
export { Diagnostic, type DiagnosticSubject, type FileMap } from "./kernel"
export type { Board, Experiment } from "./model"
export type { DiagnosticCode } from "./modules.generated"
export type {
  BoardIssue,
  RoutedInspection,
  SimulationResultRecord,
} from "./pipeline"
export {
  RoutedPipelineSolver,
  type StrobeBudget,
  simulationResultRecords,
  strobeBudget,
} from "./pipeline"
export { ChannelTransientAnalysisSolver, transmittedBits } from "./simulation"
export type { RunSolver, Solver, SolverRequest, SolverResult } from "./solver"
