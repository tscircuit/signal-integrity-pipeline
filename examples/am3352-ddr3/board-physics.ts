import { readFile } from "node:fs/promises"
import { type BoardPhysics, readPhysics } from "../read-physics"
import { syntheticPhysics } from "../synthetic-physics"

/** Only the repository sample has a declared synthetic regression setup. */
export async function ddr3Physics(): Promise<BoardPhysics> {
  const path = process.env.SI_DDR3_PHYSICS
  if (path) return readPhysics(await readFile(path, "utf8"))
  if (process.env.SI_DDR3_BOARD !== undefined)
    throw new Error(
      "Set SI_DDR3_PHYSICS to a JSON file declaring the imported board's materials, ibisCorner and supplyImpedance.",
    )
  return { ...syntheticPhysics, nearbyGapMm: 1 }
}
