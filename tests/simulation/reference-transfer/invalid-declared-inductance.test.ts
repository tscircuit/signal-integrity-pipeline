import { test } from "bun:test"
import assert from "node:assert/strict"
import { referenceTransfer } from "../../../src/simulation/reference-transfer"

test("a declared transfer must be a finite positive inductance", () => {
  for (const declaredH of [0, -1e-9, Number.NaN, Number.POSITIVE_INFINITY])
    assert.throws(
      () =>
        referenceTransfer({
          viaId: "pcb_via_0",
          declaredH,
          referenced: true,
          joined: false,
        }),
      {
        code: "supply_reference",
        text: 'referenceTransferInductanceH["pcb_via_0"] must be a finite positive loop inductance in henries.',
      },
    )
})
