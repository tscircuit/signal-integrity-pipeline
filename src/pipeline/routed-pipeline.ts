import type { PipelineStep } from "@tscircuit/solver-utils"
import {
  BasePipelineSolver,
  type BaseSolver,
  definePipelineStep,
} from "@tscircuit/solver-utils"
import type { GraphicsObject } from "graphics-debug"
import {
  type CircuitJson,
  CopperGeometryExtractionStage,
  getBoardBounds,
  routeBoardDrawing,
  routeLengths,
  routeStrip,
  routeText,
  routeTones,
  routeView,
  withRouteDrawing,
} from "../board"
import {
  type Artifact,
  ArtifactLedger,
  type FileMap,
  rootScope,
  sha256,
  snapshot,
} from "../kernel"
import type { Board, Capture, Deck, Experiment } from "../model"
import { TransmissionLineRlgcSolver } from "../rlgc"
import {
  ChannelNetlistSolver,
  ChannelNetworkAssemblySolver,
} from "../simulation"
import type { SolverContext } from "../solver"
import { type CornerRun, cornerExtremes } from "./corner-extremes"
import { captureBoard } from "./plan/capture-board"
import { type ProbeMeasurement, probeMeasurements } from "./probe-measurements"
import { resolutionCheck } from "./resolution-check"
import { resolutionTrials } from "./resolution-trials"
import { routedStage } from "./routed-stage"
import type { RoutedStageSolver } from "./routed-stage-solver"
import { RoutedTransientStage } from "./routed-transient-stage"
import { TransientChannelSimulationPlanSolver } from "./transient-channel-simulation-plan"
import { withIbisCorner } from "./with-ibis-corner"

/** Original typed board records, including the identifiers supplied by core. */
export type BoardIssue = Extract<
  CircuitJson[number],
  { error_type: string } | { warning_type: string }
>

/** All six rows exist before the first step and publish their results in planning order. */
export const routedStages = [
  definePipelineStep(
    "TransientChannelSimulationPlanSolver",
    TransientChannelSimulationPlanSolver,
    (pipeline: RoutedPipelineSolver) => [pipeline.inputProblem],
  ),
  definePipelineStep(
    "CopperGeometryExtractionSolver",
    routedStage(CopperGeometryExtractionStage),
    (pipeline: RoutedPipelineSolver) => [
      {
        experiments: pipeline.experimentsAfter(
          "TransientChannelSimulationPlanSolver",
        ),
      },
    ],
  ),
  definePipelineStep(
    "TransmissionLineRlgcSolver",
    routedStage(TransmissionLineRlgcSolver),
    (pipeline: RoutedPipelineSolver) => [
      {
        experiments: pipeline.fieldExperiments(),
      },
    ],
  ),
  definePipelineStep(
    "ChannelNetlistSolver",
    routedStage(ChannelNetlistSolver),
    (pipeline: RoutedPipelineSolver) => [
      { experiments: pipeline.experimentsAfter("TransmissionLineRlgcSolver") },
    ],
  ),
  definePipelineStep(
    "ChannelNetworkAssemblySolver",
    routedStage(ChannelNetworkAssemblySolver),
    (pipeline: RoutedPipelineSolver) => [
      { experiments: pipeline.experimentsAfter("ChannelNetlistSolver") },
    ],
  ),
  definePipelineStep(
    "ChannelTransientAnalysisSolver",
    RoutedTransientStage,
    (pipeline: RoutedPipelineSolver) => [
      {
        experiments: pipeline.experimentsAfter("ChannelNetworkAssemblySolver"),
        context: pipeline.context,
      },
    ],
  ),
] as const satisfies readonly PipelineStep<BaseSolver>[]

/** A routed channel simulation’s compiled network and transient capture. */
export interface RoutedChannelSimulationView {
  readonly id: Experiment["id"]
  readonly name: string
  /** Ordered drive controls and voltage observation definitions for timing comparisons. */
  readonly timingInputsSha256: string
  readonly compiled: Deck
  readonly capture: Capture
  readonly measurements: readonly ProbeMeasurement[]
  readonly resolutionCheck?: ReturnType<typeof resolutionCheck>
}
/** Completed channel simulation results and files from every routed stage. */
export interface RoutedInspection {
  readonly kind: "routed-inspection"
  readonly channelSimulations: readonly RoutedChannelSimulationView[]
  readonly files: Readonly<FileMap>
}

/** Three complete inspections and the extreme values across comparable probes. */
interface CornerSweep {
  runs: readonly CornerRun[]
  extremes: ReturnType<typeof cornerExtremes>
}

/** A single static pipeline, from admission through live transients. */
export class RoutedPipelineSolver extends BasePipelineSolver<Board> {
  override MAX_ITERATIONS = Infinity
  override pipelineDef: PipelineStep<BaseSolver>[] = [...routedStages]
  private output?: RoutedInspection
  readonly context: SolverContext
  /** Preserve exact model bytes while keeping runtime capabilities outside immutable input. */
  constructor({ input, context }: { input: Board; context: SolverContext }) {
    super(captureBoard(input))
    this.context = context
  }
  /** Inspect upstream issues even when planning fails, without exposing mutable solver input. */
  get boardIssues(): readonly BoardIssue[] {
    return structuredClone(
      this.inputProblem.circuitJson.filter(
        (item): item is BoardIssue =>
          item != null &&
          typeof item === "object" &&
          ("error_type" in item || "warning_type" in item),
      ),
    )
  }
  /** Run every channel simulation at each vendor column sequentially, preserving evidence and rejecting incomplete sweeps. */
  static async sweepIbisCorners({
    input,
    context,
  }: {
    input: Board
    context: SolverContext
  }): Promise<CornerSweep> {
    const board = captureBoard(input)
    const runs: CornerRun[] = []
    for (const corner of ["minimum", "typical", "maximum"] as const) {
      const solver = new RoutedPipelineSolver({
        input: {
          ...board,
          circuitJson: withIbisCorner({
            circuitJson: board.circuitJson,
            ibisCorner: corner,
          }),
        },
        context,
      })
      await solver.solveAsync()
      runs.push({ corner, result: solver.getOutput() })
    }
    return { runs, extremes: cornerExtremes(runs) }
  }
  /** Reuse extracted copper for independent numerical trials. */
  fieldExperiments(): readonly Experiment[] {
    const plans = this.experimentsAfter("CopperGeometryExtractionSolver")
    if (typeof this.inputProblem.accuracy === "object")
      return plans.flatMap(resolutionTrials)
    return plans
  }
  /** Read the experiment records from any completed stage in declaration order. */
  experimentsAfter(name: string): readonly Experiment[] {
    if (name === "TransientChannelSimulationPlanSolver") {
      const board = this.getStageOutput<Board>(name)
      if (board?.experiments) return board.experiments
    } else {
      const experiments = this.getStageOutput<readonly Experiment[]>(name)
      if (experiments) return experiments
    }
    throw new Error(`Incomplete stage ${name}`)
  }
  /** Read the files written by a completed stage. */
  artifactsFrom(name: string): readonly Artifact[] {
    const stage = this.getSolver<
      TransientChannelSimulationPlanSolver | RoutedStageSolver
    >(name)
    if (!stage?.solved) throw new Error(`Incomplete stage ${name}`)
    return stage.getArtifacts()
  }
  /** Project the completed experiments and seal the artifact ledger once. */
  override getOutput(): RoutedInspection {
    if (!this.solved) throw new Error("Routed pipeline is incomplete")
    if (this.output) return this.output
    const trials = this.experimentsAfter("ChannelTransientAnalysisSolver").map(
      (experiment): RoutedChannelSimulationView => {
        const { id, name, deck, capture } = experiment
        if (!deck) throw new Error(`Experiment ${id} is missing deck`)
        if (!capture) throw new Error(`Experiment ${id} is missing capture`)
        const measurements = probeMeasurements({ experiment, capture })
        const observations = deck.probes.map((probe, i) => {
          const guides = measurements[i].guides
          return [
            probe.name,
            probe.signalSourceId,
            probe.referenceSourceId,
            guides?.low,
            guides?.high,
          ]
        })
        return {
          id,
          name,
          timingInputsSha256: sha256(
            JSON.stringify([
              this.inputProblem.accuracy ?? "standard",
              experiment.controls[id],
              observations,
            ]),
          ),
          compiled: deck,
          capture,
          measurements,
        }
      },
    )
    const artifacts = this.pipelineDef.flatMap(({ solverName }) =>
      this.artifactsFrom(solverName),
    )
    let channelSimulations = trials
    const limits = this.inputProblem.accuracy
    if (typeof limits === "object") {
      channelSimulations = this.experimentsAfter(
        "CopperGeometryExtractionSolver",
      ).map(({ artifactPrefix }, i) => {
        const offset = i * 3
        const base = trials[offset]
        const check = resolutionCheck({
          limits,
          base,
          time: trials[offset + 1],
          space: trials[offset + 2],
        })
        artifacts.push(
          rootScope("pipeline")
            .child(artifactPrefix)
            .json("resolution-check.json", check),
        )
        return { ...base, resolutionCheck: check }
      })
    }
    for (const run of channelSimulations)
      artifacts.push(
        rootScope("pipeline")
          .child(`channelSimulations/${run.id}`)
          .json("measurements.json", run.measurements),
      )
    const files = ArtifactLedger.empty()
      .add([
        ...artifacts,
        rootScope("pipeline").json(
          "stages.json",
          routedStages.map(({ solverName }) => solverName),
        ),
      ])
      .seal()
    this.output = snapshot({
      kind: "routed-inspection",
      channelSimulations,
      files,
    })
    return this.output
  }
  /** Exact source inputs plus the injected execution capability. */
  override getConstructorParams(): ConstructorParameters<
    typeof RoutedPipelineSolver
  > {
    return [{ input: this.inputProblem, context: this.context }]
  }
  /** Inspect retained output or the incoming stage's immutable input, without executing work. */
  visualizeStage(number: number): GraphicsObject {
    if (number === 0) return this.initialVisualize()
    const definition = this.pipelineDef[number - 1]
    let solver = this.getSolver(definition.solverName)
    if (!solver && number - 1 <= this.currentPipelineStageIndex) {
      solver = new definition.solverClass(
        ...definition.getConstructorParams(this),
      )
    }
    const plans = this.getStageOutput<Board>(
      "TransientChannelSimulationPlanSolver",
    )?.experiments
    const circuit = this.inputProblem.circuitJson
    if (plans && !plans.length) {
      // No channels were planned: the whole board with one quiet line, the same in every stage.
      const drawing = routeBoardDrawing({ circuit, scope: undefined })
      const board = getBoardBounds(circuit)
      drawing.texts!.push(
        routeText({
          x: (board.minX + board.maxX) / 2,
          y: (board.minY + board.maxY) / 2,
          text: "No transient channel simulations admitted",
          color: routeTones.quiet,
          size: (board.maxX - board.minX) / 40,
        }),
      )
      return drawing
    }
    if (solver) return solver.visualize()
    // A stage that cannot be built yet shows the selected copper and its unrolled lengths in neutral grey.
    const scope = plans?.[0]?.scope
    let drawing = routeBoardDrawing({
      circuit,
      scope,
      color: () => routeTones.copper,
    })
    if (!scope) return drawing
    const view = routeView({ circuit, scope })
    drawing = withRouteDrawing({
      drawing: drawing,
      overlay: routeStrip({
        pane: view.pane,
        rows: routeLengths({ circuit, view }).map((row) => ({
          ...row,
          parts: [{ from: 0, to: row.length, color: routeTones.copper }],
        })),
      }),
    })
    return drawing
  }
  /** Stage boundaries show the incoming input immediately, before its first step. */
  override visualize(): GraphicsObject {
    if (this.iterations === 0) return this.visualizeStage(0)
    return this.visualizeStage(
      Math.min(this.currentPipelineStageIndex + 1, this.pipelineDef.length),
    )
  }
  /** Before any stage has run there is nothing to overlay, so the whole board shows. */
  override initialVisualize(): GraphicsObject {
    return routeBoardDrawing({
      circuit: this.inputProblem.circuitJson,
      scope: undefined,
    })
  }
  /** A completed pipeline follows the final transient; earlier stages keep their own drawings. */
  override finalVisualize(): GraphicsObject {
    return (
      this.getSolver("ChannelTransientAnalysisSolver")?.visualize() ??
      this.initialVisualize()
    )
  }
}
