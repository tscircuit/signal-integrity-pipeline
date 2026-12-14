import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { RoutedPipelineSolver } from "../../../src"
import {
  CopperTrace,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"

test("core trace errors retain their IDs before simulation", async () => {
  const circuitJson = await renderCopperGeometryBoard({
    children: (
      <>
        <CopperTrace name="Signal" width={0.3} />
        <CopperTrace name="Other" startY={0.3} width={0.3} net="net.OTHER" />
      </>
    ),
  })
  const solver = new RoutedPipelineSolver({
    input: { ...syntheticPhysics, circuitJson, ibisSources: {} },
    context: {
      runSolver: async () => {
        throw Error("unexpected run")
      },
      progress: () => {},
    },
  })
  const trace = solver.boardIssues.find(
    (issue) => issue.type === "pcb_trace_error",
  )
  assert.ok(trace)
  assert.equal(trace.error_type, "pcb_trace_error")
  assert.deepEqual(
    trace,
    circuitJson.find((r) => r.type === "pcb_trace_error"),
  )
  trace.message = "different wording"
  assert.notEqual(
    solver.boardIssues.find((r) => r.type === "pcb_trace_error")?.message,
    trace.message,
  )
})
