import { BaseSolver } from "@tscircuit/solver-utils"
import type { GraphicsObject } from "graphics-debug"
import type { SourcePortId } from "../board"
import { type Artifact, rootScope, sha256 } from "../kernel"
import type { Deck, Experiment } from "../model"
import { spiceProbeRows } from "../observation"
import { invoke, type SolverContext } from "../solver"
import { completedCapture } from "./completed-capture"
import { fail } from "./diagnostics"
import { solveIndependent } from "./independent/solve-independent"
import { routedRequest } from "./routed-request"
import { validateCoverage } from "./validate-coverage"
import {
  type ReceiverThreshold,
  receiverThreshold,
} from "./waveform/receiver-threshold"
import { routeWaveformDrawing } from "./waveform-visual"

/** Driver-port key in the serialized route evidence. */
interface DeckRouteEvidence {
  from: SourcePortId
}

/** One async step invokes ngspice once and admits only complete real probe waveforms. */
export class ChannelTransientAnalysisSolver extends BaseSolver {
  /** Solve a flat linear transient on independent electrical components. */
  static readonly solveIndependent = solveIndependent
  override MAX_ITERATIONS = Infinity
  private output?: Experiment
  private artifacts: readonly Artifact[] = []
  private readonly experiment: Experiment
  private readonly context: SolverContext
  private readonly compiled: Deck
  private threshold?: ReceiverThreshold | null
  private running = false
  private readonly controller = new AbortController()
  /** Execution is an injected capability, separate from the immutable deck input. */
  constructor({
    experiment,
    context,
  }: {
    experiment: Experiment
    context: SolverContext
  }) {
    super()
    if (!experiment.deck)
      throw new Error(`Experiment ${experiment.id} is missing deck`)
    this.experiment = experiment
    this.compiled = experiment.deck
    this.context = context
  }
  /** Cancel a transient whose result will no longer be used. */
  abort(): void {
    this.controller.abort()
  }
  /** Await the engine, then validate diagnostics and full coverage before publishing samples. */
  override async _stepAsync(): Promise<void> {
    const { compiled } = this
    const started = performance.now()
    this.context.progress(
      `Simulate ${compiled.name} (${compiled.probes.length} probes)`,
    )
    const scope = rootScope("simulation").child(this.experiment.artifactPrefix)
    this.running = true
    try {
      const solverScope = scope.child("solver").handTo("solver")
      this.stats = { invocations: 1, samples: 0, probes: 0 }
      const execution = await invoke({
        context: this.context,
        scope: solverScope,
        request: routedRequest(compiled),
        signal: this.controller.signal,
      })
      const run = execution.value
      const raw = run.outputs["waveform.raw"]
      const rows = spiceProbeRows({ text: raw, probes: compiled.probes })
      validateCoverage({ compiled, rows })
      for (const [i, probe] of compiled.probes.entries()) {
        if (probe.dieRailPort === undefined) continue
        const reversed = rows.find((row) => row[i + 1] < 0)
        if (reversed)
          fail(
            "supply_reference",
            `${probe.name}: die supply reversed to ${reversed[i + 1]} V at ${reversed[0]} s. Fixed-bias IBIS switching is invalid for this rail excursion.`,
          )
      }
      const capture = completedCapture({ compiled, rows })
      const artifact = scope.json("capture.json", {
        ...capture,
        waveformSha256: sha256(raw),
      })
      this.artifacts = Object.freeze([...execution.artifacts, artifact])
      this.output = Object.freeze({ ...this.experiment, capture })
      this.stats = {
        invocations: 1,
        samples: rows.length,
        probes: capture.probes.length,
        elapsedMs: performance.now() - started,
      }
      this.solved = true
    } finally {
      this.running = false
    }
  }
  /** Complete engine samples remain candidate evidence, without convergence qualification. */
  override getOutput(): Experiment {
    if (!this.output) throw new Error("Route transient is incomplete")
    return this.output
  }
  /** Solver inputs, raw output, logs and admitted capture files. */
  getArtifacts(): readonly Artifact[] {
    return this.artifacts
  }
  /** The runtime capability must be supplied again when constructing a new solver. */
  override getConstructorParams(): ConstructorParameters<
    typeof ChannelTransientAnalysisSolver
  > {
    return [{ experiment: this.experiment, context: this.context }]
  }
  /** Probe marks on the board and their waveforms beside it; the axes stay empty until ngspice returns samples. */
  override visualize(): GraphicsObject {
    const { compiled, experiment } = this
    if (this.threshold === undefined && experiment.netlist)
      this.threshold =
        receiverThreshold({
          ibisSources: experiment.ibisSources,
          models: experiment.netlist.models,
          receivers: new Set(
            experiment.receiverPaths.map(
              ({ toSourcePortId }) => toSourcePortId,
            ),
          ),
        }) ?? null
    let board: Experiment | undefined
    if (experiment.circuitJson.length) board = experiment
    const routes = compiled.evidence.routes as DeckRouteEvidence[] | undefined
    // The board atlas shows physical probes. Mixing internal package rails into the envelope would hide receiver waveforms.
    const probes = compiled.probes
      .filter((p) => !p.simulationVoltageProbeId.startsWith("die_"))
      .map((probe) => ({
        name: probe.name,
        sourcePortId: probe.signalSourceId,
        near:
          routes?.some((route) => route.from === probe.signalSourceId) === true,
      }))
    let error: string | undefined
    if (this.failed) error = this.error ?? "Transient failed"
    let capture = this.output?.capture
    if (capture) {
      const names = new Set(probes.map((p) => p.name))
      capture = {
        ...capture,
        probes: capture.probes.filter((p) => names.has(p.name)),
      }
    }
    return routeWaveformDrawing({
      board,
      probes,
      capture,
      durationSeconds: compiled.durationSeconds,
      threshold: this.threshold ?? undefined,
      running: this.running,
      error,
    })
  }
}
