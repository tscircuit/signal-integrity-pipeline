import "graphics-debug/matcher"
import { expect, test } from "bun:test"
import assert from "node:assert/strict"
import { CopperGeometryExtractionSolver } from "../../../src/board"
import {
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"

/** Sawtooth vertices along each outer edge of the pour, far from the traces. */
const TEETH = 600
/** Parallel meanders inside the notch; the first is the channel. */
const TRACES = 5
/** Vertical jogs per meander, each adding section boundaries. */
const JOGS = 40
/** Generous for CI; rescanning every pour edge per section took about 13 s locally. */
const EXTRACTION_BUDGET_MS = 5000

/** A sawtooth pour edge at height y, with teeth pointing away from the board centre. */
function getSawtoothEdge({ y }: { y: number }): { x: number; y: number }[] {
  return Array.from({ length: TEETH + 1 }, (_, index) => ({
    x: -7 + (index * 14) / TEETH,
    y: y + Math.sign(y) * (index % 2) * 0.05,
  }))
}

/** An inner1 ground pour with a plain notch; traces in the notch rely on its edge references. */
function getNotchedPourOutline(): { x: number; y: number }[] {
  return [
    ...getSawtoothEdge({ y: -4.9 }),
    ...getSawtoothEdge({ y: 4.9 }).reverse(),
    { x: -7, y: 1.1 },
    { x: 5.5, y: 1.1 },
    { x: 5.5, y: -1.1 },
    { x: -7, y: -1.1 },
  ]
}

/** Jog points relative to the trace start, offset per trace so boundaries do not coincide. */
function getMeanderPoints({
  trace,
  spanMm,
}: {
  trace: number
  spanMm: number
}): { x: number; y: number }[] {
  return Array.from({ length: JOGS }, (_, jog) => {
    const x = ((jog + 1 + ((trace * 0.37) % 1)) * spanMm) / (JOGS + 2)
    return [
      { x, y: (jog % 2) * 0.02 },
      { x, y: ((jog + 1) % 2) * 0.02 },
    ]
  }).flat()
}

test(
  "extracts meanders beside a many-vertex pour notch within budget",
  async () => {
    const circuit = await renderCopperGeometryBoard({
      children: Array.from({ length: TRACES }, (_, trace) => {
        const startX = trace % 2 ? -4 : -4.5
        return (
          <CopperTrace
            // biome-ignore lint/suspicious/noArrayIndexKey: This fixed fixture never reorders traces.
            key={trace}
            name={`T${trace}`}
            startX={startX}
            endX={-startX}
            startY={-0.6 + trace * 0.3}
            width={0.1}
            net={trace === 0 ? "net.SIGNAL" : "net.OTHER"}
            points={getMeanderPoints({ trace, spanMm: -2 * startX })}
          />
        )
      }),
      reference: (
        <copperpour
          connectsTo="net.GND"
          layer="inner1"
          unbroken
          outline={getNotchedPourOutline()}
        />
      ),
    })
    const solver = new CopperGeometryExtractionSolver({
      ...copperExperiment({ circuit }),
      referenceEdgeLimitMm: 2,
    })
    const start = performance.now()
    solver.solve()
    const elapsedMs = performance.now() - start
    const { sections } = solver.getOutput().copper!
    assert.equal(sections.length, 229)
    assert.ok(
      sections.every(({ references }) => references.length > 0),
      "every section keeps an edge reference",
    )
    await expect(solver.visualize()).toMatchGraphicsSvg(import.meta.path, {
      backgroundColor: "#ffffff",
    })
    assert.ok(
      elapsedMs < EXTRACTION_BUDGET_MS,
      `extraction took ${Math.round(elapsedMs)} ms`,
    )
  },
  { timeout: 120_000 },
)
