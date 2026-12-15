import { test } from "bun:test"
import assert from "node:assert/strict"
import { z } from "zod"
import { skipDdrStrobe, solveDdrStrobe } from "../../fixtures/solve-ddr-strobe"
import { assertDdrReceiverSwing } from "../../support/assert-ddr-receiver-swing"

const assemblySchema = z.array(
  z.object({
    metadata: z.object({
      switchingTails: z
        .array(z.object({ maxLeadingOverlapSeconds: z.number().optional() }))
        .optional(),
    }),
  }),
)

test.skipIf(skipDdrStrobe)(
  "the slow 800 Mbps DDR strobe preserves the receiver window with leading overlap at the minimum corner",
  async () => {
    const channel = await solveDdrStrobe({
      slowStrobe: true,
      probeAtReceiverDie: true,
    })
    const assembly = assemblySchema.parse(channel.compiled.evidence.assembly)
    const delays = assembly
      .flatMap((m) => m.metadata.switchingTails ?? [])
      .flatMap((t) => {
        if (!t.maxLeadingOverlapSeconds) return []
        return [Math.round(t.maxLeadingOverlapSeconds * 1e13) / 10]
      })
    assert.deepEqual(
      delays.toSorted((a, b) => a - b),
      [134.1, 134.1, 265.9, 265.9],
    )
    const timing = channel.measurements.find((m) => m.name === "DATA_0")?.strobe
    assert.ok(
      timing?.minimumAfterSeconds &&
        timing.minimumAfterSeconds > 0.47e-9 &&
        timing.minimumAfterSeconds < 0.51e-9,
    )
    assertDdrReceiverSwing(channel)
  },
  120_000,
)
