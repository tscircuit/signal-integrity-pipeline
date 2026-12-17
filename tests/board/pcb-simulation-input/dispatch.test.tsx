import { expect, test } from "bun:test"
import { TwoTraceBoard } from "../../../examples/routed/two-trace-board"
import { pcbSimulationInput } from "../../../src"
import { renderCoreBoard, renderCoreSignals } from "../../support/core-render"

test("only PCB declarations require a simulation stackup", async () => {
  const ordinary = await renderCoreSignals(<board width={10} height={10} />)
  expect(pcbSimulationInput(ordinary)).toBeUndefined()
  const routed = await renderCoreBoard({
    tree: <TwoTraceBoard bit-rate="400Mbps" duration-seconds={4e-9} />,
  })
  expect(() => pcbSimulationInput(routed)).toThrow(
    expect.objectContaining({ code: "stackup" }),
  )
})
