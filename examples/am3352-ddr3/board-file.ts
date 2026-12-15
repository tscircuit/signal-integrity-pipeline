import { readFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import type { CircuitJson } from "circuit-json"
import { syntheticStackup } from "../synthetic-stackup"

/** Checked-in export of the AM3352 DDR3 board, without vendor IBIS data. */
export const am3352BoardFile = fileURLToPath(
  new URL("./board.circuit.json", import.meta.url),
)

/** Use the same physical board for the fixture server and offline examples. */
export const ddr3BoardFile = process.env.SI_DDR3_BOARD ?? am3352BoardFile

/** Only the bundled regression example uses synthetic layer data. */
export async function readDdr3Board(): Promise<CircuitJson> {
  const circuitJson = JSON.parse(await readFile(ddr3BoardFile, "utf8"))
  if (process.env.SI_DDR3_BOARD !== undefined) return circuitJson
  return syntheticStackup({ circuitJson })
}
