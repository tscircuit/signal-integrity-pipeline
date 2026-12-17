import { BaseSolver } from "@tscircuit/solver-utils"
import type { GraphicsObject } from "graphics-debug"
import { renderPlanDrawing, simulationStackup } from "../board"
import { type Artifact, Diagnostic } from "../kernel"
import type { Board, Experiment } from "../model"
import { buildExperiment } from "./build-experiment"
import { experimentManifest } from "./experiment-manifest"
import { captureBoard } from "./plan/capture-board"
import { type ValidatedBoard, validatePlanningBoard } from "./plan/input"
import { buildPlanVisualScene, type FailedPlanAttempt } from "./plan/visual"

/** The plan solver performs exactly one channel simulation's lowering per step. */
export class TransientChannelSimulationPlanSolver extends BaseSolver {
  override MAX_ITERATIONS = Infinity
  private readonly input: Board
  private stack?: ReturnType<typeof simulationStackup>
  private validatedBoard?: ValidatedBoard
  private readonly experiments: Experiment[] = []
  private totalChannelPcbTraceCount = 0
  private output?: Board
  private artifacts: readonly Artifact[] = []
  private failedAttempt?: FailedPlanAttempt
  /** Capture a single board and model version for the whole planning run. */
  constructor(input: Board) {
    super()
    this.input = captureBoard(input)
  }
  /** Prepare the next channel simulation and finalize once all plans are ready. */
  override _step(): void {
    try {
      this.validatedBoard ??= validatePlanningBoard(this.input)
    } catch (error) {
      this.failedAttempt = { error }
      throw error
    }
    const { channelSimulations, nearbyGapMm } = this.validatedBoard
    const validatedChannelSimulation =
      channelSimulations[this.experiments.length]
    if (validatedChannelSimulation) {
      try {
        this.stack ??= simulationStackup(this.input.circuitJson)
        const plan = buildExperiment({
          input: { ...this.input, ...this.stack },
          nearbyGapMm,
          validatedChannelSimulation,
        })
        this.experiments.push(plan)
        this.totalChannelPcbTraceCount += plan.scope.channelPcbTraceIds.length
      } catch (error) {
        this.failedAttempt = {
          channelSimulation: validatedChannelSimulation.channelSimulation,
          error,
        }
        throw error
      }
    }
    const channelSimulationCount = this.experiments.length
    this.stats = {
      channelSimulationCount,
      totalChannelPcbTraceCount: this.totalChannelPcbTraceCount,
    }
    if (channelSimulationCount !== channelSimulations.length) return
    try {
      const experiments = Object.freeze([...this.experiments])
      this.artifacts = Object.freeze([
        experimentManifest({
          experiments,
          input: this.input,
        }),
      ])
      this.output = Object.freeze({ ...this.input, experiments })
    } catch (error) {
      this.failedAttempt = { error }
      throw error
    }
    this.solved = true
  }
  /** No partially planned channel simulation list escapes. */
  override getOutput(): Board {
    if (!this.output)
      throw new Error("Transient channel simulation plan is incomplete")
    return this.output
  }
  /** The manifest is emitted once for the whole board. */
  getArtifacts(): readonly Artifact[] {
    return this.artifacts
  }
  /** The input captured at construction. */
  override getConstructorParams(): ConstructorParameters<
    typeof TransientChannelSimulationPlanSolver
  > {
    return [
      Object.freeze({
        ...this.input,
        circuitJson: structuredClone(this.input.circuitJson),
      }),
    ]
  }
  /** Inspect the most recent attempted channel simulation and its board. */
  override visualize(): GraphicsObject {
    const error = this.failedAttempt?.error
    let circuitJson = this.input.circuitJson
    if (error instanceof Diagnostic && error.code === "circuit_schema")
      circuitJson = []
    return renderPlanDrawing(
      buildPlanVisualScene({
        circuitJson,
        plan: this.experiments.at(-1),
        failed: this.failedAttempt,
        error: this.error || null,
        solved: this.solved,
      }),
    )
  }
}
