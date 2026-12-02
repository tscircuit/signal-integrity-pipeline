import { test } from "bun:test"
import assert from "node:assert/strict"
import {
  scopeFor,
  scopeTrace,
  Wire,
} from "../../../fixtures/copper-scope-board"
import { renderCoreSignals } from "../../../support/core-render"

/** Keep the wide start pad outside the scope while its tapered start_width reaches it. */
const EXTENT_X_MM = 4.6

test("a tapered wire is admitted when its start_width reaches the scope", async () => {
  const rendered = await renderCoreSignals(
    <board width={24} height={18} routeRemaining={false} schematicDisabled>
      <Wire name="SELECTED" y={0} extent={3} />
      <Wire name="TAPER" y={1.35} extent={EXTENT_X_MM} />
    </board>,
  )
  const baseTrace = scopeTrace({ circuit: rendered, name: "TAPER" })
  assert.equal(
    scopeFor({ circuit: rendered }).extractedPcbTraceIds.includes(
      baseTrace.pcb_trace_id,
    ),
    false,
  )

  const taperedCircuit = rendered.map((record) => {
    if (
      record.type !== "pcb_trace" ||
      record.pcb_trace_id !== baseTrace.pcb_trace_id
    )
      return record
    return {
      ...record,
      route: record.route.map((point, index) => {
        if (index !== 1 || point.route_type !== "wire") return point
        return { ...point, start_width: 0.9 }
      }),
    }
  })

  assert.equal(
    scopeFor({ circuit: taperedCircuit }).extractedPcbTraceIds.includes(
      baseTrace.pcb_trace_id,
    ),
    true,
  )
})
