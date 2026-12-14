import { BaseSolver } from "@tscircuit/solver-utils"
import type { GraphicsObject } from "graphics-debug"
import { cloneCircuitJson, type WireSection } from "../board"
import { type Artifact, rootScope, snapshot } from "../kernel"
import type { Copper, CrossSection, Dielectric, Experiment } from "../model"
import { aggregateCoupling } from "./aggregate-coupling"
import { calculateRlgc, type RlgcMatrices } from "./cross-section"
import {
  type MaskThicknessSource,
  resolveMaterials,
} from "./dielectric-materials"
import { enumerateWirePairs } from "./enumerate-wire-pairs"
import { groupCoupledWires } from "./group-coupled-wires"
import type { PairCoupling } from "./pair-coupling"
import { resolvePanelsPerEdge } from "./resolve-panels-per-edge"
import { scoreWireSection } from "./score-wire-section"
import { StageCrossSectionCache } from "./stage-cross-section-cache"
import type { IndexedWireSection } from "./transmission-line-rlgc-shared"
import type {
  CrossSectionKey,
  CrossSectionSolution,
  SolvedWireSection,
} from "./transmission-line-rlgc-types"
import { drawTransmissionLineRlgc } from "./transmission-line-rlgc-visual"
import { screenWirePair } from "./wire-coupling"
import { buildCrossSection } from "./wire-cross-section"

const PARALLEL_COUPLING_WARNING = [
  "Standard screens less than 0.5% total normalized coupling per wire per section.",
  "Pair screening does not bound aggregate waveform error.",
  "The copper scope and adjacent-layer model limit which interactions are considered.",
].join(" ")

/** Immutable matrices indexed by mesh resolution, geometry and materials. */
type CrossSectionCache = Map<string, RlgcMatrices>

/** Construct channel solvers and release their shared cache at stage exit. */
interface TransmissionLineRlgcFactory {
  create(input: Experiment): TransmissionLineRlgcSolver
  clear(): void
}

/** One pair screen or coupled-group calculation per step. */
export class TransmissionLineRlgcSolver extends BaseSolver {
  override MAX_ITERATIONS = Infinity
  readonly materials: Dielectric
  private readonly input: Experiment
  private readonly copper: Copper
  private readonly panelsPerEdge: number
  private readonly maskThicknessSource: MaskThicknessSource
  private cache: CrossSectionCache = new Map()
  private readonly solutions = new Map<CrossSectionKey, CrossSectionSolution>()
  private readonly pairCouplingsBySection = new Map<number, PairCoupling[]>()
  private readonly solvedWireSections: SolvedWireSection[] = []
  private readonly wirePairs: IterableIterator<IndexedWireSection>
  private coupledSections?: IterableIterator<IndexedWireSection>
  private output?: Experiment
  private artifacts: readonly Artifact[] = []
  private screenedPairCount = 0
  private uniqueSolveCount = 0
  private cacheHitCount = 0
  private solveMilliseconds = 0
  private currentWireSection?: WireSection
  private currentCrossSection?: CrossSection
  private currentRlgcMatrices?: RlgcMatrices

  /** Snapshot the board and options and validate the effective settings before stepping. */
  constructor(input: Experiment) {
    super()
    if (!input.copper)
      throw new Error(`Experiment ${input.id} is missing copper`)
    this.copper = snapshot(input.copper)
    this.input = Object.freeze({
      ...input,
      copper: this.copper,
      materials: snapshot(input.materials),
    })
    this.panelsPerEdge = resolvePanelsPerEdge(this.input.panelsPerEdge)
    const { materials, maskThicknessSource } = resolveMaterials({
      explicitMaterials: this.input.materials,
      stackupMaskThicknessMm: this.copper.maskThicknessMm,
    })
    this.materials = materials
    this.maskThicknessSource = maskThicknessSource
    // Refined trials use one joint field solve per section. Skip all isolated pair solves.
    this.wirePairs = enumerateWirePairs(this.copper.sections)
    if (this.input.timing.refinement > 1)
      this.coupledSections = this.enumerateCoupledSections()
  }

  /** Share exact cross-sections within one routed stage, at the same mesh resolution. */
  static createStageItemFactory(): TransmissionLineRlgcFactory {
    const cache = new StageCrossSectionCache()
    return {
      create: (input: Experiment): TransmissionLineRlgcSolver => {
        // biome-ignore lint/complexity/noThisInStatic: Construct the subclass supplied to the stage.
        const solver = new this(input)
        solver.cache = cache
        return solver
      },
      clear: () => cache.clear(),
    }
  }

  /** Reuse a calculation only when all relative geometry and materials match exactly. */
  private solveSection(wireSection: WireSection): CrossSectionSolution {
    const crossSection = buildCrossSection({
      geometry: this.copper,
      wireSection,
      materials: this.materials,
    })
    this.currentWireSection = wireSection
    this.currentCrossSection = crossSection
    const crossSectionKey = JSON.stringify(crossSection)
    const cacheKey = `${this.panelsPerEdge}:${crossSectionKey}`
    this.currentRlgcMatrices = this.cache.get(cacheKey)
    if (this.currentRlgcMatrices) {
      this.cacheHitCount += 1
      return { crossSectionKey, rlgcMatrices: this.currentRlgcMatrices }
    }
    const startMilliseconds = performance.now()
    const rlgcMatrices = snapshot(
      calculateRlgc({
        crossSection,
        options: { panelsPerEdge: this.panelsPerEdge },
      }),
    )
    this.solveMilliseconds += performance.now() - startMilliseconds
    this.cache.set(cacheKey, rlgcMatrices)
    this.currentRlgcMatrices = rlgcMatrices
    this.uniqueSolveCount += 1
    return { crossSectionKey, rlgcMatrices }
  }

  /** Record a pair decision once, using the matrices calculated in this step. */
  private screenPair({
    wireSectionIndex,
    wireSection,
  }: IndexedWireSection): void {
    const [firstWire, secondWire] = wireSection.wires
    const { rlgcMatrices } = this.solveSection(wireSection)
    const coupling = screenWirePair({
      wireSectionIndex,
      wireIndices: [firstWire.wireIndex, secondWire.wireIndex],
      rlgcMatrices,
    })
    const pairCouplings = this.pairCouplingsBySection.get(wireSectionIndex)
    if (pairCouplings) pairCouplings.push(coupling)
    else this.pairCouplingsBySection.set(wireSectionIndex, [coupling])
    this.screenedPairCount += 1
  }

  /** Partition each section by its completed pair decisions, in board order. */
  private *enumerateCoupledSections(): IterableIterator<IndexedWireSection> {
    for (const [
      wireSectionIndex,
      inputSection,
    ] of this.copper.sections.entries()) {
      const pairs = this.pairCouplingsBySection.get(wireSectionIndex)
      if (!pairs) {
        yield { wireSectionIndex, wireSection: inputSection }
        continue
      }
      const pairCouplings = aggregateCoupling(pairs)
      this.pairCouplingsBySection.set(wireSectionIndex, pairCouplings)
      for (const wireSection of groupCoupledWires({
        wireSection: inputSection,
        pairCouplings,
      }))
        yield { wireSectionIndex, wireSection }
    }
  }

  /** Advance one pair or one coupled section and record step timings. */
  override _step(): void {
    const startMilliseconds = performance.now()
    this.solveNext()
    this.stats = {
      uniqueSolveCount: this.uniqueSolveCount,
      screenedPairCount: this.screenedPairCount,
      solvedSectionCount: this.solvedWireSections.length,
      cacheHitCount: this.cacheHitCount,
      solveMilliseconds: this.solveMilliseconds,
      stepMilliseconds: performance.now() - startMilliseconds,
    }
  }

  /** Screen all pairs before calculating the matrices of their connected groups. */
  private solveNext(): void {
    if (!this.coupledSections) {
      const pair = this.wirePairs.next()
      if (!pair.done) {
        this.screenPair(pair.value)
        return
      }
      this.coupledSections = this.enumerateCoupledSections()
    }
    const group = this.coupledSections.next()
    if (group.done) {
      this.finish()
      return
    }
    const { wireSectionIndex, wireSection } = group.value
    const solution = this.solveSection(wireSection)
    if (this.input.timing.refinement > 1) {
      const pairs: PairCoupling[] = []
      const { wires } = wireSection
      for (const [i, first] of wires.entries()) {
        for (let j = i + 1; j < wires.length; j++) {
          pairs.push(
            screenWirePair({
              wireSectionIndex,
              wireIndices: [first.wireIndex, wires[j].wireIndex],
              rlgcMatrices: solution.rlgcMatrices,
              jointPositions: [i, j],
            }),
          )
        }
      }
      this.pairCouplingsBySection.set(wireSectionIndex, pairs)
    }
    this.solutions.set(solution.crossSectionKey, solution)
    this.solvedWireSections.push({
      ...wireSection,
      wireSectionIndex,
      ...solution,
    })
  }

  /** Publish the solved groups and the geometry entries they reference. */
  private finish(): void {
    const warnings = [...this.copper.warnings]
    if (this.input.timing.refinement > 1)
      warnings.push(
        "All scoped wires in each parallel section share one field solve. Reported mutuals include other wires in the section. Copper scope and reference planes still limit interactions.",
      )
    else warnings.push(PARALLEL_COUPLING_WARNING)
    const pairCouplings = Array.from(
      this.pairCouplingsBySection.values(),
    ).flat()
    const conductivities = this.copper.stackup.copperLayers.map(
      (layer) => layer.conductivitySm,
    )
    const foilConductivitySm = Math.max(...conductivities)
    if (
      this.materials.copperRoughnessRmsUm &&
      conductivities.some((value) => value !== foilConductivitySm)
    )
      warnings.push(
        "Roughness uses the highest foil conductivity for all surfaces. Smooth Wheeler loss uses each layer conductivity.",
      )
    const solvedSections = snapshot({
      foilConductivitySm,
      solvedWireSections: this.solvedWireSections,
      crossSectionSolutions: [...this.solutions.values()],
      pairCouplings,
      warnings,
      materials: this.materials,
      maskThicknessSource: this.maskThicknessSource,
      panelsPerEdge: this.panelsPerEdge,
    })
    const scope = rootScope("rlgc").child(this.input.artifactPrefix)
    const artifact = scope.json("transmission-line-rlgc.json", {
      ...solvedSections,
      solvedWireSections: solvedSections.solvedWireSections.map(
        (wireSection) => ({
          wireSectionIndex: wireSection.wireSectionIndex,
          startMm: wireSection.startMm,
          endMm: wireSection.endMm,
          wireIndices: wireSection.wires.map((wire) => wire.wireIndex),
          references: wireSection.references,
          crossSectionKey: wireSection.crossSectionKey,
        }),
      ),
    })
    this.artifacts = snapshot([artifact])
    this.output = Object.freeze({ ...this.input, rlgc: solvedSections })
    this.cache = new Map()
    this.solved = true
  }

  /** The completed immutable matrices and coupling decisions. */
  override getOutput(): Experiment {
    if (!this.output) throw new Error("Wire sections are not solved")
    return this.output
  }

  /** Files emitted by the field solve. */
  getArtifacts(): readonly Artifact[] {
    return this.artifacts
  }

  /** Replay the experiment independent of solver progress. */
  override getConstructorParams(): ConstructorParameters<
    typeof TransmissionLineRlgcSolver
  > {
    return [this.input]
  }

  /** Draw the current section, or the completed section with the most channel wires. */
  override visualize(): GraphicsObject {
    const { circuitJson, scope } = this.input
    const geometry = this.copper
    const channelPcbTraceIds = new Set(scope.channelPcbTraceIds)
    let bestSection: SolvedWireSection | undefined
    if (this.solved) {
      bestSection = [...this.solvedWireSections].sort(
        (firstSection, secondSection) =>
          scoreWireSection({ wireSection: secondSection, channelPcbTraceIds }) -
          scoreWireSection({ wireSection: firstSection, channelPcbTraceIds }),
      )[0]
    }
    let wireSection = this.currentWireSection ?? geometry.sections[0]
    if (bestSection) wireSection = bestSection
    let crossSection = this.currentCrossSection
    if (wireSection && (bestSection || !crossSection)) {
      crossSection = buildCrossSection({
        geometry,
        wireSection,
        materials: this.materials,
      })
    }
    return drawTransmissionLineRlgc({
      geometry,
      circuitJson: cloneCircuitJson(circuitJson),
      scope,
      materials: this.materials,
      solved: this.solvedWireSections,
      slice: wireSection,
      section: crossSection,
      line: bestSection?.rlgcMatrices ?? this.currentRlgcMatrices,
      error: this.error || undefined,
    })
  }
}
