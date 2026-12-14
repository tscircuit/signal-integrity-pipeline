import { test } from "bun:test"
import { skipDdrStrobe, solveDdrStrobe } from "../../fixtures/solve-ddr-strobe"
import { assertDdrReceiverSwing } from "../../support/assert-ddr-receiver-swing"

test.skipIf(skipDdrStrobe)(
  "the typical 800 Mbps DDR strobe meets the receiver swing and timing window at the pin and die",
  async () => {
    const channel = await solveDdrStrobe({ slowStrobe: false })
    assertDdrReceiverSwing(channel)
  },
  120_000,
)
