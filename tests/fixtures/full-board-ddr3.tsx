import { readFile } from "node:fs/promises"
import {
  type Ddr3Options,
  withDdr3Signals,
} from "../../examples/routed/ddr3-signals"
import type { CircuitJson } from "../../src/board"
import { renderCoreSignals } from "../support/core-render"

/** Node file loading delegates all TSX declarations and identity remapping to the browser-safe fixture. */
export async function fullBoardDdr3({
  path,
  options = {},
}: {
  path: string
  options?: Ddr3Options
}): Promise<CircuitJson> {
  const board: CircuitJson = JSON.parse(await readFile(path, "utf8"))
  const fixture = await renderCoreSignals(
    <board
      width={20}
      height={20}
      layers={8}
      thickness="1.2mm"
      fabricatorPreset="jlcpcb_standard"
    />,
  )
  const stack = fixture.find((record) => record.type === "pcb_stackup")!
  const physical = board.find((record) => record.type === "pcb_board")!
  return withDdr3Signals({
    physicalRecords: [
      ...board,
      {
        ...stack,
        pcb_board_id: physical.pcb_board_id,
        subcircuit_id: physical.subcircuit_id,
      },
    ],
    options,
  })
}
